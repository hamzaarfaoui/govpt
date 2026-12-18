from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.organization import Organization
from app.models.user import User
from app.repositories.organization_repository import OrganizationRepository


class OrganizationsController(BaseController[Organization, OrganizationRepository]):
    """Logique métier et contrôle d'accès/périmètre pour les organisations."""

    repository_class = OrganizationRepository

    def __init__(self, db: Session, repository: OrganizationRepository | None = None):
        super().__init__(db, repository=repository)

    def _apply_scope_filters(
        self, current_user: User, filters: dict[str, Any]
    ) -> dict[str, Any]:
        """Restreint la liste au périmètre reseller/organization si l'utilisateur n'est pas staff."""
        if current_user.is_staff:
            return filters

        if current_user.reseller_id is not None and "reseller_id" not in filters:
            filters["reseller_id"] = current_user.reseller_id

        if current_user.organization_id is not None and "id" not in filters:
            filters["id"] = current_user.organization_id

        return filters

    def _ensure_can_access(self, org: Organization, current_user: User) -> None:
        if current_user.is_staff:
            return
        if (
            current_user.reseller_id is not None
            and org.reseller_id != current_user.reseller_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé à cette organisation (reseller différent)",
            )
        if (
            current_user.organization_id is not None
            and org.id != current_user.organization_id
            and org.owner_id != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé à cette organisation",
            )

    def list_organizations(
        self,
        current_user: User,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        reseller_id: int | None = None,
        owner_id: int | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        filters: dict[str, Any] = {}
        if reseller_id is not None:
            filters["reseller_id"] = reseller_id
        if owner_id is not None:
            filters["owner_id"] = owner_id

        filters = self._apply_scope_filters(current_user, filters)

        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def get_organization_for_user(
        self, org_id: int, current_user: User
    ) -> Organization:
        org = self.get_or_404(org_id)
        self._ensure_can_access(org, current_user)
        return org

    def create_organization(
        self, data: dict[str, Any], current_user: User
    ) -> Organization:
        payload = dict(data)
        payload["name"] = payload["name"].strip()
        payload["email"] = payload["email"].strip().lower()
        if payload.get("billing_email"):
            payload["billing_email"] = payload["billing_email"].strip().lower()

        if not current_user.is_staff and current_user.reseller_id is not None:
            payload["reseller_id"] = current_user.reseller_id

        if payload.get("owner_id") is None:
            payload["owner_id"] = current_user.id

        raw_slug = payload.get("slug")
        if raw_slug and raw_slug.strip():
            normalized_slug = self.repository.slugify(raw_slug)
            if self.repository.get_by_slug(normalized_slug):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Le slug '{normalized_slug}' est déjà utilisé",
                )
            payload["slug"] = normalized_slug
        else:
            payload["slug"] = self.repository.generate_unique_slug(payload["name"])

        return self.create_item(payload, commit=True)

    def update_organization(
        self, org_id: int, data: dict[str, Any], current_user: User
    ) -> Organization:
        org = self.get_organization_for_user(org_id, current_user)
        payload = dict(data)

        if "name" in payload and payload["name"] is not None:
            payload["name"] = payload["name"].strip()
        if "email" in payload and payload["email"] is not None:
            payload["email"] = payload["email"].strip().lower()
        if "billing_email" in payload and payload["billing_email"] is not None:
            payload["billing_email"] = payload["billing_email"].strip().lower()

        if "slug" in payload and payload["slug"] is not None:
            normalized_slug = self.repository.slugify(payload["slug"])
            if self.repository.get_by_slug(normalized_slug, exclude_org_id=org.id):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Le slug '{normalized_slug}' est déjà utilisé",
                )
            payload["slug"] = normalized_slug

        if not current_user.is_staff:
            payload.pop("reseller_id", None)

        return self.update_item(org.id, payload, commit=True)

    def delete_organization(
        self, org_id: int, current_user: User, soft: bool = True
    ) -> dict[str, Any]:
        org = self.get_organization_for_user(org_id, current_user)
        self.repository.delete(org, soft=soft, commit=True)
        return {"deleted": True, "id": org.id}