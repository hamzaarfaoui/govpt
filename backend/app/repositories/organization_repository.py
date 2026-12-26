import re
from typing import Any

from sqlalchemy import or_

from app.models.organization import Organization
from app.repositories.base_repository import BaseRepository


class OrganizationRepository(BaseRepository[Organization]):
    """Interactions base de données spécifiques à `organizations`."""

    model = Organization
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = True

    @staticmethod
    def slugify(value: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
        return slug or "organization"

    def get_by_slug(
        self, slug: str, exclude_org_id: int | None = None
    ) -> Organization | None:
        query = self.get_base_query().filter(Organization.slug == slug.strip().lower())
        if exclude_org_id is not None:
            query = query.filter(Organization.id != exclude_org_id)
        return query.first()

    def generate_unique_slug(
        self, base_name: str, exclude_org_id: int | None = None
    ) -> str:
        base_slug = self.slugify(base_name)
        candidate = base_slug
        counter = 1
        while self.get_by_slug(candidate, exclude_org_id=exclude_org_id) is not None:
            counter += 1
            candidate = f"{base_slug}-{counter}"
        return candidate

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[Organization], int]:
        query = self.get_base_query()
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Organization.name.ilike(term),
                    Organization.slug.ilike(term),
                    Organization.email.ilike(term),
                    Organization.phone.ilike(term),
                    Organization.billing_company_name.ilike(term),
                    Organization.billing_city.ilike(term),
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

    def list_public(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
    ) -> tuple[list[Organization], int]:
        query = self.get_base_query()

        if organization_id is not None:
            query = query.filter(Organization.id == organization_id)

        if hasattr(Organization, "active"):
            query = query.filter(Organization.active.is_(True))

        if search and search.strip():
            term = f"%{search.strip()}%"
            filters = [Organization.name.ilike(term)]
            if hasattr(Organization, "slug"):
                filters.append(Organization.slug.ilike(term))
            query = query.filter(or_(*filters))

        return self.paginate(
            page=page,
            per_page=per_page,
            custom_query=query,
        )

    def get_public_by_id(self, organization_id: int) -> Organization | None:
        query = self.get_base_query().filter(Organization.id == organization_id)
        if hasattr(Organization, "active"):
            query = query.filter(Organization.active.is_(True))
        return query.first()