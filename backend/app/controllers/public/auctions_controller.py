from datetime import datetime, timezone
from typing import Any, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.auction import Auction
from app.models.organization import Organization
from app.repositories.auction_repository import AuctionRepository
from app.schemas.public.auction import (
    AuctionScheduleStatus,
    PublicAuctionDetail,
    PublicAuctionListItem,
)
from app.schemas.public.jsonapi import to_jsonapi_list, to_jsonapi_resource
from app.schemas.public.organization import PublicOrganizationDetail


def _normalize_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _compute_schedule(auction: Auction, now: datetime) -> tuple[AuctionScheduleStatus, bool]:
    start = _normalize_utc(auction.start_at)
    end = _normalize_utc(auction.end_at)
    if start and end and start <= now <= end:
        return "OPEN", True
    if start and now < start:
        return "UPCOMING", False
    return "CLOSED", False


class PublicAuctionsController:
    def __init__(self, db: Session):
        self.db = db
        self.repo = AuctionRepository(db)

    def _to_item_attrs(self, auction: Auction, now: datetime) -> dict[str, Any]:
        schedule_status, is_open = _compute_schedule(auction, now)
        dto = PublicAuctionListItem.model_validate(auction)
        dto.schedule_status = schedule_status
        dto.is_bidding_open = is_open
        attrs = dto.model_dump(mode="json", exclude={"id", "organization"})
        for extra in ("address", "zipcode", "place", "advance_payment"):
            if hasattr(auction, extra):
                attrs[extra] = getattr(auction, extra)
        return attrs

    def _to_detail_attrs(self, auction: Auction, now: datetime) -> dict[str, Any]:
        schedule_status, is_open = _compute_schedule(auction, now)
        dto = PublicAuctionDetail.model_validate(auction)
        dto.schedule_status = schedule_status
        dto.is_bidding_open = is_open
        return dto.model_dump(mode="json", exclude={"id", "organization"})

    def list_public_auctions(
        self,
        page: int = 1,
        per_page: int = 20,
        search: Optional[str] = None,
        organization_id: Optional[int] = None,
        auction_type: Optional[str] = None,
        object_type: Optional[str] = None,
        statuses: Optional[list[str] | tuple[str, ...]] = None,
        include_organization: bool = False,
    ) -> dict[str, Any]:
        items, total = self.repo.list_public(
            page=page,
            per_page=per_page,
            search=search,
            organization_id=organization_id,
            auction_type=auction_type,
            object_type=object_type,
            statuses=statuses,
        )
        now = datetime.now(timezone.utc)

        included: list[dict[str, Any]] = []
        if include_organization and items:
            org_ids = {
                item.organization_id
                for item in items
                if getattr(item, "organization_id", None) is not None
            }
            if org_ids:
                org_query = self.db.query(Organization).filter(Organization.id.in_(org_ids))
                if hasattr(Organization, "deleted_at"):
                    org_query = org_query.filter(Organization.deleted_at.is_(None))
                orgs = org_query.all()
                seen: set[str] = set()
                for org in orgs:
                    sid = str(org.id)
                    if sid in seen:
                        continue
                    seen.add(sid)
                    org_attrs = PublicOrganizationDetail.model_validate(org).model_dump(
                        mode="json", exclude={"id"}
                    )
                    if hasattr(org, "logo") and org.logo:
                        org_attrs["logo"] = org.logo
                    included.append(to_jsonapi_resource("organizations", org.id, org_attrs))

        data: list[dict[str, Any]] = []
        for item in items:
            attrs = self._to_item_attrs(item, now)
            relationships: dict[str, Any] = {}
            if getattr(item, "organization_id", None) is not None:
                relationships["organization"] = {
                    "data": {"type": "organizations", "id": str(item.organization_id)}
                }
            data.append(
                to_jsonapi_resource(
                    "auctions",
                    item.id,
                    attrs,
                    relationships=relationships or None,
                )
            )

        return to_jsonapi_list(
            data=data,
            total=total,
            page=page,
            per_page=per_page,
            included=included,
        )

    def get_public_auction(self, auction_id: int) -> dict[str, Any]:
        auction = self.repo.get_public_by_id(auction_id=auction_id)
        if not auction:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Auction not found.",
            )
        attrs = self._to_detail_attrs(auction, datetime.now(timezone.utc))
        relationships: dict[str, Any] = {}
        if getattr(auction, "organization_id", None) is not None:
            relationships["organization"] = {
                "data": {"type": "organizations", "id": str(auction.organization_id)}
            }
        return {
            "data": to_jsonapi_resource(
                "auctions",
                auction.id,
                attrs,
                relationships=relationships or None,
            )
        }