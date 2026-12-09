from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User
from app.models.rbac import Role, Permission, ModelHasRole

bearer_scheme = HTTPBearer(auto_error=True)

USER_MODEL_TYPES = ("App\\Models\\User", "User", "user")


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expiré",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token JWT invalide",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Payload JWT invalide",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = (
        db.query(User)
        .filter(
            User.id == int(user_id),
            User.deleted_at.is_(None),
            User.is_in_trash.is_(False),
        )
        .first()
    )
    if not user or not user.active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur inactif ou introuvable",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def get_user_roles(db: Session, user_id: int) -> list[Role]:
    role_ids = [
        row.role_id
        for row in db.query(ModelHasRole)
        .filter(
            ModelHasRole.model_id == user_id,
            ModelHasRole.model_type.in_(USER_MODEL_TYPES),
        )
        .all()
    ]
    if not role_ids:
        return []
    return (
        db.query(Role)
        .filter(Role.id.in_(role_ids), Role.deleted_at.is_(None))
        .all()
    )


def get_user_permission_names(db: Session, user: User) -> set[str]:
    if user.is_staff:
        all_perms = db.query(Permission).all()
        return {p.name for p in all_perms} | {p.key for p in all_perms if p.key}

    roles = get_user_roles(db, user.id)
    perms: set[str] = set()
    for role in roles:
        if role.name.lower() in ("super-admin", "admin"):
            all_perms = db.query(Permission).all()
            return {p.name for p in all_perms} | {p.key for p in all_perms if p.key}
        for perm in role.permissions:
            if perm.name:
                perms.add(perm.name)
            if perm.key:
                perms.add(perm.key)
    return perms


def require_permission(*required_permissions: str):
    def permission_checker(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> User:
        user_perms = get_user_permission_names(db, current_user)
        if not any(p in user_perms for p in required_permissions):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission refusée. Requis : {', '.join(required_permissions)}",
            )
        return current_user

    return permission_checker