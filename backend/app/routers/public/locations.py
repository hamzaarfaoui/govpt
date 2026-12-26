from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.controllers.public.locations_controller import PublicLocationsController
from app.core.database import get_db

router = APIRouter(prefix="/locations", tags=["Public Locations"])


def _parse_bool(value: Optional[str]) -> Optional[bool]:
    if value is None:
        return None
    lowered = value.strip().lower()
    if lowered in {"1", "true", "yes"}:
        return True
    if lowered in {"0", "false", "no"}:
        return False
    return None


@router.get("")
@router.get("/", include_in_schema=False)
def list_public_locations(
    request: Request,
    page: int = Query(1, ge=1),
    per_page: int = Query(1000, ge=1, le=2000),
    search: Optional[str] = Query(None, max_length=191),
    organization_id: Optional[int] = Query(None, ge=1),
    sort: Optional[str] = Query("name", max_length=64),
    include: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    qp = request.query_params

    page_number = qp.get("page[number]")
    page_size = qp.get("page[size]")
    resolved_page = (
        int(page_number) if page_number and page_number.isdigit() and int(page_number) >= 1 else page
    )
    resolved_per_page = (
        min(2000, max(1, int(page_size))) if page_size and page_size.isdigit() else per_page
    )

    raw_municipal = qp.get("filter[is_municipal]") or qp.get("is_municipal")
    is_municipal = _parse_bool(raw_municipal)

    raw_org = qp.get("filter[organization]") or qp.get("filter[organization_id]")
    resolved_org = int(raw_org) if raw_org and raw_org.isdigit() else organization_id

    raw_auction = qp.get("filter[auction]") or qp.get("filter[auction_id]")
    resolved_auction = int(raw_auction) if raw_auction and raw_auction.isdigit() else None

    resolved_search = qp.get("filter[search]") or search
    includes = {i.strip() for i in include.split(",") if i.strip()} if include else set()

    controller = PublicLocationsController(db)
    payload = controller.list_public_locations(
        page=resolved_page,
        per_page=resolved_per_page,
        search=resolved_search,
        organization_id=resolved_org,
        auction_id=resolved_auction,
        is_municipal=is_municipal,
        sort=sort,
        include_organization="organization" in includes,
    )
    return JSONResponse(content=payload, media_type="application/vnd.api+json")