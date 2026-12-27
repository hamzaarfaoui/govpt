from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.organization import Organization
from app.repositories.location_repository import LocationRepository
from app.schemas.public.jsonapi import to_jsonapi_list, to_jsonapi_resource
from app.schemas.public.location import PublicLocationItem
from app.schemas.public.organization import PublicOrganizationDetail


class PublicLocationsController:
    def __init__(self, db: Session):
        self.db = db
        self.repo = LocationRepository(db)

    def list_public_locations(
        self,
        page: int = 1,
        per_page: int = 1000,
        search: Optional[str] = None,
        organization_id: Optional[int] = None,
        auction_id: Optional[int] = None,
        is_municipal: Optional[bool] = None,
        sort: Optional[str] = "name",
        include_organization: bool = False,
    ) -> dict[str, Any]:
        items, total = self.repo.list_public(
            page=page,
            per_page=per_page,
            search=search,
            organization_id=organization_id,
            auction_id=auction_id,
            is_municipal=is_municipal,
            sort=sort,
        )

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
            attrs = PublicLocationItem.model_validate(item).model_dump(
                mode="json", exclude={"id"}
            )
            relationships: dict[str, Any] = {}
            if getattr(item, "organization_id", None) is not None:
                relationships["organization"] = {
                    "data": {"type": "organizations", "id": str(item.organization_id)}
                }
            data.append(
                to_jsonapi_resource(
                    "locations",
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