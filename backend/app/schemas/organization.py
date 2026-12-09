from datetime import datetime
from typing import Any
from pydantic import BaseModel, EmailStr, ConfigDict


class OrganizationBase(BaseModel):
    name: str
    slug: str | None = None
    excerpt: str | None = None
    email: EmailStr
    address: str
    phone: str
    logo: str | None = None
    signature: str | None = None
    billing_entity_type: str = "COMPANY"
    billing_company_name: str | None = None
    billing_firstname: str | None = None
    billing_lastname: str | None = None
    billing_country: str | None = None
    billing_state: str | None = None
    billing_city: str | None = None
    billing_zipcode: str | None = None
    billing_address: str | None = None
    billing_email: EmailStr | None = None
    owner_id: int | None = None
    reseller_id: int
    phone_extension: str | None = None
    other_phones: list[Any] | dict[str, Any] | None = None
    website: str | None = None
    phone_type: str | None = None
    is_recto: bool = False
    taxes: list[Any] | dict[str, Any] | None = None
    logo_png: str | None = None


class OrganizationCreate(OrganizationBase):
    pass


class OrganizationUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    excerpt: str | None = None
    email: EmailStr | None = None
    address: str | None = None
    phone: str | None = None
    logo: str | None = None
    signature: str | None = None
    billing_entity_type: str | None = None
    billing_company_name: str | None = None
    billing_firstname: str | None = None
    billing_lastname: str | None = None
    billing_country: str | None = None
    billing_state: str | None = None
    billing_city: str | None = None
    billing_zipcode: str | None = None
    billing_address: str | None = None
    billing_email: EmailStr | None = None
    owner_id: int | None = None
    reseller_id: int | None = None
    phone_extension: str | None = None
    other_phones: list[Any] | dict[str, Any] | None = None
    website: str | None = None
    phone_type: str | None = None
    is_recto: bool | None = None
    taxes: list[Any] | dict[str, Any] | None = None
    logo_png: str | None = None


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str | None = None
    excerpt: str | None = None
    email: str
    address: str
    phone: str
    logo: str | None = None
    signature: str | None = None
    billing_entity_type: str
    billing_company_name: str | None = None
    billing_firstname: str | None = None
    billing_lastname: str | None = None
    billing_country: str | None = None
    billing_state: str | None = None
    billing_city: str | None = None
    billing_zipcode: str | None = None
    billing_address: str | None = None
    billing_email: str | None = None
    owner_id: int | None = None
    reseller_id: int
    phone_extension: str | None = None
    other_phones: Any = None
    website: str | None = None
    phone_type: str | None = None
    is_recto: bool
    taxes: Any = None
    logo_png: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None