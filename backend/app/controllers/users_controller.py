from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.user import User
from app.repositories.user_repository import UserRepository


class UsersController(BaseController[User, UserRepository]):
    """Logique métier et validation pour les utilisateurs."""

    repository_class = UserRepository

    def __init__(
        self,
        db: Session,
        repository: UserRepository | None = None,
        password_hasher: Any = None,
    ):
        super().__init__(db, repository=repository)
        self.password_hasher = password_hasher

    def _hash_password(self, plain_password: str) -> str:
        if callable(self.password_hasher):
            return self.password_hasher(plain_password)
        try:
            from app.core.security import get_password_hash  # adapte selon ton module auth

            return get_password_hash(plain_password)
        except ImportError:
            import hashlib

            return hashlib.sha256(plain_password.encode("utf-8")).hexdigest()

    def _apply_password_hash(self, payload: dict[str, Any]) -> dict[str, Any]:
        raw_password = payload.pop("password", None)
        if raw_password:
            payload["password"] = self._hash_password(raw_password)
        return payload

    def _validate_email_unique(
        self, email: str | None, exclude_user_id: Any = None
    ) -> None:
        if email and self.repository.get_by_email(email, exclude_user_id=exclude_user_id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Un utilisateur avec cet e-mail existe déjà",
            )

    def list_users(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        active: bool | None = None,
        organization_id: int | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        filters: dict[str, Any] = {}
        if active is not None:
            filters["active"] = active
        if organization_id is not None:
            filters["organization_id"] = organization_id

        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def create_user(self, data: dict[str, Any]) -> User:
        payload = dict(data)
        role_ids = payload.pop("role_ids", None)

        if payload.get("email"):
            payload["email"] = payload["email"].strip().lower()

        self._validate_email_unique(payload.get("email"))
        payload = self._apply_password_hash(payload)

        user = self.create_item(payload, commit=False)
        if role_ids is not None:
            self.repository.sync_roles(user, role_ids, commit=False)
        self.repository.commit()
        self.db.refresh(user)
        return user

    def update_user(self, user_id: Any, data: dict[str, Any]) -> User:
        self.get_or_404(user_id)
        payload = dict(data)
        role_ids = payload.pop("role_ids", None)

        if payload.get("email"):
            payload["email"] = payload["email"].strip().lower()

        self._validate_email_unique(payload.get("email"), exclude_user_id=user_id)
        payload = self._apply_password_hash(payload)

        user = self.update_item(user_id, payload, commit=False)
        if role_ids is not None:
            self.repository.sync_roles(user, role_ids, commit=False)
        self.repository.commit()
        self.db.refresh(user)
        return user

    def delete_user(
        self,
        user_id: Any,
        current_user_id: Any | None = None,
        soft: bool = True,
    ) -> dict[str, Any]:
        if current_user_id is not None and str(user_id) == str(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Vous ne pouvez pas supprimer votre propre compte",
            )
        return self.delete_item(user_id, soft=soft)