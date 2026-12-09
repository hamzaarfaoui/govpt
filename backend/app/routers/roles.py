from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.models.rbac import Role, Permission
from app.schemas.role import RoleCreate, RoleUpdate, RoleResponse, PermissionResponse

router = APIRouter(tags=["Roles & Permissions"])


def _sync_role_permissions(db: Session, role: Role, permission_ids: list[int]) -> None:
    perms = db.query(Permission).filter(Permission.id.in_(permission_ids)).all()
    role.permissions = perms
    role.permissions_list = ",".join(p.name for p in perms if p.name)


@router.get("/permissions", response_model=list[PermissionResponse])
def list_existing_permissions(
    scope: str | None = Query(default=None),
    _: User = Depends(require_permission("roles.index", "roles.create", "roles.update", "permissions.index")),
    db: Session = Depends(get_db),
):
    query = db.query(Permission)
    if scope:
        query = query.filter(Permission.scope == scope)
    return query.all()


@router.get("/roles", response_model=list[RoleResponse])
def list_roles(
    organization_id: int | None = Query(default=None),
    _: User = Depends(require_permission("roles.index", "roles.view", "list-roles")),
    db: Session = Depends(get_db),
):
    query = db.query(Role).filter(Role.deleted_at.is_(None))
    if organization_id is not None:
        query = query.filter(Role.organization_id == organization_id)
    return query.all()


@router.get("/roles/{role_id}", response_model=RoleResponse)
def get_role(
    role_id: int,
    _: User = Depends(require_permission("roles.show", "roles.view", "view-role")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id, Role.deleted_at.is_(None)).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rôle introuvable")
    return role


@router.post("/roles", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RoleCreate,
    _: User = Depends(require_permission("roles.create", "roles.store", "create-role")),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    role_data = payload.model_dump(exclude={"permission_ids"})
    role = Role(**role_data, created_at=now, updated_at=now)
    db.add(role)
    db.flush()

    if payload.permission_ids:
        _sync_role_permissions(db, role, payload.permission_ids)

    db.commit()
    db.refresh(role)
    return role


@router.put("/roles/{role_id}", response_model=RoleResponse)
@router.patch("/roles/{role_id}", response_model=RoleResponse)
def update_role(
    role_id: int,
    payload: RoleUpdate,
    _: User = Depends(require_permission("roles.update", "roles.edit", "edit-role")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id, Role.deleted_at.is_(None)).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rôle introuvable")

    updates = payload.model_dump(exclude_unset=True, exclude={"permission_ids"})
    for field, value in updates.items():
        setattr(role, field, value)

    if payload.permission_ids is not None:
        _sync_role_permissions(db, role, payload.permission_ids)

    role.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(role)
    return role


@router.delete("/roles/{role_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_role(
    role_id: int,
    _: User = Depends(require_permission("roles.delete", "roles.destroy", "delete-role")),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id, Role.deleted_at.is_(None)).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rôle introuvable")
    if role.system:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Impossible de supprimer un rôle système",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    role.deleted_at = now
    role.updated_at = now
    db.commit()
    return None