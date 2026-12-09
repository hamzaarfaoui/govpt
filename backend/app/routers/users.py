from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import hash_password
from app.core.rbac import require_permission, get_user_roles
from app.models.user import User
from app.models.rbac import ModelHasRole, Role
from app.schemas.user import UserCreate, UserUpdate, UserResponse, RoleSummary

router = APIRouter(prefix="/users", tags=["Users"])


def _sync_user_roles(db: Session, user_id: int, role_ids: list[int]) -> None:
    db.query(ModelHasRole).filter(
        ModelHasRole.model_id == user_id,
        ModelHasRole.model_type == "App\\Models\\User",
    ).delete(synchronize_session=False)

    if role_ids:
        valid_roles = (
            db.query(Role).filter(Role.id.in_(role_ids), Role.deleted_at.is_(None)).all()
        )
        for r in valid_roles:
            db.add(
                ModelHasRole(
                    role_id=r.id,
                    model_type="App\\Models\\User",
                    model_id=user_id,
                )
            )


def _to_user_response(db: Session, user: User) -> UserResponse:
    roles = get_user_roles(db, user.id)
    data = UserResponse.model_validate(user)
    data.roles = [RoleSummary.model_validate(r) for r in roles]
    return data


@router.get("", response_model=list[UserResponse])
def list_users(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    organization_id: int | None = Query(default=None),
    _: User = Depends(require_permission("users.index", "users.view", "list-users")),
    db: Session = Depends(get_db),
):
    query = db.query(User).filter(User.deleted_at.is_(None), User.is_in_trash.is_(False))
    if organization_id is not None:
        query = query.filter(User.organization_id == organization_id)
    users = query.offset(skip).limit(limit).all()
    return [_to_user_response(db, u) for u in users]


@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int,
    _: User = Depends(require_permission("users.show", "users.view", "view-user")),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.id == user_id, User.deleted_at.is_(None), User.is_in_trash.is_(False))
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")
    return _to_user_response(db, user)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    _: User = Depends(require_permission("users.create", "users.store", "create-user")),
    db: Session = Depends(get_db),
):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cet email est déjà utilisé")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    user_data = payload.model_dump(exclude={"password", "role_ids"})
    user = User(
        **user_data,
        password=hash_password(payload.password),
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    db.flush()

    if payload.role_ids:
        _sync_user_roles(db, user.id, payload.role_ids)

    db.commit()
    db.refresh(user)
    return _to_user_response(db, user)


@router.put("/{user_id}", response_model=UserResponse)
@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    payload: UserUpdate,
    _: User = Depends(require_permission("users.update", "users.edit", "edit-user")),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.id == user_id, User.deleted_at.is_(None), User.is_in_trash.is_(False))
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

    updates = payload.model_dump(exclude_unset=True, exclude={"password", "role_ids"})
    if "email" in updates and updates["email"] != user.email:
        conflict = db.query(User).filter(User.email == updates["email"], User.id != user_id).first()
        if conflict:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cet email est déjà utilisé")

    for field, value in updates.items():
        setattr(user, field, value)

    if payload.password:
        user.password = hash_password(payload.password)

    user.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

    if payload.role_ids is not None:
        _sync_user_roles(db, user.id, payload.role_ids)

    db.commit()
    db.refresh(user)
    return _to_user_response(db, user)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    _: User = Depends(require_permission("users.delete", "users.destroy", "delete-user")),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.id == user_id, User.deleted_at.is_(None))
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Utilisateur introuvable")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    user.deleted_at = now
    user.is_in_trash = True
    user.active = False
    user.updated_at = now
    db.commit()
    return None