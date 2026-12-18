import io
import json
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi.responses import FileResponse

from app.controllers.properties_controller import PropertiesController
from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.schemas.property import PropertyCreate, PropertyResponse, PropertyUpdate
from app.schemas.property_import import PropertyImportResponse

router = APIRouter(prefix="/properties", tags=["Properties"])


@router.get("/registration-divisions")
def list_registration_divisions_route(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_PROPERTIES")),
):
    _ = current_user
    try:
        rows = db.execute(
            text("SELECT id, name FROM registration_divisions ORDER BY name ASC")
        ).fetchall()
        return [{"id": int(r.id), "name": str(r.name)} for r in rows]
    except Exception:
        return []


@router.get("/import/template")
def download_import_template_route(
    current_user: User = Depends(require_permission("PERM_IMPORT_PROPERTIES")),
):
    _ = current_user
    template_path = Path("app/assets/properties.xlsx")
    if not template_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Modèle d'import introuvable",
        )

    return FileResponse(
        path=template_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename="properties.xlsx",
    )


@router.get("")
def list_properties_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    organization_id: int | None = None,
    auction_id: int | None = None,
    location_id: int | None = None,
    customer_id: int | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    property_type: str | None = None,
    is_featured: bool | None = None,
    is_sold: bool | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_PROPERTIES")),
):
    result = PropertiesController(db).list_properties(
        current_user=current_user,
        page=page,
        per_page=per_page,
        search=search,
        organization_id=organization_id,
        auction_id=auction_id,
        location_id=location_id,
        customer_id=customer_id,
        status_filter=status_filter,
        property_type=property_type,
        is_featured=is_featured,
        is_sold=is_sold,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [PropertyResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{property_id}", response_model=PropertyResponse)
def get_property_route(
    property_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_PROPERTIES")),
):
    return PropertiesController(db).get_property_for_user(property_id, current_user)


@router.post("", response_model=PropertyResponse, status_code=status.HTTP_201_CREATED)
def create_property_route(
    payload: PropertyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_CREATE_PROPERTIES")),
):
    return PropertiesController(db).create_property(payload.model_dump(), current_user)


@router.patch("/{property_id}", response_model=PropertyResponse)
def update_property_route(
    property_id: int,
    payload: PropertyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_EDIT_PROPERTIES")),
):
    return PropertiesController(db).update_property(
        property_id, payload.model_dump(exclude_unset=True), current_user
    )


@router.delete("/{property_id}")
def delete_property_route(
    property_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_DELETE_PROPERTIES")),
):
    return PropertiesController(db).delete_property(
        property_id=property_id, current_user=current_user, soft=soft
    )


@router.post("/import", response_model=PropertyImportResponse, status_code=status.HTTP_200_OK)
async def import_properties_route(
    file: UploadFile = File(...),
    auction_id: int = Form(...),
    organization_id: int | None = Form(default=None),
    delimiter: str = Form(default=","),
    column_mapping: str | None = Form(default=None),
    use_default_address: bool = Form(default=False),
    dry_run: bool = Form(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_IMPORT_PROPERTIES")),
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

    return PropertiesController(db).import_properties(
        content=content,
        current_user=current_user,
        auction_id=auction_id,
        organization_id=organization_id,
        delimiter=delimiter,
        column_mapping=parsed_mapping,
        use_default_address=use_default_address,
        dry_run=dry_run,
    )