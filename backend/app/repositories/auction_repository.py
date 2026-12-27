import re
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import and_, or_, text

from app.models.auction import Auction
from app.repositories.base_repository import BaseRepository


class AuctionRepository(BaseRepository[Auction]):
    """Interactions base de données spécifiques à `auctions`."""

    model = Auction
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = True

    @staticmethod
    def slugify(value: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
        return slug or "auction"

    def get_by_slug(
        self, slug: str, exclude_auction_id: int | None = None
    ) -> Auction | None:
        query = self.get_base_query().filter(Auction.slug == slug.strip().lower())
        if exclude_auction_id is not None:
            query = query.filter(Auction.id != exclude_auction_id)
        return query.first()

    def generate_unique_slug(
        self, base_name: str, exclude_auction_id: int | None = None
    ) -> str:
        base_slug = self.slugify(base_name)
        candidate = base_slug
        counter = 1
        while self.get_by_slug(candidate, exclude_auction_id=exclude_auction_id) is not None:
            counter += 1
            candidate = f"{base_slug}-{counter}"
        return candidate

    def sync_managers(
        self, auction_id: int, manager_ids: list[int], commit: bool = True
    ) -> None:
        self.db.execute(
            text("DELETE FROM auction_managers WHERE auction_id = :aid"),
            {"aid": auction_id},
        )
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        for uid in dict.fromkeys(manager_ids):
            self.db.execute(
                text(
                    "INSERT INTO auction_managers (user_id, auction_id, created_at, updated_at) "
                    "VALUES (:uid, :aid, :now, :now)"
                ),
                {"uid": uid, "aid": auction_id, "now": now},
            )
        self.db.flush()
        if commit:
            self.db.commit()

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[Auction], int]:
        query = self.get_base_query()
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Auction.name.ilike(term),
                    Auction.slug.ilike(term),
                    Auction.auction_type.ilike(term),
                    Auction.object_type.ilike(term),
                    Auction.city.ilike(term),
                    Auction.place.ilike(term),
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

    def list_public(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
        auction_type: str | None = None,
        object_type: str | None = None,
        statuses: list[str] | tuple[str, ...] | None = None,
    ) -> tuple[list[Auction], int]:
        query = self.get_base_query()

        if organization_id is not None:
            query = query.filter(Auction.organization_id == organization_id)

        if auction_type and auction_type.strip():
            query = query.filter(Auction.auction_type == auction_type.strip())

        if object_type and object_type.strip():
            query = query.filter(Auction.object_type == object_type.strip())

        if statuses:
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            status_clauses = []
            for raw in statuses:
                s = raw.strip().lower()
                if s == "completed":
                    status_clauses.append(Auction.end_at < now)
                elif s == "ongoing":
                    status_clauses.append(
                        and_(Auction.start_at <= now, Auction.end_at >= now)
                    )
                elif s == "soon":
                    status_clauses.append(Auction.start_at > now)
            if status_clauses:
                query = query.filter(or_(*status_clauses))

        if search and search.strip():
            term = f"%{search.strip()}%"
            filters = [Auction.name.ilike(term)]
            if hasattr(Auction, "slug"):
                filters.append(Auction.slug.ilike(term))
            if hasattr(Auction, "city"):
                filters.append(Auction.city.ilike(term))
            query = query.filter(or_(*filters))

        return self.paginate(
            page=page,
            per_page=per_page,
            custom_query=query,
        )

    def get_public_by_id(self, auction_id: int) -> Auction | None:
        return (
            self.get_base_query()
            .filter(Auction.id == auction_id)
            .first()
        )