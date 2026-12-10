from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.models.organization import Organization
from app.models.location import Location
from app.schemas.location import (
    LocationCreate,
    LocationUpdate,
    LocationResponse,
)

router = APIRouter(prefix="/locations", tags=["Locations"])


def _validate_references_and_uniques(
    db: Session,
    organization_id: int,
    name: str,
    location_code: str | None,
    manager_id: int | None,
    exclude_location_id: int | None = None,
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

    if manager_id is not None:
        manager = (
            db.query(User)
            .filter(
                User.id == manager_id,
                User.deleted_at.is_(None),
                User.is_in_trash.is_(False),
            )
            .first()
        )
        if not manager:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Manager (user) {manager_id} introuvable",
            )

    name_query = db.query(Location).filter(
        Location.organization_id == organization_id,
        Location.name == name,
        Location.deleted_at.is_(None),
    )
    if exclude_location_id is not None:
        name_query = name_query.filter(Location.id != exclude_location_id)
    if name_query.first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ce nom de location existe déjà pour cette organisation",
        )

    if location_code:
        code_query = db.query(Location).filter(
            Location.organization_id == organization_id,
            Location.location_code == location_code,
            Location.deleted_at.is_(None),
        )
        if exclude_location_id is not None:
            code_query = code_query.filter(Location.id != exclude_location_id)
        if code_query.first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce code de location existe déjà pour cette organisation",
            )


@router.get("", response_model=list[LocationResponse])
def list_locations(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    organization_id: int | None = Query(default=None),
    manager_id: int | None = Query(default=None),
    is_municipal: bool | None = Query(default=None),
    unorganized_territory: bool | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(
        require_permission("locations.index", "locations.view", "list-locations")
    ),
    db: Session = Depends(get_db),
):
    query = db.query(Location).filter(Location.deleted_at.is_(None))
    if organization_id is not None:
        query = query.filter(Location.organization_id == organization_id)
    if manager_id is not None:
        query = query.filter(Location.manager_id == manager_id)
    if is_municipal is not None:
        query = query.filter(Location.is_municipal == is_municipal)
    if unorganized_territory is not None:
        query = query.filter(Location.unorganized_territory == unorganized_territory)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            Location.name.ilike(pattern)
            | Location.location_code.ilike(pattern)
            | Location.excerpt.ilike(pattern)
        )
    return query.offset(skip).limit(limit).all()


@router.get("/{location_id}", response_model=LocationResponse)
def get_location(
    location_id: int,
    _: User = Depends(
        require_permission("locations.show", "locations.view", "view-location")
    ),
    db: Session = Depends(get_db),
):
    loc = (
        db.query(Location)
        .filter(Location.id == location_id, Location.deleted_at.is_(None))
        .first()
    )
    if not loc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Location introuvable",
        )
    return loc


@router.post("", response_model=LocationResponse, status_code=status.HTTP_201_CREATED)
def create_location(
    payload: LocationCreate,
    _: User = Depends(
        require_permission("locations.create", "locations.store", "create-location")
    ),
    db: Session = Depends(get_db),
):
    _validate_references_and_uniques(
        db,
        organization_id=payload.organization_id,
        name=payload.name,
        location_code=payload.location_code,
        manager_id=payload.manager_id,
    )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    loc = Location(
        **payload.model_dump(),
        created_at=now,
        updated_at=now,
    )
    db.add(loc)
    db.commit()
    db.refresh(loc)
    return loc


@router.put("/{location_id}", response_model=LocationResponse)
@router.patch("/{location_id}", response_model=LocationResponse)
def update_location(
    location_id: int,
    payload: LocationUpdate,
    _: User = Depends(
        require_permission("locations.update", "locations.edit", "edit-location")
    ),
    db: Session = Depends(get_db),
):
    loc = (
        db.query(Location)
        .filter(Location.id == location_id, Location.deleted_at.is_(None))
        .first()
    )
    if not loc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Location introuvable",
        )

    updates = payload.model_dump(exclude_unset=True)
    target_org_id = updates.get("organization_id", loc.organization_id)
    target_name = updates.get("name", loc.name)
    target_code = updates.get("location_code", loc.location_code)
    target_manager_id = updates.get("manager_id", loc.manager_id)

    _validate_references_and_uniques(
        db,
        organization_id=target_org_id,
        name=target_name,
        location_code=target_code,
        manager_id=target_manager_id,
        exclude_location_id=location_id,
    )

    for field, value in updates.items():
        setattr(loc, field, value)

    loc.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(loc)
    return loc


@router.delete("/{location_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_location(
    location_id: int,
    _: User = Depends(
        require_permission("locations.delete", "locations.destroy", "delete-location")
    ),
    db: Session = Depends(get_db),
):
    loc = (
        db.query(Location)
        .filter(Location.id == location_id, Location.deleted_at.is_(None))
        .first()
    )
    if not loc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Location introuvable",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    loc.deleted_at = now
    loc.updated_at = now
    db.commit()
    return None