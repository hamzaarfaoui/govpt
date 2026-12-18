from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ContactBase(BaseModel):
    company_name: str | None = Field(default=None, max_length=191)
    title: str | None = Field(default=None, max_length=191)
    firstname: str | None = Field(default=None, max_length=255)
    lastname: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=255)

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)

    birthday: date | None = None
    excerpt: str | None = None

    contactable_type: str | None = Field(default=None, max_length=191)
    contactable_id: int | None = None

    organization_id: int

    phone_extension: str | None = Field(default=None, max_length=255)
    other_phones: list[Any] | dict[str, Any] | None = None
    phone_type: str | None = Field(default=None, max_length=255)

    label_id: int | None = None
    constitutive_law_id: int | None = None

    taxes: list[Any] | dict[str, Any] | None = None
    uncollected_taxes: bool = False


class ContactCreate(ContactBase):
    location_ids: list[int] = []


class ContactUpdate(BaseModel):
    company_name: str | None = Field(default=None, max_length=191)
    title: str | None = Field(default=None, max_length=191)
    firstname: str | None = Field(default=None, max_length=255)
    lastname: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=255)

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)

    birthday: date | None = None
    excerpt: str | None = None

    contactable_type: str | None = Field(default=None, max_length=191)
    contactable_id: int | None = None

    organization_id: int | None = None

    phone_extension: str | None = Field(default=None, max_length=255)
    other_phones: list[Any] | dict[str, Any] | None = None
    phone_type: str | None = Field(default=None, max_length=255)

    label_id: int | None = None
    constitutive_law_id: int | None = None

    taxes: list[Any] | dict[str, Any] | None = None
    uncollected_taxes: bool | None = None

    location_ids: list[int] | None = None


class ContactResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_name: str | None = None
    title: str | None = None
    firstname: str | None = None
    lastname: str | None = None
    email: str | None = None
    phone: str | None = None

    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None

    birthday: date | None = None
    excerpt: str | None = None

    contactable_type: str | None = None
    contactable_id: int | None = None

    organization_id: int

    phone_extension: str | None = None
    other_phones: list[Any] | dict[str, Any] | None = None
    phone_type: str | None = None

    label_id: int | None = None
    constitutive_law_id: int | None = None

    taxes: list[Any] | dict[str, Any] | None = None
    uncollected_taxes: bool

    location_ids: list[int] = []

    created_at: datetime | None = None
    updated_at: datetime | None = None