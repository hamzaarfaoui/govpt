from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.controllers.public.organizations_controller import PublicOrganizationsController
from app.controllers.public.organization_templates_controller import (
    PublicOrganizationTemplatesController,
)

router = APIRouter(prefix="/organizations", tags=["Public Organizations"])


@router.get("")
@router.get("/", include_in_schema=False)
def list_public_organizations(
    request: Request,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None, max_length=191),
    db: Session = Depends(get_db),
):
    qp = request.query_params

    page_number = qp.get("page[number]")
    page_size = qp.get("page[size]")
    resolved_page = (
        int(page_number) if page_number and page_number.isdigit() and int(page_number) >= 1 else page
    )
    raw_id = qp.get("filter[id]")
    resolved_id = int(raw_id) if raw_id and raw_id.isdigit() else None
    resolved_per_page = (
        min(100, max(1, int(page_size))) if page_size and page_size.isdigit() else per_page
    )
    resolved_search = qp.get("filter[search]") or search

    controller = PublicOrganizationsController(db)
    payload = controller.list_public_organizations(
        page=resolved_page,
        per_page=resolved_per_page,
        search=resolved_search,
        organization_id=resolved_id,
    )
    return JSONResponse(content=payload, media_type="application/vnd.api+json")


@router.get("/{organization_id}")
def get_public_organization(
    organization_id: int,
    db: Session = Depends(get_db),
):
    controller = PublicOrganizationsController(db)
    payload = controller.get_public_organization(organization_id=organization_id)
    return JSONResponse(content=payload, media_type="application/vnd.api+json")

@router.get("/{organization_id}/templates")
def get_public_organization_templates(
    organization_id: int,
    db: Session = Depends(get_db),
):
    controller = PublicOrganizationTemplatesController(db)
    return controller.list_public_templates(organization_id=organization_id)