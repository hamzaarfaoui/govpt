from typing import Any

from sqlalchemy import or_

from app.models.user import User
from app.repositories.base_repository import BaseRepository


class UserRepository(BaseRepository[User]):
    """Interactions base de données spécifiques à User."""

    model = User
    default_order_by = "id"
    default_order_desc = True

    def get_by_email(self, email: str, exclude_user_id: Any = None) -> User | None:
        query = self.get_base_query().filter(User.email == email.strip().lower())
        if exclude_user_id is not None:
            query = query.filter(User.id != exclude_user_id)
        return query.first()

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[User], int]:
        query = self.get_base_query()
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    User.email.ilike(term),
                    User.firstname.ilike(term),
                    User.lastname.ilike(term),
                    User.company_name.ilike(term),
                    User.phone.ilike(term),
                )
            )

        return self.paginate(
            page=page,
            per_page=per_page,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
            custom_query=query,
        )

    def sync_roles(self, user: User, role_ids: list[int], commit: bool = True) -> User:
        if not hasattr(user, "roles"):
            return user
        try:
            from app.models.role import Role  # adapte selon ton modèle Role

            roles = self.db.query(Role).filter(Role.id.in_(role_ids)).all() if role_ids else []
            user.roles = roles
            self.db.flush()
            if commit:
                self.db.commit()
                self.db.refresh(user)
        except ImportError:
            pass
        return user