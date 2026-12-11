from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PropertyBase(BaseModel):
    organization_id: int
    auction_id: int | None = None
    location_id: int | None = None
    customer_id: int | None = None
    winner_id: int | None = None

    name: str = Field(..., min_length=1, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    reference: str | None = Field(default=None, max_length=191)
    property_type: str | None = Field(default=None, max_length=191)
    status: str = Field(default="DRAFT", max_length=191)

    excerpt: str | None = None
    description: str | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None
    pre_opening_at: datetime | None = None

    initial_price: Decimal | None = None
    starting_amount: Decimal | None = None
    current_amount: Decimal | None = None
    reserve_price: Decimal | None = None
    sold_price: Decimal | None = None
    deposit_amount: Decimal | None = None
    buy_now_price: Decimal | None = None
    tax_rate: Decimal | None = None

    is_featured: bool = False
    is_sold: bool = False
    sold_at: datetime | None = None

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    lat: Decimal | None = None
    long: Decimal | None = None

    specifications: list[Any] | dict[str, Any] | None = None
    photos: list[Any] | dict[str, Any] | None = None


class PropertyCreate(PropertyBase):
    pass


class PropertyUpdate(BaseModel):
    organization_id: int | None = None
    auction_id: int | None = None
    location_id: int | None = None
    customer_id: int | None = None
    winner_id: int | None = None

    name: str | None = Field(default=None, min_length=1, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    reference: str | None = Field(default=None, max_length=191)
    property_type: str | None = Field(default=None, max_length=191)
    status: str | None = Field(default=None, max_length=191)

    excerpt: str | None = None
    description: str | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None
    pre_opening_at: datetime | None = None

    initial_price: Decimal | None = None
    starting_amount: Decimal | None = None
    current_amount: Decimal | None = None
    reserve_price: Decimal | None = None
    sold_price: Decimal | None = None
    deposit_amount: Decimal | None = None
    buy_now_price: Decimal | None = None
    tax_rate: Decimal | None = None

    is_featured: bool | None = None
    is_sold: bool | None = None
    sold_at: datetime | None = None

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    lat: Decimal | None = None
    long: Decimal | None = None

    specifications: list[Any] | dict[str, Any] | None = None
    photos: list[Any] | dict[str, Any] | None = None


class PropertyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    auction_id: int | None = None
    location_id: int | None = None
    customer_id: int | None = None
    winner_id: int | None = None

    name: str
    slug: str | None = None
    reference: str | None = None
    property_type: str | None = None
    status: str

    excerpt: str | None = None
    description: str | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None
    pre_opening_at: datetime | None = None

    initial_price: Decimal | None = None
    starting_amount: Decimal | None = None
    current_amount: Decimal | None = None
    reserve_price: Decimal | None = None
    sold_price: Decimal | None = None
    deposit_amount: Decimal | None = None
    buy_now_price: Decimal | None = None
    tax_rate: Decimal | None = None

    is_featured: bool
    is_sold: bool
    sold_at: datetime | None = None

    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None
    lat: Decimal | None = None
    long: Decimal | None = None

    specifications: list[Any] | dict[str, Any] | None = None
    photos: list[Any] | dict[str, Any] | None = None

    created_at: datetime | None = None
    updated_at: datetime | None = None