# app/routers/property_import_router.py
import json
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.controllers.property_import_controller import PropertyImportController
from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.schemas.property_import import PropertyImportResponse

router = APIRouter(prefix="/properties", tags=["Properties"])


@router.post("/import", response_model=PropertyImportResponse, status_code=status.HTTP_200_OK)
async def import_properties_endpoint(
    file: UploadFile = File(...),
    auction_id: int = Form(...),
    organization_id: int | None = Form(default=None),
    delimiter: str = Form(default=","),
    column_mapping: str | None = Form(default=None),
    use_default_address: bool = Form(default=False),
    dry_run: bool = Form(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_SYNC_PROPERTIES")),
):
    parsed_mapping: dict[str, str] | None = None
    if column_mapping:
        try:
            loaded = json.loads(column_mapping)
            if not isinstance(loaded, dict):
                raise ValueError("column_mapping doit être un objet JSON")
            parsed_mapping = {str(k): str(v) for k, v in loaded.items()}
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"column_mapping invalide : {exc}",
            )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Fichier vide")

    return PropertyImportController(db).handle_import(
        content=content,
        current_user=current_user,
        auction_id=auction_id,
        organization_id=organization_id,
        delimiter=delimiter,
        column_mapping=parsed_mapping,
        use_default_address=use_default_address,
        dry_run=dry_run,
    )