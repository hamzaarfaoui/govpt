from typing import Any, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories.organization_repository import OrganizationRepository
from app.schemas.public.jsonapi import to_jsonapi_list, to_jsonapi_resource
from app.schemas.public.organization import (
    PublicOrganizationDetail,
    PublicOrganizationListItem,
)


class PublicOrganizationsController:
    def __init__(self, db: Session):
        self.repo = OrganizationRepository(db)

    def list_public_organizations(
        self,
        page: int = 1,
        per_page: int = 20,
        search: Optional[str] = None,
        organization_id: Optional[int] = None,
    ) -> dict[str, Any]:
        items, total = self.repo.list_public(
            page=page,
            per_page=per_page,
            search=search,
            organization_id=organization_id,
        )

        data: list[dict[str, Any]] = []
        data: list[dict[str, Any]] = []
        for item in items:
            attrs = PublicOrganizationDetail.model_validate(item).model_dump(
                mode="json", exclude={"id"}
            )
            if hasattr(item, "logo") and item.logo:
                attrs["logo"] = item.logo
            data.append(to_jsonapi_resource("organizations", item.id, attrs))

        return to_jsonapi_list(
            data=data,
            total=total,
            page=page,
            per_page=per_page,
        )

    def get_public_organization(self, organization_id: int) -> dict[str, Any]:
        org = self.repo.get_public_by_id(organization_id=organization_id)
        if not org:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Organization not found or not publicly available.",
            )
        attrs = PublicOrganizationDetail.model_validate(org).model_dump(
                mode="json", exclude={"id"}
        )
        return {"data": to_jsonapi_resource("organizations", org.id, attrs)}