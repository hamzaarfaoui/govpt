from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.core.security import hash_password
from app.models.user import User
from app.repositories.role_repository import RoleRepository
from app.repositories.user_repository import UserRepository


class UsersController(BaseController[User, UserRepository]):
    repository_class = UserRepository
    USER_MODEL_TYPE = "App\\Models\\User"

    def __init__(
        self,
        db: Session,
        repository: UserRepository | None = None,
        role_repository: RoleRepository | None = None,
    ):
        super().__init__(db, repository=repository)
        self.role_repository = role_repository or RoleRepository(db)

    def _apply_password_hash(self, payload: dict[str, Any]) -> dict[str, Any]:
        raw_password = payload.pop("password", None)
        if raw_password:
            payload["password"] = hash_password(raw_password)
        return payload

    def _validate_email_unique(
        self, email: str | None, exclude_user_id: int | None = None
    ) -> None:
        if email and self.repository.get_by_email(email, exclude_user_id=exclude_user_id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Un utilisateur avec cet e-mail existe déjà",
            )

    def _validate_role_ids(self, role_ids: list[int]) -> list[int]:
        if not role_ids:
            return []
        unique_ids = list(dict.fromkeys(role_ids))
        roles = self.role_repository.get_roles_by_ids(unique_ids)
        if len(roles) != len(unique_ids):
            found = {r.id for r in roles}
            missing = [rid for rid in unique_ids if rid not in found]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Rôles introuvables : {missing}",
            )
        return unique_ids

    def list_users(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        active: bool | None = None,
        organization_id: int | None = None,
        reseller_id: int | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        filters: dict[str, Any] = {"is_in_trash": False}
        if active is not None:
            filters["active"] = active
        if organization_id is not None:
            filters["organization_id"] = organization_id
        if reseller_id is not None:
            filters["reseller_id"] = reseller_id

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
        role_ids = payload.pop("role_ids", [])

        if payload.get("email"):
            payload["email"] = payload["email"].strip().lower()
        if not payload.get("locale"):
            payload["locale"] = "fr"

        self._validate_email_unique(payload.get("email"))
        valid_role_ids = self._validate_role_ids(role_ids or [])
        payload = self._apply_password_hash(payload)

        user = self.create_item(payload, commit=False)
        self.role_repository.sync_model_roles(
            model_id=user.id,
            role_ids=valid_role_ids,
            model_type=self.USER_MODEL_TYPE,
            commit=False,
        )
        self.repository.commit()
        self.db.refresh(user)
        return user

    def update_user(self, user_id: int, data: dict[str, Any]) -> User:
        self.get_or_404(user_id)
        payload = dict(data)
        role_ids = payload.pop("role_ids", None)

        if payload.get("email"):
            payload["email"] = payload["email"].strip().lower()

        self._validate_email_unique(payload.get("email"), exclude_user_id=user_id)
        valid_role_ids: list[int] | None = None
        if role_ids is not None:
            valid_role_ids = self._validate_role_ids(role_ids)

        payload = self._apply_password_hash(payload)

        user = self.update_item(user_id, payload, commit=False)
        if valid_role_ids is not None:
            self.role_repository.sync_model_roles(
                model_id=user.id,
                role_ids=valid_role_ids,
                model_type=self.USER_MODEL_TYPE,
                commit=False,
            )
        self.repository.commit()
        self.db.refresh(user)
        return user

    def delete_user(
        self,
        user_id: int,
        current_user_id: int | None = None,
        soft: bool = True,
    ) -> dict[str, Any]:
        if current_user_id is not None and int(user_id) == int(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Vous ne pouvez pas supprimer votre propre compte",
            )
        user = self.get_or_404(user_id)
        if soft:
            self.repository.update(user, {"is_in_trash": True}, commit=False)
        return self.delete_item(user_id, soft=soft, commit=True)