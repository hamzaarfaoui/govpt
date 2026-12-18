from typing import Any
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.models.auction import Auction
from app.models.user import User
from app.services.property_import.contact_service import ContactImportService
from app.services.property_import.file_reader import read_spreadsheet_bytes
from app.services.property_import.header_normalizer import HeaderMapper
from app.services.property_import.location_service import LocationImportService
from app.services.property_import.property_service import PropertyImportService


class PropertyImporter:
    def __init__(self, db: Session):
        self.db = db
        self.location_service = LocationImportService(db)
        self.property_service = PropertyImportService(db)
        self.contact_service = ContactImportService(db)

    def _sync_model_allowed_locations(
        self,
        model_type: str,
        model_id: int,
        location_ids: list[int],
    ) -> None:
        self.db.execute(
            text(
                "DELETE FROM model_allowed_locations "
                "WHERE model_type = :model_type AND model_id = :model_id"
            ),
            {"model_type": model_type, "model_id": model_id},
        )
        for loc_id in dict.fromkeys(location_ids):
            self.db.execute(
                text(
                    "INSERT INTO model_allowed_locations (model_type, model_id, location_id) "
                    "VALUES (:model_type, :model_id, :location_id)"
                ),
                {"model_type": model_type, "model_id": model_id, "location_id": loc_id},
            )

    def import_file(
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
        raw_rows = read_spreadsheet_bytes(content, delimiter=delimiter)
        mapper = HeaderMapper(custom_mapping=column_mapping)
        rows, detected_mapping = mapper.normalize_rows(raw_rows)

        stats: dict[str, Any] = {
            "dry_run": dry_run,
            "contactsAdded": 0,
            "contactsUpdated": 0,
            "propertiesAdded": 0,
            "propertiesUpdated": 0,
            "contactEmtyAddress": 0,
            "contactIncorrectAddress": 0,
            "errors": [],
            "meta": {
                "rows_read": len(rows),
                "column_mapping": detected_mapping,
            },
        }

        contacts_locations: dict[int, list[int]] = {}

        for idx, row in enumerate(rows):
            if not row.get("NUMÉRO DE DOSSIER"):
                continue

            line_name = f"LINE {idx + 2}"
            try:
                auction = self.db.query(Auction).filter(Auction.id == auction_id).first()
                if not auction:
                    stats["errors"].append({"name": line_name, "error": "Auction not found"})
                    continue

                org_id = int(organization_id or auction.organization_id)
                if (
                    not current_user.is_staff
                    and current_user.organization_id is not None
                    and org_id != int(current_user.organization_id)
                ):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Accès refusé à cette organisation",
                    )

                location_ids = self.location_service.sync_locations(
                    row=row,
                    organization_id=org_id,
                    errors=stats["errors"],
                )
                prop = self.property_service.upsert_property(
                    row=row,
                    auction=auction,
                    organization_id=org_id,
                    stats=stats,
                    current_user_id=int(current_user.id),
                )
                contact_ids = self.contact_service.upsert_contacts(
                    row=row,
                    organization_id=org_id,
                    use_default_address=use_default_address,
                    stats=stats,
                )

                for cid in contact_ids:
                    contacts_locations.setdefault(cid, []).extend(location_ids)

                self.contact_service.sync_property_contacts(prop.id, contact_ids)
                self._sync_model_allowed_locations(
                    model_type="App\\Models\\Property",
                    model_id=prop.id,
                    location_ids=location_ids,
                )
            except HTTPException:
                raise
            except Exception as exc:
                stats["errors"].append({"name": line_name, "error": str(exc)})

        for cid, locs in contacts_locations.items():
            self.contact_service.sync_pivot(
                table="contact_location",
                owner_col="contact_id",
                owner_id=cid,
                target_col="location_id",
                ids=locs,
            )

        if dry_run:
            self.db.rollback()
        else:
            self.db.commit()

        return stats