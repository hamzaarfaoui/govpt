from typing import Any

from sqlalchemy import or_, text

from app.core.rbac import USER_MODEL_TYPES
from app.models.location import Location
from app.repositories.base_repository import BaseRepository


class LocationRepository(BaseRepository[Location]):
    """Interactions base de données spécifiques à `locations`."""

    model = Location
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = True

    def get_by_org_and_name(
        self,
        organization_id: int,
        name: str,
        exclude_location_id: int | None = None,
    ) -> Location | None:
        query = self.get_base_query().filter(
            Location.organization_id == organization_id,
            Location.name == name.strip(),
        )
        if exclude_location_id is not None:
            query = query.filter(Location.id != exclude_location_id)
        return query.first()

    def get_by_org_and_code(
        self,
        organization_id: int,
        location_code: str,
        exclude_location_id: int | None = None,
    ) -> Location | None:
        query = self.get_base_query().filter(
            Location.organization_id == organization_id,
            Location.location_code == location_code.strip(),
        )
        if exclude_location_id is not None:
            query = query.filter(Location.id != exclude_location_id)
        return query.first()

    def get_allowed_location_ids_for_user(self, user_id: int) -> list[int]:
        rows = self.db.execute(
            text(
                "SELECT DISTINCT location_id FROM model_allowed_locations "
                "WHERE model_id = :user_id AND model_type IN :model_types"
            ),
            {"user_id": user_id, "model_types": USER_MODEL_TYPES},
        ).fetchall()
        return [int(r[0]) for r in rows if r[0] is not None]

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        filters: dict[str, Any] | None = None,
        allowed_location_ids: list[int] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[Location], int]:
        query = self.get_base_query()

        if allowed_location_ids is not None:
            if len(allowed_location_ids) == 0:
                return [], 0
            query = query.filter(Location.id.in_(allowed_location_ids))

        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Location.name.ilike(term),
                    Location.location_code.ilike(term),
                    Location.excerpt.ilike(term),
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