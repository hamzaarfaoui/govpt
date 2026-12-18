from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class OrganizationBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    excerpt: str | None = Field(default=None, max_length=191)
    email: EmailStr
    address: str = Field(..., min_length=1, max_length=191)
    phone: str = Field(..., min_length=1, max_length=191)
    logo: str | None = Field(default=None, max_length=191)
    logo_png: str | None = Field(default=None, max_length=191)
    signature: str | None = Field(default=None, max_length=191)

    billing_entity_type: str = Field(default="COMPANY", max_length=255)
    billing_company_name: str | None = Field(default=None, max_length=191)
    billing_firstname: str | None = Field(default=None, max_length=255)
    billing_lastname: str | None = Field(default=None, max_length=255)
    billing_country: str | None = Field(default=None, max_length=255)
    billing_state: str | None = Field(default=None, max_length=255)
    billing_city: str | None = Field(default=None, max_length=255)
    billing_zipcode: str | None = Field(default=None, max_length=255)
    billing_address: str | None = Field(default=None, max_length=255)
    billing_email: EmailStr | None = None

    owner_id: int | None = None
    reseller_id: int

    phone_extension: str | None = Field(default=None, max_length=255)
    other_phones: list[Any] | dict[str, Any] | None = None
    website: str | None = Field(default=None, max_length=191)
    phone_type: str | None = Field(default=None, max_length=255)
    is_recto: bool = False
    taxes: list[Any] | dict[str, Any] | None = None


class OrganizationCreate(OrganizationBase):
    pass


class OrganizationUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    excerpt: str | None = Field(default=None, max_length=191)
    email: EmailStr | None = None
    address: str | None = Field(default=None, min_length=1, max_length=191)
    phone: str | None = Field(default=None, min_length=1, max_length=191)
    logo: str | None = Field(default=None, max_length=191)
    logo_png: str | None = Field(default=None, max_length=191)
    signature: str | None = Field(default=None, max_length=191)

    billing_entity_type: str | None = Field(default=None, max_length=255)
    billing_company_name: str | None = Field(default=None, max_length=191)
    billing_firstname: str | None = Field(default=None, max_length=255)
    billing_lastname: str | None = Field(default=None, max_length=255)
    billing_country: str | None = Field(default=None, max_length=255)
    billing_state: str | None = Field(default=None, max_length=255)
    billing_city: str | None = Field(default=None, max_length=255)
    billing_zipcode: str | None = Field(default=None, max_length=255)
    billing_address: str | None = Field(default=None, max_length=255)
    billing_email: EmailStr | None = None

    owner_id: int | None = None
    reseller_id: int | None = None

    phone_extension: str | None = Field(default=None, max_length=255)
    other_phones: list[Any] | dict[str, Any] | None = None
    website: str | None = Field(default=None, max_length=191)
    phone_type: str | None = Field(default=None, max_length=255)
    is_recto: bool | None = None
    taxes: list[Any] | dict[str, Any] | None = None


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
    logo_png: str | None = None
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
    other_phones: list[Any] | dict[str, Any] | None = None
    website: str | None = None
    phone_type: str | None = None
    is_recto: bool
    taxes: list[Any] | dict[str, Any] | None = None

    created_at: datetime | None = None
    updated_at: datetime | None = None