from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

ActivityType = Literal["CALL", "EMAIL", "FOLLOW_UP", "NOTE"]
PipelineStage = Literal["NEW", "IN_REVIEW", "VALIDATED", "MIGRATED"]


class CrmActivityUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Optional[int] = None
    firstname: Optional[str] = None
    lastname: Optional[str] = None
    email: Optional[str] = None


class CrmActivityCreate(BaseModel):
    organization_id: int
    property_id: Optional[int] = None
    contact_id: Optional[int] = None
    activity_type: ActivityType = "NOTE"
    pipeline_stage: PipelineStage = "NEW"
    summary: str = Field(..., min_length=1, max_length=5000)
    next_action_at: Optional[datetime] = None


class CrmActivityUpdate(BaseModel):
    activity_type: Optional[ActivityType] = None
    pipeline_stage: Optional[PipelineStage] = None
    summary: Optional[str] = Field(default=None, min_length=1, max_length=5000)
    next_action_at: Optional[datetime] = None


class CrmActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    organization_name: Optional[str] = None
    property_id: Optional[int] = None
    property_label: Optional[str] = None
    contact_id: Optional[int] = None
    contact_label: Optional[str] = None
    created_by: Optional[int] = None
    created_by_name: Optional[str] = None
    creator_name: Optional[str] = None
    created_by_user: Optional[CrmActivityUserOut] = None
    activity_type: str
    pipeline_stage: str
    summary: str
    next_action_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    deleted_at: Optional[datetime] = None