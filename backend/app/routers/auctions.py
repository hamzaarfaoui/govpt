from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.models.organization import Organization
from app.models.location import Location
from app.models.auction import Auction
from app.schemas.auction import (
    AuctionCreate,
    AuctionUpdate,
    AuctionResponse,
    LocationSummary,
    _validate_auction_dates,
)

router = APIRouter(prefix="/auctions", tags=["Auctions"])

AUCTION_MODEL_TYPE = "App\\Models\\Auction"


def _sync_auction_locations(db: Session, auction_id: int, location_ids: list[int]) -> None:
    db.execute(
        text(
            "DELETE FROM model_allowed_locations "
            "WHERE model_type = :mtype AND model_id = :mid"
        ),
        {"mtype": AUCTION_MODEL_TYPE, "mid": auction_id},
    )

    if location_ids:
        unique_ids = list(dict.fromkeys(location_ids))
        valid_locs = (
            db.query(Location)
            .filter(Location.id.in_(unique_ids), Location.deleted_at.is_(None))
            .all()
        )
        valid_map = {loc.id: loc for loc in valid_locs}
        missing = [lid for lid in unique_ids if lid not in valid_map]
        if missing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Locations introuvables : {missing}",
            )

        for lid in unique_ids:
            db.execute(
                text(
                    "INSERT INTO model_allowed_locations (model_type, model_id, location_id) "
                    "VALUES (:mtype, :mid, :lid)"
                ),
                {"mtype": AUCTION_MODEL_TYPE, "mid": auction_id, "lid": lid},
            )


def _get_auction_locations(db: Session, auction_id: int) -> list[LocationSummary]:
    rows = db.execute(
        text(
            "SELECT location_id FROM model_allowed_locations "
            "WHERE model_type = :mtype AND model_id = :mid"
        ),
        {"mtype": AUCTION_MODEL_TYPE, "mid": auction_id},
    ).fetchall()
    loc_ids = [r[0] for r in rows]
    if not loc_ids:
        return []
    locs = (
        db.query(Location)
        .filter(Location.id.in_(loc_ids), Location.deleted_at.is_(None))
        .all()
    )
    by_id = {loc.id: loc for loc in locs}
    return [
        LocationSummary.model_validate(by_id[lid])
        for lid in loc_ids
        if lid in by_id
    ]


def _to_auction_response(db: Session, auction: Auction) -> AuctionResponse:
    data = AuctionResponse.model_validate(auction)
    data.locations = _get_auction_locations(db, auction.id)
    return data


def _validate_organization(db: Session, organization_id: int) -> None:
    org = (
        db.query(Organization)
        .filter(Organization.id == organization_id, Organization.deleted_at.is_(None))
        .first()
    )
    if not org:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Organisation {organization_id} introuvable",
        )


@router.get("", response_model=list[AuctionResponse])
def list_auctions(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    organization_id: int | None = Query(default=None),
    auction_type: str | None = Query(default=None),
    object_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(
        require_permission(
            "PERM_VIEW_MODULE_AUCTIONS",
            "PERM_VIEW_ANY_AUCTIONS",
        )
    ),
    db: Session = Depends(get_db),
):
    query = db.query(Auction).filter(Auction.deleted_at.is_(None))
    if organization_id is not None:
        query = query.filter(Auction.organization_id == organization_id)
    if auction_type:
        query = query.filter(Auction.auction_type == auction_type)
    if object_type:
        query = query.filter(Auction.object_type == object_type)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            Auction.name.ilike(pattern)
            | Auction.slug.ilike(pattern)
            | Auction.city.ilike(pattern)
        )
    auctions = query.offset(skip).limit(limit).all()
    return [_to_auction_response(db, a) for a in auctions]


@router.get("/{auction_id}", response_model=AuctionResponse)
def get_auction(
    auction_id: int,
    _: User = Depends(
        require_permission(
            "PERM_VIEW_AUCTIONS",
        )
    ),
    db: Session = Depends(get_db),
):
    auction = (
        db.query(Auction)
        .filter(Auction.id == auction_id, Auction.deleted_at.is_(None))
        .first()
    )
    if not auction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Encan (auction) introuvable",
        )
    return _to_auction_response(db, auction)


@router.post("", response_model=AuctionResponse, status_code=status.HTTP_201_CREATED)
def create_auction(
    payload: AuctionCreate,
    _: User = Depends(require_permission("PERM_CREATE_AUCTIONS")),
    db: Session = Depends(get_db),
):
    _validate_organization(db, payload.organization_id)

    if payload.slug:
        existing_slug = (
            db.query(Auction).filter(Auction.slug == payload.slug).first()
        )
        if existing_slug:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce slug est déjà utilisé",
            )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    auction_data = payload.model_dump(exclude={"location_ids"})
    auction = Auction(
        **auction_data,
        created_at=now,
        updated_at=now,
    )
    db.add(auction)
    db.flush()

    if payload.location_ids:
        _sync_auction_locations(db, auction.id, payload.location_ids)

    db.commit()
    db.refresh(auction)
    return _to_auction_response(db, auction)


@router.put("/{auction_id}", response_model=AuctionResponse)
@router.patch("/{auction_id}", response_model=AuctionResponse)
def update_auction(
    auction_id: int,
    payload: AuctionUpdate,
    _: User = Depends(require_permission("PERM_EDIT_AUCTIONS")),
    db: Session = Depends(get_db),
):
    auction = (
        db.query(Auction)
        .filter(Auction.id == auction_id, Auction.deleted_at.is_(None))
        .first()
    )
    if not auction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Encan (auction) introuvable",
        )

    updates = payload.model_dump(exclude_unset=True, exclude={"location_ids"})

    if "organization_id" in updates and updates["organization_id"] is not None:
        _validate_organization(db, updates["organization_id"])

    if "slug" in updates and updates["slug"] and updates["slug"] != auction.slug:
        conflict = (
            db.query(Auction)
            .filter(Auction.slug == updates["slug"], Auction.id != auction_id)
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce slug est déjà utilisé",
            )

    effective_pre_opening = updates.get("pre_opening_at", auction.pre_opening_at)
    effective_start = updates.get("start_at", auction.start_at)
    effective_end = updates.get("end_at", auction.end_at)
    try:
        _validate_auction_dates(effective_pre_opening, effective_start, effective_end)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    for field, value in updates.items():
        setattr(auction, field, value)

    if payload.location_ids is not None:
        _sync_auction_locations(db, auction.id, payload.location_ids)

    auction.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(auction)
    return _to_auction_response(db, auction)


@router.delete("/{auction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_auction(
    auction_id: int,
    _: User = Depends(require_permission("PERM_DELETE_AUCTIONS")),
    db: Session = Depends(get_db),
):
    auction = (
        db.query(Auction)
        .filter(Auction.id == auction_id, Auction.deleted_at.is_(None))
        .first()
    )
    if not auction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Encan (auction) introuvable",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    auction.deleted_at = now
    auction.updated_at = now
    db.commit()
    return None