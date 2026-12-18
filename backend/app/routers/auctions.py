from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.auctions_controller import AuctionsController
from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.schemas.auction import AuctionCreate, AuctionResponse, AuctionUpdate

router = APIRouter(prefix="/auctions", tags=["Auctions"])


@router.get("")
def list_auctions_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    organization_id: int | None = None,
    auction_type: str | None = None,
    object_type: str | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_AUCTIONS")),
):
    result = AuctionsController(db).list_auctions(
        current_user=current_user,
        page=page,
        per_page=per_page,
        search=search,
        organization_id=organization_id,
        auction_type=auction_type,
        object_type=object_type,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [AuctionResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{auction_id}", response_model=AuctionResponse)
def get_auction_route(
    auction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_AUCTIONS")),
):
    return AuctionsController(db).get_auction_for_user(auction_id, current_user)


@router.post("", response_model=AuctionResponse, status_code=status.HTTP_201_CREATED)
def create_auction_route(
    payload: AuctionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_CREATE_AUCTIONS")),
):
    return AuctionsController(db).create_auction(payload.model_dump(), current_user)


@router.patch("/{auction_id}", response_model=AuctionResponse)
def update_auction_route(
    auction_id: int,
    payload: AuctionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_EDIT_AUCTIONS")),
):
    return AuctionsController(db).update_auction(
        auction_id, payload.model_dump(exclude_unset=True), current_user
    )


@router.delete("/{auction_id}")
def delete_auction_route(
    auction_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_DELETE_AUCTIONS")),
):
    return AuctionsController(db).delete_auction(
        auction_id=auction_id, current_user=current_user, soft=soft
    )