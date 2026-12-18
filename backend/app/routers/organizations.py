from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.organizations_controller import OrganizationsController
from app.core.database import get_db
from app.core.rbac import get_current_user, require_permission
from app.models.user import User
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationResponse,
    OrganizationUpdate,
)

router = APIRouter(prefix="/organizations", tags=["Organizations"])


@router.get("")
def list_organizations_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    reseller_id: int | None = None,
    owner_id: int | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_ORGANIZATIONS")),
):
    result = OrganizationsController(db).list_organizations(
        current_user=current_user,
        page=page,
        per_page=per_page,
        search=search,
        reseller_id=reseller_id,
        owner_id=owner_id,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [OrganizationResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{org_id}", response_model=OrganizationResponse)
def get_organization_route(
    org_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_ORGANIZATIONS")),
):
    return OrganizationsController(db).get_organization_for_user(org_id, current_user)


@router.post(
    "", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED
)
def create_organization_route(
    payload: OrganizationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_CREATE_ORGANIZATIONS")),
):
    return OrganizationsController(db).create_organization(
        payload.model_dump(), current_user
    )


@router.patch("/{org_id}", response_model=OrganizationResponse)
def update_organization_route(
    org_id: int,
    payload: OrganizationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_EDIT_ORGANIZATIONS")),
):
    return OrganizationsController(db).update_organization(
        org_id, payload.model_dump(exclude_unset=True), current_user
    )


@router.delete("/{org_id}")
def delete_organization_route(
    org_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_DELETE_ORGANIZATIONS")),
):
    return OrganizationsController(db).delete_organization(
        org_id=org_id, current_user=current_user, soft=soft
    )