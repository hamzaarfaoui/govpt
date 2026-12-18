from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class PermissionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    key: str
    scope: str
    guard_name: str


class RoleBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=191)
    guard_name: str = Field(default="web", max_length=191)
    excerpt: str | None = Field(default=None, max_length=191)
    organization_id: int | None = None
    reseller_id: int | None = None
    system: bool = False


class RoleCreate(RoleBase):
    permission_ids: list[int] = []


class RoleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=191)
    guard_name: str | None = Field(default=None, max_length=191)
    excerpt: str | None = Field(default=None, max_length=191)
    organization_id: int | None = None
    reseller_id: int | None = None
    system: bool | None = None
    permission_ids: list[int] | None = None


class RolePermissionsSync(BaseModel):
    permission_ids: list[int]


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    guard_name: str
    excerpt: str | None = None
    organization_id: int | None = None
    reseller_id: int | None = None
    system: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None
    permissions: list[PermissionSummary] = []