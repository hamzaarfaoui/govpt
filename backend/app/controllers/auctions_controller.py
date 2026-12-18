from datetime import datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.auction import Auction
from app.models.user import User
from app.repositories.auction_repository import AuctionRepository
from app.services.allowed_locations import (
    get_allowed_location_ids,
    sync_allowed_locations,
)

AUCTION_MODEL_TYPE = "App\\Models\\Auction"


class AuctionsController(BaseController[Auction, AuctionRepository]):
    """Logique métier et contrôle d'accès/périmètre pour les enchères (`auctions`)."""

    repository_class = AuctionRepository

    def __init__(self, db: Session, repository: AuctionRepository | None = None):
        super().__init__(db, repository=repository)

    def _validate_dates(
        self,
        start_at: datetime | None,
        end_at: datetime | None,
        pre_opening_at: datetime | None = None,
        reg_open_at: datetime | None = None,
        reg_close_at: datetime | None = None,
    ) -> None:
        if start_at and end_at and end_at <= start_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La date de fin (`end_at`) doit être postérieure à la date de début (`start_at`)",
            )
        if pre_opening_at and start_at and pre_opening_at > start_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La pré-ouverture (`pre_opening_at`) ne peut pas être après `start_at`",
            )
        if reg_open_at and reg_close_at and reg_close_at <= reg_open_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La clôture des inscriptions doit être postérieure à leur ouverture",
            )

    def _ensure_can_access_auction(
        self, auction: Auction, current_user: User
    ) -> None:
        if current_user.is_staff:
            return
        if (
            current_user.organization_id is not None
            and auction.organization_id != current_user.organization_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé à cette enchère (organisation différente)",
            )

    def list_auctions(
        self,
        current_user: User,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
        auction_type: str | None = None,
        object_type: str | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        filters: dict[str, Any] = {}
        if organization_id is not None:
            filters["organization_id"] = organization_id
        elif not current_user.is_staff and current_user.organization_id is not None:
            filters["organization_id"] = current_user.organization_id

        if (
            not current_user.is_staff
            and current_user.organization_id is not None
            and filters.get("organization_id") != current_user.organization_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé aux enchères d'une autre organisation",
            )

        if auction_type:
            filters["auction_type"] = auction_type.strip()
        if object_type:
            filters["object_type"] = object_type.strip()

        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def get_auction_for_user(
        self, auction_id: int, current_user: User
    ) -> Auction:
        auction = self.get_or_404(auction_id)
        self._ensure_can_access_auction(auction, current_user)
        auction.location_ids = get_allowed_location_ids(
            self.db, AUCTION_MODEL_TYPE, auction.id
        )
        return auction

    def create_auction(self, data: dict[str, Any], current_user: User) -> Auction:
        payload = dict(data)
        manager_ids = payload.pop("manager_ids", [])
        location_ids = payload.pop("location_ids", [])

        payload["name"] = payload["name"].strip()
        payload["auction_type"] = payload["auction_type"].strip()
        payload["object_type"] = payload["object_type"].strip()

        if not current_user.is_staff and current_user.organization_id is not None:
            payload["organization_id"] = current_user.organization_id

        self._validate_dates(
            start_at=payload.get("start_at"),
            end_at=payload.get("end_at"),
            pre_opening_at=payload.get("pre_opening_at"),
            reg_open_at=payload.get("listings_registrations_open_at"),
            reg_close_at=payload.get("listings_registrations_close_at"),
        )

        raw_slug = payload.get("slug")
        if raw_slug and raw_slug.strip():
            normalized_slug = self.repository.slugify(raw_slug)
            if self.repository.get_by_slug(normalized_slug):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Le slug '{normalized_slug}' est déjà utilisé",
                )
            payload["slug"] = normalized_slug
        else:
            payload["slug"] = self.repository.generate_unique_slug(payload["name"])

        auction = self.create_item(payload, commit=False)
        if manager_ids:
            self.repository.sync_managers(auction.id, manager_ids, commit=False)
        self.db.flush()
        sync_allowed_locations(self.db, AUCTION_MODEL_TYPE, auction.id, location_ids)
        self.repository.commit()
        self.db.refresh(auction)
        auction.location_ids = get_allowed_location_ids(
            self.db, AUCTION_MODEL_TYPE, auction.id
        )
        return auction

    def update_auction(
        self, auction_id: int, data: dict[str, Any], current_user: User
    ) -> Auction:
        auction = self.get_auction_for_user(auction_id, current_user)
        payload = dict(data)
        manager_ids = payload.pop("manager_ids", None)
        location_ids = payload.pop("location_ids", None)

        if "name" in payload and payload["name"] is not None:
            payload["name"] = payload["name"].strip()
        if "auction_type" in payload and payload["auction_type"] is not None:
            payload["auction_type"] = payload["auction_type"].strip()
        if "object_type" in payload and payload["object_type"] is not None:
            payload["object_type"] = payload["object_type"].strip()

        if "slug" in payload and payload["slug"] is not None:
            normalized_slug = self.repository.slugify(payload["slug"])
            if self.repository.get_by_slug(normalized_slug, exclude_auction_id=auction.id):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Le slug '{normalized_slug}' est déjà utilisé",
                )
            payload["slug"] = normalized_slug

        if not current_user.is_staff:
            payload.pop("organization_id", None)

        self._validate_dates(
            start_at=payload.get("start_at", auction.start_at),
            end_at=payload.get("end_at", auction.end_at),
            pre_opening_at=payload.get("pre_opening_at", auction.pre_opening_at),
            reg_open_at=payload.get(
                "listings_registrations_open_at",
                auction.listings_registrations_open_at,
            ),
            reg_close_at=payload.get(
                "listings_registrations_close_at",
                auction.listings_registrations_close_at,
            ),
        )

        auction = self.update_item(auction.id, payload, commit=False)
        if manager_ids is not None:
            self.repository.sync_managers(auction.id, manager_ids, commit=False)
        if location_ids is not None:
            sync_allowed_locations(self.db, AUCTION_MODEL_TYPE, auction.id, location_ids)
        self.repository.commit()
        self.db.refresh(auction)
        auction.location_ids = get_allowed_location_ids(
            self.db, AUCTION_MODEL_TYPE, auction.id
        )
        return auction

    def delete_auction(
        self, auction_id: int, current_user: User, soft: bool = True
    ) -> dict[str, Any]:
        auction = self.get_auction_for_user(auction_id, current_user)
        self.repository.delete(auction, soft=soft, commit=True)
        return {"deleted": True, "id": auction.id}