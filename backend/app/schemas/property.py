from datetime import datetime
from decimal import Decimal
from typing import Any
from pydantic import BaseModel, ConfigDict, model_validator


class LocationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    location_code: str | None = None


class PropertyBase(BaseModel):
    auction_id: int | None = None
    organization_id: int
    name: str
    slug: str | None = None
    reference: str | None = None
    excerpt: str | None = None
    description: str | None = None
    property_type: str | None = None
    status: str | None = None
    starting_price: Decimal | None = None
    reserve_price: Decimal | None = None
    current_price: Decimal | None = None
    bid_increment: Decimal | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None
    lat: Decimal | None = None
    long: Decimal | None = None
    metadata_json: Any = None
    is_published: bool = False
    order_index: int | None = 0
    location_ids: list[int] = []

    @model_validator(mode="after")
    def check_dates(self):
        if self.start_at is not None and self.end_at is not None and not (self.start_at < self.end_at):
            raise ValueError("start_at doit être strictement inférieur à end_at")
        return self


class PropertyCreate(PropertyBase):
    pass


class PropertyUpdate(BaseModel):
    auction_id: int | None = None
    organization_id: int | None = None
    name: str | None = None
    slug: str | None = None
    reference: str | None = None
    excerpt: str | None = None
    description: str | None = None
    property_type: str | None = None
    status: str | None = None
    starting_price: Decimal | None = None
    reserve_price: Decimal | None = None
    current_price: Decimal | None = None
    bid_increment: Decimal | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None
    lat: Decimal | None = None
    long: Decimal | None = None
    metadata_json: Any = None
    is_published: bool | None = None
    order_index: int | None = None
    location_ids: list[int] | None = None


class PropertyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    auction_id: int | None = None
    organization_id: int
    name: str
    slug: str | None = None
    reference: str | None = None
    excerpt: str | None = None
    description: str | None = None
    property_type: str | None = None
    status: str | None = None
    starting_price: Decimal | None = None
    reserve_price: Decimal | None = None
    current_price: Decimal | None = None
    bid_increment: Decimal | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None
    lat: Decimal | None = None
    long: Decimal | None = None
    metadata_json: Any = None
    is_published: bool
    order_index: int | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    locations: list[LocationSummary] = []