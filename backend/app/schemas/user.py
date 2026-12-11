from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.users_controller import UsersController
from app.database import get_db
from app.dependencies import get_current_user, require_permission
from app.models.user import User
from app.schemas.user import UserCreate, UserResponse, UserUpdate

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("")
def list_users_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    active: bool | None = None,
    organization_id: int | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_MANAGE_USERS")),
):
    result = UsersController(db).list_users(
        page=page,
        per_page=per_page,
        search=search,
        active=active,
        organization_id=organization_id,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [UserResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{user_id}", response_model=UserResponse)
def get_user_route(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_MANAGE_USERS")),
):
    return UsersController(db).get_or_404(user_id)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user_route(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_MANAGE_USERS")),
):
    return UsersController(db).create_user(payload.model_dump())


@router.patch("/{user_id}", response_model=UserResponse)
def update_user_route(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("PERM_MANAGE_USERS")),
):
    return UsersController(db).update_user(user_id, payload.model_dump(exclude_unset=True))


@router.delete("/{user_id}")
def delete_user_route(
    user_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: User = Depends(require_permission("PERM_MANAGE_USERS")),
):
    return UsersController(db).delete_user(
        user_id=user_id,
        current_user_id=current_user.id,
        soft=soft,
    )