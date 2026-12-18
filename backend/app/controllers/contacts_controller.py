from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.controllers.base_controller import BaseController
from app.models.contact import Contact
from app.models.user import User
from app.repositories.contact_repository import ContactRepository
from app.services.allowed_locations import (
    get_allowed_location_ids,
    sync_allowed_locations,
)

CONTACT_MODEL_TYPE = "App\\Models\\Contact"


class ContactsController(BaseController[Contact, ContactRepository]):
    """Logique métier et contrôle d'accès/périmètre pour les propriétaires (`contacts`)."""

    repository_class = ContactRepository

    def __init__(self, db: Session, repository: ContactRepository | None = None):
        super().__init__(db, repository=repository)

    def _ensure_can_access_contact(
        self, contact: Contact, current_user: User
    ) -> None:
        if current_user.is_staff:
            return
        if (
            current_user.organization_id is not None
            and contact.organization_id != current_user.organization_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès refusé à ce contact (organisation différente)",
            )

    def _normalize_payload(self, payload: dict[str, Any]) -> dict[str, Any]:
        for field in (
            "company_name",
            "title",
            "firstname",
            "lastname",
            "phone",
            "country",
            "state",
            "city",
            "zipcode",
            "address",
            "phone_extension",
            "phone_type",
            "contactable_type",
        ):
            if field in payload and isinstance(payload[field], str):
                cleaned = payload[field].strip()
                payload[field] = cleaned or None

        if "email" in payload and isinstance(payload["email"], str):
            cleaned_email = payload["email"].strip().lower()
            payload["email"] = cleaned_email or None

        return payload

    def list_contacts(
        self,
        current_user: User,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        organization_id: int | None = None,
        label_id: int | None = None,
        constitutive_law_id: int | None = None,
        uncollected_taxes: bool | None = None,
        city: str | None = None,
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
                detail="Accès refusé aux contacts d'une autre organisation",
            )

        if label_id is not None:
            filters["label_id"] = label_id
        if constitutive_law_id is not None:
            filters["constitutive_law_id"] = constitutive_law_id
        if uncollected_taxes is not None:
            filters["uncollected_taxes"] = uncollected_taxes
        if city and city.strip():
            filters["city"] = city.strip()

        items, total = self.repository.search_paginated(
            page=page,
            per_page=per_page,
            search=search,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def get_contact_for_user(
        self, contact_id: int, current_user: User
    ) -> Contact:
        contact = self.get_or_404(contact_id)
        self._ensure_can_access_contact(contact, current_user)
        contact.location_ids = get_allowed_location_ids(
            self.db, CONTACT_MODEL_TYPE, contact.id
        )
        return contact

    def create_contact(
        self,
        data: dict[str, Any],
        current_user: User,
        allow_duplicate: bool = False,
    ) -> Contact:
        payload = self._normalize_payload(dict(data))
        location_ids = payload.pop("location_ids", [])

        if not current_user.is_staff and current_user.organization_id is not None:
            payload["organization_id"] = current_user.organization_id

        org_id = int(payload["organization_id"])
        if not allow_duplicate:
            duplicate = self.repository.find_potential_duplicate(
                organization_id=org_id,
                email=payload.get("email"),
                phone=payload.get("phone"),
                firstname=payload.get("firstname"),
                lastname=payload.get("lastname"),
                company_name=payload.get("company_name"),
            )
            if duplicate:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Un contact similaire existe déjà (#{duplicate.id}) "
                        "dans cette organisation (passe `allow_duplicate=true` pour forcer)"
                    ),
                )

        contact = self.create_item(payload, commit=False)
        self.db.flush()
        sync_allowed_locations(self.db, CONTACT_MODEL_TYPE, contact.id, location_ids)
        self.repository.commit()
        self.db.refresh(contact)
        contact.location_ids = get_allowed_location_ids(
            self.db, CONTACT_MODEL_TYPE, contact.id
        )
        return contact

    def update_contact(
        self, contact_id: int, data: dict[str, Any], current_user: User
    ) -> Contact:
        contact = self.get_contact_for_user(contact_id, current_user)
        payload = self._normalize_payload(dict(data))
        location_ids = payload.pop("location_ids", None)

        if not current_user.is_staff:
            payload.pop("organization_id", None)

        contact = self.update_item(contact.id, payload, commit=False)
        if location_ids is not None:
            sync_allowed_locations(self.db, CONTACT_MODEL_TYPE, contact.id, location_ids)
        self.repository.commit()
        self.db.refresh(contact)
        contact.location_ids = get_allowed_location_ids(
            self.db, CONTACT_MODEL_TYPE, contact.id
        )
        return contact

    def delete_contact(
        self, contact_id: int, current_user: User, soft: bool = True
    ) -> dict[str, Any]:
        contact = self.get_contact_for_user(contact_id, current_user)
        self.repository.delete(contact, soft=soft, commit=True)
        return {"deleted": True, "id": contact.id}