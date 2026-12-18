import json
import re
from typing import Any
from sqlalchemy.orm import Session

from app.models.auction import Auction
from app.models.property import Property
from app.models.registration_division import RegistrationDivision


class PropertyImportService:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def parse_lots(raw_lots: str) -> list[dict[str, str]]:
        return [
            {"value": part.replace(" ", "").strip()}
            for part in re.split(r"\s*\|\s*", raw_lots or "")
            if part.replace(" ", "").strip()
        ]

    @staticmethod
    def _to_float(raw: str | None) -> float:
        if not raw:
            return 0.0
        cleaned = re.sub(r"[^\d,.-]", "", str(raw)).replace(",", ".")
        try:
            return float(cleaned)
        except ValueError:
            return 0.0

    def upsert_property(
        self,
        row: dict[str, str],
        auction: Auction,
        organization_id: int,
        stats: dict[str, Any],
        current_user_id: int,
    ) -> Property:
        property_number = row["NUMÉRO DE DOSSIER"].strip()
        prop = (
            self.db.query(Property)
            .filter(
                Property.property_number == property_number,
                Property.organization_id == organization_id,
            )
            .first()
        )
        if not prop:
            prop = Property()
            stats["propertiesAdded"] += 1
        else:
            stats["propertiesUpdated"] += 1

        batch_numbers = self.parse_lots(row.get("LOT (CADASTRE DU QUÉBEC)", ""))
        reg_div_name = row.get("CIRCONSCRIPTION FONCIÈRE", "")
        reg_div = (
            self.db.query(RegistrationDivision)
            .filter(RegistrationDivision.name == reg_div_name)
            .first()
        )

        lots_csv = ",".join(item["value"] for item in batch_numbers)
        designation_fr = (
            f"Un immeuble connu et désigné comme étant le lot {lots_csv} "
            f"du cadastre du Québec, circonscription foncière de {reg_div_name}"
        )
        designation_en = (
            f"A building known and designated as lot {lots_csv} "
            f"of the Quebec cadastre, property of {reg_div_name}"
        )

        taxes_mun = self._to_float(row.get("TAXES MUNICIPALES"))
        taxes_s1 = self._to_float(row.get("TAXES SCOLAIRES 1"))
        taxes_s2 = self._to_float(row.get("TAXES SCOLAIRES 2"))
        total_school = taxes_s1 + taxes_s2

        prop.property_number = property_number
        prop.address = (row.get("ADRESSE DE L'IMMEUBLE") or "").upper()
        prop.state = "Québec"
        prop.city = (row.get("MUNICIPALITÉ") or "").upper()
        prop.zipcode = row.get("CODE POSTAL DE L'IMMEUBLE") or "J051454"
        prop.country = "Canada"
        prop.batch_numbers = batch_numbers
        prop.registration_division_id = reg_div.id if reg_div else None
        prop.start_at = auction.start_at
        prop.end_at = auction.end_at
        prop.designation = designation_fr
        prop.designation_translate = {"fr": designation_fr, "en": designation_en}
        prop.acquisition_method = row.get("MODE D'ACQUISITION") or None
        prop.acquisition_number = row.get("NUMÉRO D'ACQUISITION") or None
        prop.owed_taxes_municipality = taxes_mun
        prop.owed_taxes_school_board = total_school
        if taxes_s2 > 0:
            prop.taxes_school_board_list = [
                {"name": "Taxes scolaires 1", "value": taxes_s1},
                {"name": "Taxes scolaires 2", "value": taxes_s2},
            ]
        prop.reference_css = row.get("RÉFÉRENCE CSS") or None
        prop.registration_number = row.get("MATRICULE") or None
        prop.property_type = row.get("TYPE DE PROPRIÉTÉ") or None
        prop.excerpt = row.get("NOTE") or None
        prop.origin = row.get("PROVENANCE") or None
        prop.auction_id = auction.id
        prop.organization_id = organization_id
        prop.created_by = current_user_id
        prop.updated_by = current_user_id

        self.db.add(prop)
        self.db.flush()
        return prop