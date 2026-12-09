from datetime import datetime, date
from pydantic import BaseModel, EmailStr, ConfigDict


class UserBase(BaseModel):
    firstname: str | None = None
    lastname: str | None = None
    email: EmailStr
    phone: str | None = None
    locale: str = "fr"
    active: bool = True
    is_staff: bool = False
    organization_id: int | None = None
    reseller_id: int | None = None
    restrict_to_locations: bool = False
    job_title: str | None = None
    company_name: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    zipcode: str | None = None
    date_of_birth: date | None = None


class UserCreate(UserBase):
    password: str
    role_ids: list[int] = []


class UserUpdate(BaseModel):
    firstname: str | None = None
    lastname: str | None = None
    email: EmailStr | None = None
    phone: str | None = None
    locale: str | None = None
    active: bool | None = None
    is_staff: bool | None = None
    password: str | None = None
    organization_id: int | None = None
    reseller_id: int | None = None
    restrict_to_locations: bool | None = None
    job_title: str | None = None
    company_name: str | None = None
    role_ids: list[int] | None = None


class RoleSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    guard_name: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    active: bool
    firstname: str | None = None
    lastname: str | None = None
    email: str
    phone: str | None = None
    locale: str
    is_staff: bool
    organization_id: int | None = None
    reseller_id: int | None = None
    restrict_to_locations: bool
    job_title: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    roles: list[RoleSummary] = []