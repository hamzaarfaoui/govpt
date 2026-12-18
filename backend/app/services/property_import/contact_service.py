import re
from typing import Any
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.constants.contact_information import ContactInformation
from app.models.contact import Contact
from app.models.label import Label


class ContactImportService:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _split_pipe(value: str) -> list[str]:
        return [part.strip() for part in str(value or "").split(" | ")]

    @staticmethod
    def _capitalize_name(value: str) -> str:
        lowered = value.strip().lower()
        return re.sub(r"\b\w", lambda m: m.group(0).upper(), lowered)

    def upsert_contacts(
        self,
        row: dict[str, str],
        organization_id: int,
        use_default_address: bool,
        stats: dict[str, Any],
    ) -> list[int]:
        first_names = self._split_pipe(row.get("PRÉNOM", ""))
        last_names = self._split_pipe(row.get("NOM", ""))
        types = self._split_pipe(row.get("TYPE", ""))
        addresses = self._split_pipe(row.get("ADRESSE DU PROPRIÉTAIRE", ""))
        cities = self._split_pipe(row.get("VILLE DU PROPRIÉTAIRE", ""))
        zipcodes = self._split_pipe(row.get("CODE POSTAL DU PROPRIÉTAIRE", ""))

        contact_ids: list[int] = []
        for idx, first_name in enumerate(first_names):
            last_name = (last_names[idx] if idx < len(last_names) else "").upper()
            owner_type = types[idx] if idx < len(types) else (types[0] if types else "")
            addr = addresses[idx] if idx < len(addresses) else (addresses[0] if addresses else "")
            city = cities[idx] if idx < len(cities) else (cities[0] if cities else "")
            postal = zipcodes[idx] if idx < len(zipcodes) else (zipcodes[0] if zipcodes else "")

            if not addr and not city and not postal:
                stats["contactEmtyAddress"] += 1
                if use_default_address:
                    stats["contactEmtyAddress"] -= 1
                    addr = ContactInformation.DEFAULT_ADDRESS["ADDRESS"]
                    city = ContactInformation.DEFAULT_ADDRESS["CITY"]
                    postal = ContactInformation.DEFAULT_ADDRESS["ZIPCODE"]
            elif not addr or not city or not postal:
                stats["contactIncorrectAddress"] += 1

            legal_form = (
                self.db.query(Label)
                .filter(Label.name_translate["fr"].as_string() == owner_type)
                .first()
            )

            contact: Contact | None = None
            if first_name != "" and last_name != "":
                contact = (
                    self.db.query(Contact)
                    .filter(
                        Contact.firstname == first_name,
                        Contact.lastname == last_name,
                        Contact.address == addr,
                        Contact.organization_id == organization_id,
                    )
                    .first()
                )
                if not contact:
                    contact = Contact()
                    stats["contactsAdded"] += 1
                else:
                    stats["contactsUpdated"] += 1
                contact.firstname = self._capitalize_name(first_name)
                contact.lastname = last_name
            elif first_name == "" and last_name != "":
                if re.search(r"\b(ET AL\.|A/S)\b", last_name):
                    contact = (
                        self.db.query(Contact)
                        .filter(
                            Contact.company_name == last_name,
                            Contact.address == addr,
                            Contact.organization_id == organization_id,
                        )
                        .first()
                    )
                else:
                    contact = (
                        self.db.query(Contact)
                        .filter(
                            Contact.company_name == last_name.strip(),
                            Contact.organization_id == organization_id,
                        )
                        .first()
                    )
                if not contact:
                    contact = Contact()
                    stats["contactsAdded"] += 1
                else:
                    stats["contactsUpdated"] += 1
                contact.company_name = last_name.strip()

            if contact is None:
                continue

            if legal_form:
                contact.label_id = legal_form.id
                law_slug = (
                    "loi-sur-les-societes-par-actions-quebec"
                    if legal_form.slug == "societe-par-actions"
                    else "regles-du-code-civil-du-quebec"
                )
                law = self.db.query(Label).filter(Label.slug == law_slug).first()
                if law:
                    contact.constitutive_law_id = law.id

            contact.address = addr or None
            contact.city = city or None
            contact.zipcode = postal or None
            contact.state = "Québec"
            contact.country = "Canada"
            contact.organization_id = organization_id

            self.db.add(contact)
            self.db.flush()
            contact_ids.append(contact.id)

        return contact_ids

    def sync_property_contacts(self, property_id: int, contact_ids: list[int]) -> None:
        self.db.execute(
            text(
                "DELETE FROM contact_property "
                "WHERE property_id = :pid AND property_type = :ptype"
            ),
            {"pid": property_id, "ptype": "App\\Models\\Property"},
        )
        for cid in dict.fromkeys(contact_ids):
            self.db.execute(
                text(
                    "INSERT INTO contact_property (contact_id, property_id, property_type) "
                    "VALUES (:cid, :pid, :ptype)"
                ),
                {"cid": cid, "pid": property_id, "ptype": "App\\Models\\Property"},
            )

    def sync_pivot(self, table: str, owner_col: str, owner_id: int, target_col: str, ids: list[int]) -> None:
        self.db.execute(text(f"DELETE FROM {table} WHERE {owner_col} = :oid"), {"oid": owner_id})
        for tid in dict.fromkeys(ids):
            self.db.execute(
                text(f"INSERT INTO {table} ({owner_col}, {target_col}) VALUES (:oid, :tid)"),
                {"oid": owner_id, "tid": tid},
            )