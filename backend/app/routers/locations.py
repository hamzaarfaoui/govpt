from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.locations_controller import LocationsController
from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.schemas.location import LocationCreate, LocationResponse, LocationUpdate

router = APIRouter(prefix="/locations", tags=["Locations"])


@router.get("")
def list_locations_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    organization_id: int | None = None,
    manager_id: int | None = None,
    is_municipal: bool | None = None,
    unorganized_territory: bool | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_LOCATIONS")),
):
    result = LocationsController(db).list_locations(
        current_user=current_user,
        page=page,
        per_page=per_page,
        search=search,
        organization_id=organization_id,
        manager_id=manager_id,
        is_municipal=is_municipal,
        unorganized_territory=unorganized_territory,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [LocationResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{location_id}", response_model=LocationResponse)
def get_location_route(
    location_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_LOCATIONS")),
):
    return LocationsController(db).get_location_for_user(location_id, current_user)


@router.post("", response_model=LocationResponse, status_code=status.HTTP_201_CREATED)
def create_location_route(
    payload: LocationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_CREATE_LOCATIONS")),
):
    return LocationsController(db).create_location(payload.model_dump(), current_user)


@router.patch("/{location_id}", response_model=LocationResponse)
def update_location_route(
    location_id: int,
    payload: LocationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_EDIT_LOCATIONS")),
):
    return LocationsController(db).update_location(
        location_id, payload.model_dump(exclude_unset=True), current_user
    )


@router.delete("/{location_id}")
def delete_location_route(
    location_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_DELETE_LOCATIONS")),
):
    return LocationsController(db).delete_location(
        location_id=location_id, current_user=current_user, soft=soft
    )