from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.rbac import Permission, Role
from app.repositories.role_repository import RoleRepository


class RolesController(BaseController[Role, RoleRepository]):
    repository_class = RoleRepository

    def list_roles(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        guard_name: str | None = None,
        organization_id: int | None = None,
        reseller_id: int | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            guard_name=guard_name,
            organization_id=organization_id,
            reseller_id=reseller_id,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def list_permissions(
        self,
        guard_name: str | None = None,
        scope: str | None = None,
        search: str | None = None,
    ) -> list[Permission]:
        return self.repository.list_permissions(
            guard_name=guard_name, scope=scope, search=search
        )

    def _validate_unique_role(
        self,
        name: str,
        guard_name: str,
        organization_id: int | None = None,
        reseller_id: int | None = None,
        exclude_role_id: int | None = None,
    ) -> None:
        existing = self.repository.get_by_name_and_guard(
            name=name,
            guard_name=guard_name,
            organization_id=organization_id,
            reseller_id=reseller_id,
            exclude_role_id=exclude_role_id,
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Le rôle '{name}' existe déjà pour le guard '{guard_name}'",
            )

    def _resolve_permissions(
        self, permission_ids: list[int], expected_guard: str
    ) -> list[Permission]:
        if not permission_ids:
            return []
        unique_ids = list(dict.fromkeys(permission_ids))
        permissions = self.repository.get_permissions_by_ids(unique_ids)
        if len(permissions) != len(unique_ids):
            found = {p.id for p in permissions}
            missing = [pid for pid in unique_ids if pid not in found]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Permissions introuvables : {missing}",
            )
        wrong_guard = [p.key for p in permissions if p.guard_name != expected_guard]
        if wrong_guard:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Guard incompatible ('{expected_guard}' attendu) "
                    f"pour les permissions : {wrong_guard}"
                ),
            )
        return permissions

    def create_role(self, data: dict[str, Any]) -> Role:
        payload = dict(data)
        permission_ids = payload.pop("permission_ids", [])

        name = payload["name"].strip()
        guard_name = (payload.get("guard_name") or "web").strip()
        payload["name"] = name
        payload["guard_name"] = guard_name

        self._validate_unique_role(
            name=name,
            guard_name=guard_name,
            organization_id=payload.get("organization_id"),
            reseller_id=payload.get("reseller_id"),
        )
        permissions = self._resolve_permissions(permission_ids, guard_name)

        role = self.create_item(payload, commit=False)
        self.repository.sync_role_permissions(role, permissions, commit=False)
        self.repository.commit()
        self.db.refresh(role)
        return role

    def update_role(self, role_id: int, data: dict[str, Any]) -> Role:
        role = self.get_or_404(role_id)
        payload = dict(data)
        permission_ids = payload.pop("permission_ids", None)

        new_name = payload["name"].strip() if payload.get("name") else role.name
        new_guard = (
            payload["guard_name"].strip()
            if payload.get("guard_name")
            else role.guard_name
        )
        new_org_id = (
            payload["organization_id"]
            if "organization_id" in payload
            else role.organization_id
        )
        new_res_id = (
            payload["reseller_id"] if "reseller_id" in payload else role.reseller_id
        )

        if "name" in payload:
            payload["name"] = new_name
        if "guard_name" in payload:
            payload["guard_name"] = new_guard

        self._validate_unique_role(
            name=new_name,
            guard_name=new_guard,
            organization_id=new_org_id,
            reseller_id=new_res_id,
            exclude_role_id=role_id,
        )

        permissions_to_sync: list[Permission] | None = None
        if permission_ids is not None:
            permissions_to_sync = self._resolve_permissions(permission_ids, new_guard)

        role = self.update_item(role_id, payload, commit=False)
        if permissions_to_sync is not None:
            self.repository.sync_role_permissions(role, permissions_to_sync, commit=False)

        self.repository.commit()
        self.db.refresh(role)
        return role

    def sync_role_permissions(self, role_id: int, permission_ids: list[int]) -> Role:
        role = self.get_or_404(role_id)
        permissions = self._resolve_permissions(permission_ids, role.guard_name)
        return self.repository.sync_role_permissions(role, permissions, commit=True)

    def delete_role(self, role_id: int, force: bool = False) -> dict[str, Any]:
        role = self.get_or_404(role_id)
        if bool(role.system):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Le rôle système '{role.name}' ne peut pas être supprimé",
            )
        assigned_count = self.repository.count_assigned_users(role_id)
        if assigned_count > 0 and not force:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Impossible de supprimer ce rôle : attribué à "
                    f"{assigned_count} utilisateur(s)"
                ),
            )
        self.repository.delete(role, soft=True, commit=True)
        return {"deleted": True, "id": role_id}