import re
from typing import Any

from sqlalchemy import or_

from app.models.property import Property
from app.repositories.base_repository import BaseRepository


class PropertyRepository(BaseRepository[Property]):
    """Interactions base de données spécifiques à `properties`."""

    model = Property
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = True

    @staticmethod
    def slugify(value: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
        return slug or "property"

    def get_by_slug(
        self, slug: str, exclude_property_id: int | None = None
    ) -> Property | None:
        query = self.get_base_query().filter(Property.slug == slug.strip().lower())
        if exclude_property_id is not None:
            query = query.filter(Property.id != exclude_property_id)
        return query.first()

    def generate_unique_slug(
        self, base_name: str, exclude_property_id: int | None = None
    ) -> str:
        base_slug = self.slugify(base_name)
        candidate = base_slug
        counter = 1
        while (
            self.get_by_slug(candidate, exclude_property_id=exclude_property_id)
            is not None
        ):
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
    ) -> tuple[list[Property], int]:
        query = self.get_base_query()
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Property.name.ilike(term),
                    Property.slug.ilike(term),
                    Property.reference.ilike(term),
                    Property.property_type.ilike(term),
                    Property.city.ilike(term),
                    Property.address.ilike(term),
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