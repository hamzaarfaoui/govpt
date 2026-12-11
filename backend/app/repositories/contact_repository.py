from typing import Any

from sqlalchemy import or_, text

from app.models.contact import Contact
from app.repositories.base_repository import BaseRepository


class ContactRepository(BaseRepository[Contact]):
    """Interactions base de données spécifiques à `contacts` (propriétaires)."""

    model = Contact
    soft_delete_enabled = True
    default_order_by = "id"
    default_order_desc = True

    def find_potential_duplicate(
        self,
        organization_id: int,
        email: str | None = None,
        phone: str | None = None,
        firstname: str | None = None,
        lastname: str | None = None,
        company_name: str | None = None,
        exclude_contact_id: int | None = None,
    ) -> Contact | None:
        query = self.get_base_query().filter(Contact.organization_id == organization_id)
        if exclude_contact_id is not None:
            query = query.filter(Contact.id != exclude_contact_id)

        conditions = []
        if email and email.strip():
            conditions.append(Contact.email == email.strip().lower())
        if phone and phone.strip():
            conditions.append(Contact.phone == phone.strip())
        if firstname and firstname.strip() and lastname and lastname.strip():
            conditions.append(
                (Contact.firstname.ilike(firstname.strip()))
                & (Contact.lastname.ilike(lastname.strip()))
            )
        if company_name and company_name.strip():
            conditions.append(Contact.company_name.ilike(company_name.strip()))

        if not conditions:
            return None

        return query.filter(or_(*conditions)).first()

    def count_linked_properties(self, contact_id: int) -> int:
        row = self.db.execute(
            text(
                "SELECT COUNT(*) FROM contact_property WHERE contact_id = :cid"
            ),
            {"cid": contact_id},
        ).fetchone()
        return int(row[0] or 0) if row else 0

    def search_paginated(
        self,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[Contact], int]:
        query = self.get_base_query()
        if search and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Contact.company_name.ilike(term),
                    Contact.firstname.ilike(term),
                    Contact.lastname.ilike(term),
                    Contact.email.ilike(term),
                    Contact.phone.ilike(term),
                    Contact.city.ilike(term),
                    Contact.address.ilike(term),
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