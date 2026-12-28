from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.roles_controller import RolesController
from app.core.database import get_db
from app.core.rbac import get_current_user, require_permission
from app.models.user import User
from app.schemas.role import (
    PermissionSummary,
    RoleCreate,
    RolePermissionsSync,
    RoleResponse,
    RoleUpdate,
)

router = APIRouter(prefix="/roles", tags=["Roles & Permissions"])


@router.get("/options")
def list_role_options_route(
    organization_id: int | None = None,
    reseller_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Multi-tenant guard: an org-scoped user can only list roles of their own organization.
    effective_org_id = (
        current_user.organization_id
        if current_user.organization_id is not None
        else organization_id
    )
    effective_reseller_id = (
        None if current_user.organization_id is not None else reseller_id
    )

    result = RolesController(db).list_roles(
        page=1,
        per_page=100,
        organization_id=effective_org_id,
        reseller_id=effective_reseller_id,
    )
    return [{"id": item.id, "name": item.name} for item in result["items"]]


@router.get("")
def list_roles_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    guard_name: str | None = None,
    organization_id: int | None = None,
    reseller_id: int | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_VIEW_MODULE_ROLES")),
):
    result = RolesController(db).list_roles(
        page=page,
        per_page=per_page,
        search=search,
        guard_name=guard_name,
        organization_id=organization_id,
        reseller_id=reseller_id,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [RoleResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/permissions", response_model=list[PermissionSummary])
def list_permissions_route(
    guard_name: str | None = None,
    scope: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_VIEW_MODULE_ROLES")),
):
    return RolesController(db).list_permissions(
        guard_name=guard_name, scope=scope, search=search
    )


@router.get("/{role_id}", response_model=RoleResponse)
def get_role_route(
    role_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_VIEW_ROLES")),
):
    return RolesController(db).get_or_404(role_id)


@router.post("", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
def create_role_route(
    payload: RoleCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_CREATE_ROLES")),
):
    return RolesController(db).create_role(payload.model_dump())


@router.patch("/{role_id}", response_model=RoleResponse)
def update_role_route(
    role_id: int,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_EDIT_ROLES")),
):
    return RolesController(db).update_role(
        role_id, payload.model_dump(exclude_unset=True)
    )


@router.put("/{role_id}/permissions", response_model=RoleResponse)
def sync_role_permissions_route(
    role_id: int,
    payload: RolePermissionsSync,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_EDIT_ROLES")),
):
    return RolesController(db).sync_role_permissions(role_id, payload.permission_ids)


@router.delete("/{role_id}")
def delete_role_route(
    role_id: int,
    force: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_DELETE_ROLES")),
):
    return RolesController(db).delete_role(role_id=role_id, force=force)