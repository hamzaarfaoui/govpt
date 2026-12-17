from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.crm_activity_controller import CrmActivityController
from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.schemas.crm_activity import (
    CrmActivityCreate,
    CrmActivityOut,
    CrmActivityUpdate,
)

router = APIRouter(prefix="/crm/activities", tags=["CRM Activities"])


@router.get("")
def list_crm_activities_route(
    organization_id: Optional[int] = Query(default=None),
    property_id: Optional[int] = Query(default=None),
    contact_id: Optional[int] = Query(default=None),
    activity_type: Optional[str] = Query(default=None),
    pipeline_stage: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_CRM")),
):
    result = CrmActivityController(db).list_activities(
        current_user=current_user,
        organization_id=organization_id,
        property_id=property_id,
        contact_id=contact_id,
        activity_type=activity_type,
        pipeline_stage=pipeline_stage,
        search=search,
        page=page,
        per_page=per_page,
    )
    return {
        "items": [CrmActivityOut.model_validate(item) for item in result["items"]],
        "stage_counts": result["stage_counts"],
        "meta": result["meta"],
    }


@router.post("", response_model=CrmActivityOut, status_code=status.HTTP_201_CREATED)
def create_crm_activity_route(
    payload: CrmActivityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_CREATE_CRM")),
):
    return CrmActivityController(db).create_activity(payload, current_user=current_user)


@router.patch("/{activity_id}", response_model=CrmActivityOut)
def update_crm_activity_route(
    activity_id: int,
    payload: CrmActivityUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_EDIT_CRM")),
):
    return CrmActivityController(db).update_activity(
        activity_id, payload, current_user=current_user
    )


@router.delete("/{activity_id}")
def delete_crm_activity_route(
    activity_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_DELETE_CRM")),
):
    return CrmActivityController(db).delete_activity(
        activity_id, current_user=current_user, soft=soft
    )