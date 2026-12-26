from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.controllers.public.properties_controller import PublicPropertiesController

router = APIRouter(prefix="/properties", tags=["Public Properties"])


@router.get("")
@router.get("/", include_in_schema=False)
def list_public_properties(
    request: Request,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None, max_length=191),
    organization_id: Optional[int] = Query(None, ge=1),
    auction_id: Optional[int] = Query(None, ge=1),
    location_id: Optional[int] = Query(None, ge=1),
    property_type: Optional[str] = Query(None, max_length=191),
    include: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    qp = request.query_params

    page_number = qp.get("page[number]")
    page_size = qp.get("page[size]")
    resolved_page = int(page_number) if page_number and page_number.isdigit() else page
    resolved_per_page = int(page_size) if page_size and page_size.isdigit() else per_page

    resolved_search = qp.get("filter[search]") or search
    raw_org = qp.get("filter[organization]")
    resolved_org = int(raw_org) if raw_org and raw_org.isdigit() else organization_id
    raw_auction = qp.get("filter[auctionId]")
    resolved_auction = int(raw_auction) if raw_auction and raw_auction.isdigit() else auction_id
    resolved_type = qp.get("filter[property_type]") or property_type

    raw_status = qp.get("filter[auctionStatus]") or qp.get("auctionStatus")
    auction_statuses = (
        [s.strip() for s in raw_status.split(",") if s.strip()]
        if raw_status
        else None
    )

    raw_locations = qp.getlist("filter[allowedLocations][]") or qp.getlist("filter[allowedLocations]")
    location_ids = [int(v) for v in raw_locations if v.isdigit()] or None

    includes = {i.strip() for i in include.split(",") if i.strip()} if include else set()

    controller = PublicPropertiesController(db)
    payload = controller.list_public_properties(
        page=resolved_page,
        per_page=resolved_per_page,
        search=resolved_search,
        organization_id=resolved_org,
        auction_id=resolved_auction,
        location_id=location_id,
        location_ids=location_ids,
        property_type=resolved_type,
        auction_statuses=auction_statuses,
        include=includes,
    )
    return JSONResponse(content=payload, media_type="application/vnd.api+json")


@router.get("/{property_id}")
def get_public_property(
    property_id: int,
    db: Session = Depends(get_db),
):
    controller = PublicPropertiesController(db)
    payload = controller.get_public_property(property_id=property_id)
    return JSONResponse(content=payload, media_type="application/vnd.api+json")