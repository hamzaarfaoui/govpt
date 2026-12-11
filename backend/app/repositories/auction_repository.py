import re
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import or_, text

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