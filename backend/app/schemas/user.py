from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class RoleSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    guard_name: str
    system: bool = False


class UserBase(BaseModel):
    firstname: str | None = None
    lastname: str | None = None
    email: EmailStr
    phone: str | None = None
    locale: str = "fr"
    active: bool = False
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
    legal_form: str | None = None
    phone_extension: str | None = None
    phone_type: str | None = None
    billing_entity_type: str = "INDIVIDUAL"
    billing_company_name: str | None = None
    billing_firstname: str | None = None
    billing_lastname: str | None = None
    billing_country: str | None = None
    billing_state: str | None = None
    billing_city: str | None = None
    billing_zipcode: str | None = None
    billing_address: str | None = None
    billing_email: str | None = None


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
    address: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    zipcode: str | None = None
    date_of_birth: date | None = None
    legal_form: str | None = None
    role_ids: list[int] | None = None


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
    company_name: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    zipcode: str | None = None
    date_of_birth: date | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    roles: list[RoleSummary] = []
    permissions: list[str] = []