from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.location import Location
from app.models.user import User
from app.repositories.location_repository import LocationRepository


class LocationsController(BaseController[Location, LocationRepository]):
    """Logique métier et contrôle d'accès/périmètre pour les locations."""

    repository_class = LocationRepository

    def __init__(self, db: Session, repository: LocationRepository | None = None):
        super().__init__(db, repository=repository)

    def _get_allowed_ids_if_restricted(self, current_user: User) -> list[int] | None:
        if current_user.is_staff:
            return None
        if bool(getattr(current_user, "restrict_to_locations", False)):
            return self.repository.get_allowed_location_ids_for_user(current_user.id)
        return None

    def _ensure_can_access_location(
        self, location: Location, current_user: User
    ) -> None:
        if current_user.is_staff:
            return
        if (
            current_user.organization_id is not None
            and location.organization_id != current_user.organization_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé à cette location (organisation différente)",
            )
        if bool(getattr(current_user, "restrict_to_locations", False)):
            allowed_ids = self.repository.get_allowed_location_ids_for_user(
                current_user.id
            )
            if location.id not in allowed_ids and location.manager_id != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Accès refusé à cette location",
                )

    def _validate_unique_constraints(
        self,
        organization_id: int,
        name: str,
        location_code: str | None,
        exclude_location_id: int | None = None,
    ) -> None:
        if self.repository.get_by_org_and_name(
            organization_id=organization_id,
            name=name,
            exclude_location_id=exclude_location_id,
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"La location '{name}' existe déjà pour cette organisation",
            )

        if location_code:
            if self.repository.get_by_org_and_code(
                organization_id=organization_id,
                location_code=location_code,
                exclude_location_id=exclude_location_id,
            ):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Le code '{location_code}' est déjà utilisé dans cette organisation",
                )

    def list_locations(
        self,
        current_user: User,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
        manager_id: int | None = None,
        is_municipal: bool | None = None,
        unorganized_territory: bool | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        filters: dict[str, Any] = {}
        if organization_id is not None:
            filters["organization_id"] = organization_id
        elif not current_user.is_staff and current_user.organization_id is not None:
            filters["organization_id"] = current_user.organization_id

        if (
            not current_user.is_staff
            and current_user.organization_id is not None
            and filters.get("organization_id") != current_user.organization_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé aux locations d'une autre organisation",
            )

        if manager_id is not None:
            filters["manager_id"] = manager_id
        if is_municipal is not None:
            filters["is_municipal"] = is_municipal
        if unorganized_territory is not None:
            filters["unorganized_territory"] = unorganized_territory

        allowed_ids = self._get_allowed_ids_if_restricted(current_user)

        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            filters=filters,
            allowed_location_ids=allowed_ids,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def get_location_for_user(
        self, location_id: int, current_user: User
    ) -> Location:
        location = self.get_or_404(location_id)
        self._ensure_can_access_location(location, current_user)
        return location

    def create_location(self, data: dict[str, Any], current_user: User) -> Location:
        payload = dict(data)
        payload["name"] = payload["name"].strip()
        if payload.get("location_code") is not None:
            code = payload["location_code"].strip()
            payload["location_code"] = code or None

        if not current_user.is_staff and current_user.organization_id is not None:
            payload["organization_id"] = current_user.organization_id

        org_id = int(payload["organization_id"])
        self._validate_unique_constraints(
            organization_id=org_id,
            name=payload["name"],
            location_code=payload.get("location_code"),
        )
        return self.create_item(payload, commit=True)

    def update_location(
        self, location_id: int, data: dict[str, Any], current_user: User
    ) -> Location:
        location = self.get_location_for_user(location_id, current_user)
        payload = dict(data)

        if "name" in payload and payload["name"] is not None:
            payload["name"] = payload["name"].strip()
        if "location_code" in payload:
            if payload["location_code"] is not None:
                code = payload["location_code"].strip()
                payload["location_code"] = code or None

        if not current_user.is_staff:
            payload.pop("organization_id", None)

        target_org_id = int(payload.get("organization_id", location.organization_id))
        target_name = str(payload.get("name", location.name))
        target_code = (
            payload["location_code"]
            if "location_code" in payload
            else location.location_code
        )

        self._validate_unique_constraints(
            organization_id=target_org_id,
            name=target_name,
            location_code=target_code,
            exclude_location_id=location.id,
        )
        return self.update_item(location.id, payload, commit=True)

    def delete_location(
        self, location_id: int, current_user: User, soft: bool = True
    ) -> dict[str, Any]:
        location = self.get_location_for_user(location_id, current_user)
        self.repository.delete(location, soft=soft, commit=True)
        return {"deleted": True, "id": location.id}