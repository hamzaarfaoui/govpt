from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class AuctionBase(BaseModel):
    organization_id: int
    name: str = Field(..., min_length=1, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    excerpt: str | None = None
    auction_type: str = Field(..., min_length=1, max_length=191)
    object_type: str = Field(..., min_length=1, max_length=191)

    start_at: datetime
    end_at: datetime
    activated_timer: bool = False
    pre_opening_at: datetime | None = None
    extension_time: int | None = 0
    delay: int = 0

    authorized_payments: list[Any] | dict[str, Any] | None = None

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    lat: Decimal | None = None
    long: Decimal | None = None

    listings_registrations_open_at: datetime | None = None
    listings_registrations_close_at: datetime | None = None
    advance_payment: str | None = Field(default=None, max_length=191)
    place: str | None = Field(default=None, max_length=191)
    deposit_required_to_bet_online: bool = False
    is_starting_amount_automatic: bool = True
    delay_between_properties: int | None = None


class AuctionCreate(AuctionBase):
    manager_ids: list[int] = []
    location_ids: list[int] = []


class AuctionUpdate(BaseModel):
    organization_id: int | None = None
    name: str | None = Field(default=None, min_length=1, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    excerpt: str | None = None
    auction_type: str | None = Field(default=None, min_length=1, max_length=191)
    object_type: str | None = Field(default=None, min_length=1, max_length=191)

    start_at: datetime | None = None
    end_at: datetime | None = None
    activated_timer: bool | None = None
    pre_opening_at: datetime | None = None
    extension_time: int | None = None
    delay: int | None = None

    authorized_payments: list[Any] | dict[str, Any] | None = None

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    lat: Decimal | None = None
    long: Decimal | None = None

    listings_registrations_open_at: datetime | None = None
    listings_registrations_close_at: datetime | None = None
    advance_payment: str | None = Field(default=None, max_length=191)
    place: str | None = Field(default=None, max_length=191)
    deposit_required_to_bet_online: bool | None = None
    is_starting_amount_automatic: bool | None = None
    delay_between_properties: int | None = None
    manager_ids: list[int] | None = None
    location_ids: list[int] | None = None


class AuctionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    name: str
    slug: str | None = None
    excerpt: str | None = None
    auction_type: str
    object_type: str

    start_at: datetime
    end_at: datetime
    activated_timer: bool
    pre_opening_at: datetime | None = None
    extension_time: int | None = 0
    delay: int

    authorized_payments: list[Any] | dict[str, Any] | None = None

    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None
    lat: Decimal | None = None
    long: Decimal | None = None

    listings_registrations_open_at: datetime | None = None
    listings_registrations_close_at: datetime | None = None
    advance_payment: str | None = None
    place: str | None = None
    deposit_required_to_bet_online: bool
    is_starting_amount_automatic: bool
    delay_between_properties: int | None = None

    location_ids: list[int] = []

    created_at: datetime | None = None
    updated_at: datetime | None = None