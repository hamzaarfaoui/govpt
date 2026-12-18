from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.users_controller import UsersController
from app.core.database import get_db
from app.core.rbac import (
    get_current_user,
    get_user_permission_names,
    get_user_roles,
    require_permission,
)
from app.models.user import User
from app.schemas.user import RoleSummary, UserCreate, UserResponse, UserUpdate

router = APIRouter(prefix="/users", tags=["Users"])


def _serialize_user(db: Session, user: User) -> UserResponse:
    roles = get_user_roles(db, user.id)
    perms = sorted(get_user_permission_names(db, user))
    data = UserResponse.model_validate(user).model_dump()
    data["roles"] = [RoleSummary.model_validate(r).model_dump() for r in roles]
    data["permissions"] = perms
    return UserResponse(**data)


@router.get("")
def list_users_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    active: bool | None = None,
    organization_id: int | None = None,
    reseller_id: int | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_VIEW_MODULE_USERS")),
):
    result = UsersController(db).list_users(
        page=page,
        per_page=per_page,
        search=search,
        active=active,
        organization_id=organization_id,
        reseller_id=reseller_id,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [_serialize_user(db, item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{user_id}", response_model=UserResponse)
def get_user_route(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_VIEW_USERS")),
):
    user = UsersController(db).get_or_404(user_id)
    return _serialize_user(db, user)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user_route(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_CREATE_USERS")),
):
    user = UsersController(db).create_user(payload.model_dump())
    return _serialize_user(db, user)


@router.patch("/{user_id}", response_model=UserResponse)
def update_user_route(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_EDIT_USERS")),
):
    user = UsersController(db).update_user(user_id, payload.model_dump(exclude_unset=True))
    return _serialize_user(db, user)


@router.delete("/{user_id}")
def delete_user_route(
    user_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: User = Depends(require_permission("PERM_DELETE_USERS")),
):
    return UsersController(db).delete_user(
        user_id=user_id,
        current_user_id=current_user.id,
        soft=soft,
    )