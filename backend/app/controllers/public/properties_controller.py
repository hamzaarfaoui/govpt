from typing import Any, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.auction import Auction
from app.models.organization import Organization
from app.repositories.property_repository import PropertyRepository
from app.schemas.public.auction import PublicAuctionListItem
from app.schemas.public.jsonapi import to_jsonapi_list, to_jsonapi_resource
from app.schemas.public.organization import PublicOrganizationListItem
from app.schemas.public.property import (
    PublicPropertyDetail,
    PublicPropertyListItem,
)

PUBLIC_PROPERTY_STATUSES = ("ACTIVE", "APPROVED", "CONFIRMED", "SOLD")


class PublicPropertiesController:
    def __init__(self, db: Session):
        self.db = db
        self.repo = PropertyRepository(db)

    def list_public_properties(
        self,
        page: int = 1,
        per_page: int = 9,
        search: Optional[str] = None,
        organization_id: Optional[int] = None,
        auction_id: Optional[int] = None,
        location_id: Optional[int] = None,
        location_ids: Optional[list[int]] = None,
        property_type: Optional[str] = None,
        auction_statuses: Optional[list[str] | tuple[str, ...]] = None,
        include: Optional[set[str]] = None,
    ) -> dict[str, Any]:
        includes = include or set()

        items, total = self.repo.list_public(
            page=page,
            per_page=per_page,
            search=search,
            organization_id=organization_id,
            auction_id=auction_id,
            location_id=location_id,
            location_ids=location_ids,
            property_type=property_type,
            auction_statuses=auction_statuses,
            allowed_statuses=PUBLIC_PROPERTY_STATUSES,
        )

        included: list[dict[str, Any]] = []
        included_keys: set[tuple[str, str]] = set()

        if "organization" in includes and items:
            org_ids = {p.organization_id for p in items if p.organization_id is not None}
            if org_ids:
                orgs = self.db.query(Organization).filter(Organization.id.in_(org_ids)).all()
                for org in orgs:
                    key = ("organizations", str(org.id))
                    if key not in included_keys:
                        included_keys.add(key)
                        attrs = PublicOrganizationListItem.model_validate(org).model_dump(
                            mode="json", exclude={"id"}
                        )
                        included.append(to_jsonapi_resource("organizations", org.id, attrs))

        if "auction" in includes and items:
            auction_ids = {p.auction_id for p in items if p.auction_id is not None}
            if auction_ids:
                auctions = self.db.query(Auction).filter(Auction.id.in_(auction_ids)).all()
                for auc in auctions:
                    key = ("auctions", str(auc.id))
                    if key not in included_keys:
                        included_keys.add(key)
                        attrs = PublicAuctionListItem.model_validate(auc).model_dump(
                            mode="json", exclude={"id", "organization"}
                        )
                        included.append(to_jsonapi_resource("auctions", auc.id, attrs))

        data: list[dict[str, Any]] = []
        for item in items:
            attrs = PublicPropertyListItem.model_validate(item).model_dump(
                mode="json", exclude={"id"}
            )
            relationships: dict[str, Any] = {}
            if item.organization_id is not None:
                relationships["organization"] = {
                    "data": {"type": "organizations", "id": str(item.organization_id)}
                }
            if item.auction_id is not None:
                relationships["auction"] = {
                    "data": {"type": "auctions", "id": str(item.auction_id)}
                }
            data.append(
                to_jsonapi_resource(
                    "properties",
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

    def get_public_property(self, property_id: int) -> dict[str, Any]:
        prop = self.repo.get_public_by_id(
            property_id=property_id,
            allowed_statuses=PUBLIC_PROPERTY_STATUSES,
        )
        if not prop:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Property not found or not publicly available.",
            )
        attrs = PublicPropertyDetail.model_validate(prop).model_dump(
            mode="json", exclude={"id"}
        )
        return {"data": to_jsonapi_resource("properties", prop.id, attrs)}