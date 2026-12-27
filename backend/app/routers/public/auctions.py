from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.controllers.public.auctions_controller import PublicAuctionsController
from app.core.database import get_db

router = APIRouter(prefix="/auctions", tags=["Public Auctions"])


@router.get("")
@router.get("/", include_in_schema=False)
def list_public_auctions(
    request: Request,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None, max_length=191),
    organization_id: Optional[int] = Query(None, ge=1),
    auction_type: Optional[str] = Query(None, max_length=64),
    object_type: Optional[str] = Query(None, max_length=64),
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
        min(100, max(1, int(page_size))) if page_size and page_size.isdigit() else per_page
    )

    raw_org = qp.get("filter[organization]") or qp.get("filter[organization_id]")
    resolved_org = int(raw_org) if raw_org and raw_org.isdigit() else organization_id

    raw_status = qp.get("filter[status]") or qp.get("status")
    statuses = [s.strip() for s in raw_status.split(",") if s.strip()] if raw_status else None
    includes = {i.strip() for i in include.split(",") if i.strip()} if include else set()

    controller = PublicAuctionsController(db)
    payload = controller.list_public_auctions(
        page=resolved_page,
        per_page=resolved_per_page,
        search=search,
        organization_id=resolved_org,
        auction_type=auction_type,
        object_type=object_type,
        statuses=statuses,
        include_organization="organization" in includes,
    )
    return JSONResponse(content=payload, media_type="application/vnd.api+json")


@router.get("/{auction_id}")
def get_public_auction(
    auction_id: int,
    db: Session = Depends(get_db),
):
    controller = PublicAuctionsController(db)
    payload = controller.get_public_auction(auction_id=auction_id)
    return JSONResponse(content=payload, media_type="application/vnd.api+json")