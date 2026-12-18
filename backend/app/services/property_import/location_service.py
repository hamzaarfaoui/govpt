import re
from sqlalchemy.orm import Session

from app.constants.municipalities import Municipalities
from app.constants.services_scolaires import ServicesScolaires
from app.models.location import Location


class LocationImportService:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _title_fr(text: str) -> str:
        return re.sub(r"(?:^|[-\s])\S", lambda m: m.group(0).upper(), text.lower())

    def sync_locations(
        self,
        row: dict[str, str],
        organization_id: int,
        errors: list[dict[str, str]],
    ) -> list[int]:
        location_ids: list[int] = []
        matricule = row.get("MATRICULE", "")
        muni_code = matricule[:5]
        muni_name = row.get("MUNICIPALITÉ", "")

        muni_info = next(
            (
                m
                for m in Municipalities.MUNICIPALITIES
                if m["code"] == muni_code or m["name"] == muni_name
            ),
            None,
        )
        if muni_info and muni_name:
            formatted_name = f"{muni_info['status']} de {self._title_fr(muni_name)}"
            try:
                loc = (
                    self.db.query(Location)
                    .filter(
                        Location.location_code == muni_info["code"],
                        Location.organization_id == organization_id,
                    )
                    .first()
                )
                if not loc:
                    loc = Location()
                loc.name = formatted_name
                loc.location_code = muni_info["code"]
                loc.is_municipal = muni_info["status"] == "Municipalité"
                loc.organization_id = organization_id
                self.db.add(loc)
                self.db.flush()
                location_ids.append(loc.id)
            except Exception as exc:
                errors.append({"name": f"LOCATION {formatted_name}", "error": str(exc)})

        for col in ("CENTRE SCOLAIRE 1", "CENTRE SCOLAIRE 2"):
            raw_css = row.get(col, "").strip()
            if not raw_css:
                continue
            css_info = next(
                (s for s in ServicesScolaires.SERVICES_SCOLAIRES if s["label"] == raw_css),
                None,
            )
            if not css_info:
                continue
            css_name = self._title_fr(raw_css.replace("CSS", "Centre de services scolaire"))
            try:
                loc = (
                    self.db.query(Location)
                    .filter(
                        Location.name == css_name,
                        Location.organization_id == organization_id,
                    )
                    .first()
                )
                if not loc:
                    loc = Location()
                loc.name = css_name
                loc.location_code = css_info["code"]
                loc.is_municipal = False
                loc.organization_id = organization_id
                self.db.add(loc)
                self.db.flush()
                location_ids.append(loc.id)
            except Exception as exc:
                errors.append({"name": f"LOCATION {css_name}", "error": str(exc)})

        return location_ids