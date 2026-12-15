from datetime import datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.property import Property
from app.models.user import User
from app.repositories.property_repository import PropertyRepository
from app.services.allowed_locations import (
    get_allowed_location_ids,
    sync_allowed_locations,
)
from app.services.property_import.importer import PropertyImporter

PROPERTY_MODEL_TYPE = "App\\Models\\Property"


class PropertiesController(BaseController[Property, PropertyRepository]):
    """Logique métier et contrôle d'accès/périmètre pour les propriétés (`properties`)."""

    repository_class = PropertyRepository

    def __init__(self, db: Session, repository: PropertyRepository | None = None):
        super().__init__(db, repository=repository)
        self.importer = PropertyImporter(db)

    def _validate_dates(
        self,
        start_at: datetime | None,
        end_at: datetime | None,
        pre_opening_at: datetime | None = None,
    ) -> None:
        if start_at and end_at and end_at <= start_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La date de fin (`end_at`) doit être postérieure à la date de début (`start_at`)",
            )
        if pre_opening_at and start_at and pre_opening_at > start_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La pré-ouverture (`pre_opening_at`) ne peut pas être après `start_at`",
            )

    def _ensure_can_access_property(
        self, prop: Property, current_user: User
    ) -> None:
        if current_user.is_staff:
            return
        if (
            current_user.organization_id is not None
            and prop.organization_id != current_user.organization_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé à cette propriété (organisation différente)",
            )

    def list_properties(
        self,
        current_user: User,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
        auction_id: int | None = None,
        location_id: int | None = None,
        customer_id: int | None = None,
        status_filter: str | None = None,
        property_type: str | None = None,
        is_featured: bool | None = None,
        is_sold: bool | None = None,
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
                detail="Accès refusé aux propriétés d'une autre organisation",
            )

        if auction_id is not None:
            filters["auction_id"] = auction_id
        if location_id is not None:
            filters["location_id"] = location_id
        if customer_id is not None:
            filters["customer_id"] = customer_id
        if status_filter:
            filters["status"] = status_filter.strip()
        if property_type:
            filters["property_type"] = property_type.strip()
        if is_featured is not None:
            filters["is_featured"] = is_featured
        if is_sold is not None:
            filters["is_sold"] = is_sold

        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def get_property_for_user(
        self, property_id: int, current_user: User
    ) -> Property:
        prop = self.get_or_404(property_id)
        self._ensure_can_access_property(prop, current_user)
        prop.location_ids = get_allowed_location_ids(
            self.db, PROPERTY_MODEL_TYPE, prop.id
        )
        return prop

    def create_property(self, data: dict[str, Any], current_user: User) -> Property:
        payload = dict(data)
        location_ids = payload.pop("location_ids", [])

        payload["name"] = payload["name"].strip()
        if payload.get("reference"):
            payload["reference"] = payload["reference"].strip()
        if payload.get("property_type"):
            payload["property_type"] = payload["property_type"].strip()
        if payload.get("status"):
            payload["status"] = payload["status"].strip()

        if not current_user.is_staff and current_user.organization_id is not None:
            payload["organization_id"] = current_user.organization_id

        self._validate_dates(
            start_at=payload.get("start_at"),
            end_at=payload.get("end_at"),
            pre_opening_at=payload.get("pre_opening_at"),
        )

        if payload.get("starting_amount") is None and payload.get("initial_price") is not None:
            payload["starting_amount"] = payload["initial_price"]
        if payload.get("current_amount") is None and payload.get("starting_amount") is not None:
            payload["current_amount"] = payload["starting_amount"]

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

        prop = self.create_item(payload, commit=False)
        self.db.flush()
        sync_allowed_locations(self.db, PROPERTY_MODEL_TYPE, prop.id, location_ids)
        self.repository.commit()
        self.db.refresh(prop)
        prop.location_ids = get_allowed_location_ids(
            self.db, PROPERTY_MODEL_TYPE, prop.id
        )
        return prop

    def update_property(
        self, property_id: int, data: dict[str, Any], current_user: User
    ) -> Property:
        prop = self.get_property_for_user(property_id, current_user)
        payload = dict(data)
        location_ids = payload.pop("location_ids", None)

        for field in ("name", "reference", "property_type", "status"):
            if field in payload and payload[field] is not None:
                payload[field] = payload[field].strip()

        if "slug" in payload and payload["slug"] is not None:
            normalized_slug = self.repository.slugify(payload["slug"])
            if self.repository.get_by_slug(
                normalized_slug, exclude_property_id=prop.id
            ):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Le slug '{normalized_slug}' est déjà utilisé",
                )
            payload["slug"] = normalized_slug

        if not current_user.is_staff:
            payload.pop("organization_id", None)

        self._validate_dates(
            start_at=payload.get("start_at", prop.start_at),
            end_at=payload.get("end_at", prop.end_at),
            pre_opening_at=payload.get("pre_opening_at", prop.pre_opening_at),
        )

        prop = self.update_item(prop.id, payload, commit=False)
        if location_ids is not None:
            sync_allowed_locations(self.db, PROPERTY_MODEL_TYPE, prop.id, location_ids)
        self.repository.commit()
        self.db.refresh(prop)
        prop.location_ids = get_allowed_location_ids(
            self.db, PROPERTY_MODEL_TYPE, prop.id
        )
        return prop

    def delete_property(
        self, property_id: int, current_user: User, soft: bool = True
    ) -> dict[str, Any]:
        prop = self.get_property_for_user(property_id, current_user)
        self.repository.delete(prop, soft=soft, commit=True)
        return {"deleted": True, "id": prop.id}

    def import_properties(
        self,
        content: bytes,
        current_user: User,
        auction_id: int,
        organization_id: int | None = None,
        delimiter: str = ",",
        column_mapping: dict[str, str] | None = None,
        use_default_address: bool = False,
        dry_run: bool = False,
    ) -> dict[str, Any]:
        effective_org_id = organization_id
        if not current_user.is_staff and current_user.organization_id is not None:
            if organization_id is not None and organization_id != current_user.organization_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Accès refusé pour importer dans une autre organisation",
                )
            effective_org_id = current_user.organization_id

        return self.importer.import_file(
            content=content,
            current_user=current_user,
            auction_id=auction_id,
            organization_id=effective_org_id,
            delimiter=delimiter,
            column_mapping=column_mapping,
            use_default_address=use_default_address,
            dry_run=dry_run,
        )