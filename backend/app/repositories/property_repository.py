import re
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import or_, text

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