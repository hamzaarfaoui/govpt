from datetime import datetime
from pydantic import BaseModel, ConfigDict


class PermissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    key: str
    scope: str
    guard_name: str


class RoleCreate(BaseModel):
    name: str
    guard_name: str = "api"
    organization_id: int | None = None
    reseller_id: int | None = None
    excerpt: str | None = None
    system: bool = False
    permission_ids: list[int] = []


class RoleUpdate(BaseModel):
    name: str | None = None
    guard_name: str | None = None
    organization_id: int | None = None
    reseller_id: int | None = None
    excerpt: str | None = None
    system: bool | None = None
    permission_ids: list[int] | None = None


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    guard_name: str
    organization_id: int | None = None
    reseller_id: int | None = None
    excerpt: str | None = None
    system: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None
    permissions: list[PermissionResponse] = []