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
from app.models.property import Property
from app.schemas.property import (
    PropertyCreate,
    PropertyUpdate,
    PropertyResponse,
    LocationSummary,
)

router = APIRouter(prefix="/properties", tags=["Properties"])

PROPERTY_MODEL_TYPE = "App\\Models\\Property"


def _sync_property_locations(db: Session, property_id: int, location_ids: list[int]) -> None:
    db.execute(
        text(
            "DELETE FROM model_allowed_locations "
            "WHERE model_type = :mtype AND model_id = :mid"
        ),
        {"mtype": PROPERTY_MODEL_TYPE, "mid": property_id},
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
                {"mtype": PROPERTY_MODEL_TYPE, "mid": property_id, "lid": lid},
            )


def _get_property_locations(db: Session, property_id: int) -> list[LocationSummary]:
    rows = db.execute(
        text(
            "SELECT location_id FROM model_allowed_locations "
            "WHERE model_type = :mtype AND model_id = :mid"
        ),
        {"mtype": PROPERTY_MODEL_TYPE, "mid": property_id},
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


def _to_property_response(db: Session, prop: Property) -> PropertyResponse:
    data = PropertyResponse.model_validate(prop)
    data.locations = _get_property_locations(db, prop.id)
    return data


def _validate_references(
    db: Session,
    organization_id: int,
    auction_id: int | None = None,
) -> None:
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

    if auction_id is not None:
        auction = (
            db.query(Auction)
            .filter(Auction.id == auction_id, Auction.deleted_at.is_(None))
            .first()
        )
        if not auction:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Auction {auction_id} introuvable",
            )


@router.get("", response_model=list[PropertyResponse])
def list_properties(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    auction_id: int | None = Query(default=None),
    organization_id: int | None = Query(default=None),
    location_id: int | None = Query(default=None),
    property_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    is_published: bool | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(
        require_permission(
            "PERM_VIEW_MODULE_PROPERTIES",
            "PERM_VIEW_ANY_PROPERTIES",
            "PERM_VIEW_PROPERTIES",
        )
    ),
    db: Session = Depends(get_db),
):
    query = db.query(Property).filter(Property.deleted_at.is_(None))

    if auction_id is not None:
        query = query.filter(Property.auction_id == auction_id)
    if organization_id is not None:
        query = query.filter(Property.organization_id == organization_id)
    if location_id is not None:
        allowed_rows = db.execute(
            text(
                "SELECT model_id FROM model_allowed_locations "
                "WHERE model_type = :mtype AND location_id = :lid"
            ),
            {"mtype": PROPERTY_MODEL_TYPE, "lid": location_id},
        ).fetchall()
        allowed_ids = [r[0] for r in allowed_rows]
        if not allowed_ids:
            return []
        query = query.filter(Property.id.in_(allowed_ids))
    if property_type:
        query = query.filter(Property.property_type == property_type)
    if status_filter:
        query = query.filter(Property.status == status_filter)
    if is_published is not None:
        query = query.filter(Property.is_published == is_published)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            Property.name.ilike(pattern)
            | Property.slug.ilike(pattern)
            | Property.reference.ilike(pattern)
            | Property.city.ilike(pattern)
        )

    items = query.offset(skip).limit(limit).all()
    return [_to_property_response(db, item) for item in items]


@router.get("/{property_id}", response_model=PropertyResponse)
def get_property(
    property_id: int,
    _: User = Depends(
        require_permission(
            "PERM_VIEW_MODULE_PROPERTIES",
            "PERM_VIEW_ANY_PROPERTIES",
            "PERM_VIEW_PROPERTIES",
        )
    ),
    db: Session = Depends(get_db),
):
    prop = (
        db.query(Property)
        .filter(Property.id == property_id, Property.deleted_at.is_(None))
        .first()
    )
    if not prop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Propriété (property) introuvable",
        )
    return _to_property_response(db, prop)


@router.post("", response_model=PropertyResponse, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreate,
    _: User = Depends(require_permission("PERM_CREATE_PROPERTIES")),
    db: Session = Depends(get_db),
):
    _validate_references(db, payload.organization_id, payload.auction_id)

    if payload.slug:
        existing_slug = (
            db.query(Property).filter(Property.slug == payload.slug).first()
        )
        if existing_slug:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce slug est déjà utilisé",
            )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    prop_data = payload.model_dump(exclude={"location_ids"})
    prop = Property(
        **prop_data,
        created_at=now,
        updated_at=now,
    )
    db.add(prop)
    db.flush()

    if payload.location_ids:
        _sync_property_locations(db, prop.id, payload.location_ids)

    db.commit()
    db.refresh(prop)
    return _to_property_response(db, prop)


@router.put("/{property_id}", response_model=PropertyResponse)
@router.patch("/{property_id}", response_model=PropertyResponse)
def update_property(
    property_id: int,
    payload: PropertyUpdate,
    _: User = Depends(require_permission("PERM_EDIT_PROPERTIES")),
    db: Session = Depends(get_db),
):
    prop = (
        db.query(Property)
        .filter(Property.id == property_id, Property.deleted_at.is_(None))
        .first()
    )
    if not prop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Propriété (property) introuvable",
        )

    updates = payload.model_dump(exclude_unset=True, exclude={"location_ids"})

    target_org_id = updates.get("organization_id", prop.organization_id)
    target_auction_id = updates.get("auction_id", prop.auction_id)
    _validate_references(db, target_org_id, target_auction_id)

    if "slug" in updates and updates["slug"] and updates["slug"] != prop.slug:
        conflict = (
            db.query(Property)
            .filter(Property.slug == updates["slug"], Property.id != property_id)
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce slug est déjà utilisé",
            )

    effective_start = updates.get("start_at", prop.start_at)
    effective_end = updates.get("end_at", prop.end_at)
    if effective_start is not None and effective_end is not None and not (effective_start < effective_end):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start_at doit être strictement inférieur à end_at",
        )

    for field, value in updates.items():
        setattr(prop, field, value)

    if payload.location_ids is not None:
        _sync_property_locations(db, prop.id, payload.location_ids)

    prop.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(prop)
    return _to_property_response(db, prop)


@router.delete("/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_property(
    property_id: int,
    _: User = Depends(require_permission("PERM_DELETE_PROPERTIES")),
    db: Session = Depends(get_db),
):
    prop = (
        db.query(Property)
        .filter(Property.id == property_id, Property.deleted_at.is_(None))
        .first()
    )
    if not prop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Propriété (property) introuvable",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    prop.deleted_at = now
    prop.updated_at = now
    db.commit()
    return None