from datetime import datetime
from decimal import Decimal
from typing import Any
from pydantic import BaseModel, ConfigDict, model_validator


def _validate_auction_dates(
    pre_opening_at: datetime | None,
    start_at: datetime | None,
    end_at: datetime | None,
) -> None:
    if start_at is not None and end_at is not None and not (start_at < end_at):
        raise ValueError("start_at doit être strictement inférieur à end_at")
    if pre_opening_at is not None and start_at is not None and not (pre_opening_at < start_at):
        raise ValueError("pre_opening_at doit être strictement inférieur à start_at")


class LocationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    location_code: str | None = None


class AuctionBase(BaseModel):
    organization_id: int
    name: str
    slug: str | None = None
    excerpt: str | None = None
    auction_type: str
    object_type: str
    pre_opening_at: datetime | None = None
    start_at: datetime
    end_at: datetime
    activated_timer: bool = False
    extension_time: int | None = 0
    delay: int = 0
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
    deposit_required_to_bet_online: bool = False
    is_starting_amount_automatic: bool = True
    delay_between_properties: int | None = None
    location_ids: list[int] = []

    @model_validator(mode="after")
    def check_dates(self):
        _validate_auction_dates(self.pre_opening_at, self.start_at, self.end_at)
        return self


class AuctionCreate(AuctionBase):
    pass


class AuctionUpdate(BaseModel):
    organization_id: int | None = None
    name: str | None = None
    slug: str | None = None
    excerpt: str | None = None
    auction_type: str | None = None
    object_type: str | None = None
    pre_opening_at: datetime | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    activated_timer: bool | None = None
    extension_time: int | None = None
    delay: int | None = None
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
    deposit_required_to_bet_online: bool | None = None
    is_starting_amount_automatic: bool | None = None
    delay_between_properties: int | None = None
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
    pre_opening_at: datetime | None = None
    start_at: datetime
    end_at: datetime
    activated_timer: bool
    extension_time: int | None = None
    delay: int
    authorized_payments: Any = None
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
    created_at: datetime | None = None
    updated_at: datetime | None = None
    locations: list[LocationSummary] = []