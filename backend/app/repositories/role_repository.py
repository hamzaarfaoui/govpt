from typing import Any

from sqlalchemy import or_

from app.core.rbac import USER_MODEL_TYPES
from app.models.rbac import ModelHasRole, Permission, Role
from app.repositories.base_repository import BaseRepository


class RoleRepository(BaseRepository[Role]):
    model = Role
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = False

    def get_by_name_and_guard(
        self,
        name: str,
        guard_name: str,
        organization_id: int | None = None,
        reseller_id: int | None = None,
        exclude_role_id: int | None = None,
    ) -> Role | None:
        query = self.get_base_query().filter(
            Role.name == name.strip(),
            Role.guard_name == guard_name.strip(),
        )
        if organization_id is not None:
            query = query.filter(Role.organization_id == organization_id)
        if reseller_id is not None:
            query = query.filter(Role.reseller_id == reseller_id)
        if exclude_role_id is not None:
            query = query.filter(Role.id != exclude_role_id)
        return query.first()

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        guard_name: str | None = None,
        organization_id: int | None = None,
        reseller_id: int | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[Role], int]:
        query = self.get_base_query()
        filters: dict[str, Any] = {}
        if guard_name:
            filters["guard_name"] = guard_name.strip()
        if organization_id is not None:
            filters["organization_id"] = organization_id
        if reseller_id is not None:
            filters["reseller_id"] = reseller_id

        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Role.name.ilike(term),
                    Role.excerpt.ilike(term),
                    Role.guard_name.ilike(term),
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

    def get_permissions_by_ids(self, permission_ids: list[int]) -> list[Permission]:
        if not permission_ids:
            return []
        unique_ids = list(dict.fromkeys(permission_ids))
        return self.db.query(Permission).filter(Permission.id.in_(unique_ids)).all()

    def list_permissions(
        self,
        guard_name: str | None = None,
        scope: str | None = None,
        search: str | None = None,
    ) -> list[Permission]:
        query = self.db.query(Permission)
        if guard_name:
            query = query.filter(Permission.guard_name == guard_name.strip())
        if scope:
            query = query.filter(Permission.scope == scope.strip())
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Permission.key.ilike(term),
                    Permission.name.ilike(term),
                    Permission.scope.ilike(term),
                )
            )
        return query.order_by(Permission.scope.asc(), Permission.key.asc()).all()

    def sync_role_permissions(
        self, role: Role, permissions: list[Permission], commit: bool = True
    ) -> Role:
        role.permissions = permissions
        role.permissions_list = ",".join(p.key for p in permissions if p.key) if permissions else None
        self.db.flush()
        if commit:
            self.db.commit()
            self.db.refresh(role)
        return role

    def get_roles_by_ids(self, role_ids: list[int]) -> list[Role]:
        if not role_ids:
            return []
        unique_ids = list(dict.fromkeys(role_ids))
        return self.get_base_query().filter(Role.id.in_(unique_ids)).all()

    def sync_model_roles(
        self,
        model_id: int,
        role_ids: list[int],
        model_type: str = "App\\Models\\User",
        commit: bool = True,
    ) -> None:
        self.db.query(ModelHasRole).filter(
            ModelHasRole.model_id == model_id,
            ModelHasRole.model_type.in_(USER_MODEL_TYPES),
        ).delete(synchronize_session=False)

        for rid in dict.fromkeys(role_ids):
            self.db.add(
                ModelHasRole(
                    role_id=rid,
                    model_type=model_type,
                    model_id=model_id,
                )
            )
        self.db.flush()
        if commit:
            self.db.commit()

    def count_assigned_users(self, role_id: int) -> int:
        cnt = (
            self.db.query(ModelHasRole.model_id)
            .filter(
                ModelHasRole.role_id == role_id,
                ModelHasRole.model_type.in_(USER_MODEL_TYPES),
            )
            .distinct()
            .count()
        )
        return int(cnt or 0)