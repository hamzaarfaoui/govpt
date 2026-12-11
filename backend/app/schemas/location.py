from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LocationBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    excerpt: str | None = None
    organization_id: int
    manager_id: int | None = None
    is_municipal: bool = False
    location_code: str | None = Field(default=None, max_length=191)
    unorganized_territory: bool = False


class LocationCreate(LocationBase):
    pass


class LocationUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    excerpt: str | None = None
    organization_id: int | None = None
    manager_id: int | None = None
    is_municipal: bool | None = None
    location_code: str | None = Field(default=None, max_length=191)
    unorganized_territory: bool | None = None


class LocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    excerpt: str | None = None
    organization_id: int
    manager_id: int | None = None
    is_municipal: bool | None = False
    location_code: str | None = None
    unorganized_territory: bool | None = False
    created_at: datetime | None = None
    updated_at: datetime | None = None