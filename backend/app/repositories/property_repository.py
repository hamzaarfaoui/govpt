import re
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import and_, bindparam, exists, or_, text

from app.models.auction import Auction
from app.models.property import Property
from app.repositories.base_repository import BaseRepository


class PropertyRepository(BaseRepository[Property]):
    """Interactions base de données spécifiques à `properties`."""

    model = Property
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = True

    @staticmethod
    def slugify(value: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
        return slug or "property"

    def get_by_slug(
        self, slug: str, exclude_property_id: int | None = None
    ) -> Property | None:
        query = self.get_base_query().filter(Property.slug == slug.strip().lower())
        if exclude_property_id is not None:
            query = query.filter(Property.id != exclude_property_id)
        return query.first()

    def generate_unique_slug(
        self, base_name: str, exclude_property_id: int | None = None
    ) -> str:
        base_slug = self.slugify(base_name)
        candidate = base_slug
        counter = 1
        while (
            self.get_by_slug(candidate, exclude_property_id=exclude_property_id)
            is not None
        ):
            counter += 1
            candidate = f"{base_slug}-{counter}"
        return candidate

    def get_location_ids(
        self,
        property_id: int,
        model_type: str = "App\\Models\\Property",
    ) -> list[int]:
        rows = self.db.execute(
            text(
                """
                SELECT location_id
                FROM model_allowed_locations
                WHERE model_type = :model_type AND model_id = :property_id
                ORDER BY location_id ASC
                """
            ),
            {"model_type": model_type, "property_id": property_id},
        ).fetchall()
        return [int(r.location_id) for r in rows]

    def get_contact_ids(self, property_id: int) -> list[int]:
        rows = self.db.execute(
            text(
                """
                SELECT contact_id
                FROM contact_property
                WHERE property_id = :property_id
                ORDER BY contact_id ASC
                """
            ),
            {"property_id": property_id},
        ).fetchall()
        return [int(r.contact_id) for r in rows]

    def sync_contacts(
        self,
        property_id: int,
        contact_ids: list[int],
        property_type: str = "App\\Models\\Property",
    ) -> list[int]:
        unique_ids = sorted({int(cid) for cid in contact_ids})
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        self.db.execute(
            text("DELETE FROM contact_property WHERE property_id = :property_id"),
            {"property_id": property_id},
        )

        for cid in unique_ids:
            self.db.execute(
                text(
                    """
                    INSERT INTO contact_property (
                        contact_id, property_id, property_type, created_at, updated_at
                    )
                    VALUES (
                        :contact_id, :property_id, :property_type, :created_at, :updated_at
                    )
                    """
                ),
                {
                    "contact_id": cid,
                    "property_id": property_id,
                    "property_type": property_type,
                    "created_at": now,
                    "updated_at": now,
                },
            )
        return unique_ids

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        filters: dict[str, Any] | None = None,
        allowed_property_ids: list[int] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[Property], int]:
        query = self.get_base_query()

        if allowed_property_ids is not None:
            if not allowed_property_ids:
                return [], 0
            query = query.filter(Property.id.in_(allowed_property_ids))

        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Property.registration_number.ilike(term),
                    Property.property_number.ilike(term),
                    Property.property_type.ilike(term),
                    Property.slug.ilike(term),
                    Property.designation.ilike(term),
                    Property.reference_css.ilike(term),
                    Property.customer.ilike(term),
                    Property.city.ilike(term),
                    Property.address.ilike(term),
                )
            )

        return self.paginate(
            page=page,
            per_page=per_page,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
            custom_query=query,
        )

    @staticmethod
    def _auction_status_clause(status_value: str, now: datetime):
        s = status_value.strip().lower()
        online_place = "ONLINE"

        if s == "completed":
            return or_(
                and_(Auction.place == online_place, Property.end_at < now),
                and_(Auction.place != online_place, Auction.end_at < now),
            )

        if s == "ongoing":
            return or_(
                and_(
                    Auction.place == online_place,
                    Property.start_at <= now,
                    Property.end_at >= now,
                    Property.status != "SOLD",
                ),
                and_(
                    Auction.place != online_place,
                    Auction.start_at <= now,
                    Auction.end_at >= now,
                ),
            )

        if s == "preparation":
            return or_(
                and_(
                    Auction.place == online_place,
                    Property.start_at >= now,
                    Auction.pre_opening_at.isnot(None),
                    Auction.pre_opening_at <= now,
                ),
                and_(
                    Auction.place != online_place,
                    Auction.pre_opening_at.isnot(None),
                    Auction.pre_opening_at <= now,
                    Auction.start_at >= now,
                ),
            )

        if s == "soon":
            pre_ok = or_(
                Auction.pre_opening_at > now,
                Auction.pre_opening_at.is_(None),
            )
            return or_(
                and_(
                    Auction.place == online_place,
                    Property.start_at > now,
                    pre_ok,
                ),
                and_(
                    Auction.place != online_place,
                    Property.start_at > now,
                    pre_ok,
                ),
            )

        return None

    def list_public(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
        auction_id: int | None = None,
        location_id: int | None = None,
        location_ids: list[int] | None = None,
        property_type: str | None = None,
        auction_statuses: list[str] | tuple[str, ...] | None = None,
        allowed_statuses: tuple[str, ...] = ("ACTIVE", "APPROVED", "CONFIRMED", "SOLD"),
    ) -> tuple[list[Property], int]:
        query = self.get_base_query().filter(
            Property.active.is_(True),
            Property.status.in_(allowed_statuses),
        )

        if organization_id is not None:
            query = query.filter(Property.organization_id == organization_id)

        if auction_id is not None:
            query = query.filter(Property.auction_id == auction_id)

        if property_type and property_type.strip():
            query = query.filter(Property.property_type == property_type.strip())

        if location_id is not None:
            query = query.filter(
                Property.id.in_(
                    text(
                        """
                        SELECT model_id
                        FROM model_allowed_locations
                        WHERE model_type = :model_type AND location_id = :location_id
                        """
                    ).bindparams(
                        model_type="App\\Models\\Property",
                        location_id=location_id,
                    )
                )
            )

        if location_ids:
            query = query.filter(
                Property.id.in_(
                    text(
                        """
                        SELECT DISTINCT model_id
                        FROM model_allowed_locations
                        WHERE model_type = :model_type AND location_id IN :location_ids
                        """
                    )
                    .bindparams(model_type="App\\Models\\Property")
                    .bindparams(bindparam("location_ids", expanding=True))
                ).params(location_ids=location_ids)
            )

        if auction_statuses:
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            status_clauses = [
                c for st in auction_statuses if (c := self._auction_status_clause(st, now)) is not None
            ]
            if status_clauses:
                query = query.filter(
                    exists().where(
                        and_(
                            Auction.id == Property.auction_id,
                            or_(*status_clauses),
                        )
                    )
                )

        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Property.registration_number.ilike(term),
                    Property.property_number.ilike(term),
                    Property.property_type.ilike(term),
                    Property.slug.ilike(term),
                    Property.designation.ilike(term),
                    Property.reference_css.ilike(term),
                    Property.customer.ilike(term),
                    Property.city.ilike(term),
                    Property.address.ilike(term),
                )
            )

        return self.paginate(
            page=page,
            per_page=per_page,
            custom_query=query,
        )

    def get_public_by_id(
        self,
        property_id: int,
        allowed_statuses: tuple[str, ...] = ("ACTIVE", "APPROVED", "CONFIRMED", "SOLD"),
    ) -> Property | None:
        return (
            self.get_base_query()
            .filter(
                Property.id == property_id,
                Property.active.is_(True),
                Property.status.in_(allowed_statuses),
            )
            .first()
        )