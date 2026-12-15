from datetime import date, datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PropertyBase(BaseModel):
    organization_id: int
    auction_id: int | None = None
    registration_division_id: int | None = None
    payment_received_by: int | None = None

    registration_number: str = Field(..., min_length=1, max_length=191)
    property_type: str = Field(..., min_length=1, max_length=191)
    property_number: str | None = Field(default=None, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    status: str | None = Field(default="STATUS_PENDING", max_length=191)
    origin: str | None = Field(default="CSS & MUNICIPALITY", max_length=191)
    reference_css: str | None = Field(default=None, max_length=191)
    customer: str | None = Field(default=None, max_length=191)

    excerpt: str | None = None
    designation: str | None = None
    designation_translate: dict[str, Any] | list[Any] | None = None
    batch_numbers: list[Any] | dict[str, Any] | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None

    sold_at: datetime | None = None
    sold_amount: float | None = None
    sale_confirmed_at: datetime | None = None
    approved_at: datetime | None = None
    cancel_reason: str | None = None
    transaction_date: date | None = None
    transaction_excerpt: str | None = None
    transactions: list[Any] | dict[str, Any] | None = None

    taxable: bool | None = False
    active: bool | None = True
    is_sold: bool = False

    mrc_fees: float | None = 0.00
    is_mrc_fees_automatic: bool = False
    owed_taxes_school_board: float | None = 1.00
    owed_taxes_municipality: float | None = 1.00
    bid_starting_amount: Decimal | None = None
    is_starting_amount_automatic: bool = False
    highest_bid: Decimal | None = None

    acquisition_number: str | None = Field(default="123", max_length=191)
    acquisition_method: str | None = Field(default="Sale", max_length=191)

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    latitude: Decimal | None = None
    longitude: Decimal | None = None

    infos_links: list[Any] | dict[str, Any] | None = None
    taxes_school_board_list: list[Any] | dict[str, Any] | None = None


class PropertyCreate(PropertyBase):
    location_ids: list[int] = []
    contact_ids: list[int] = []


class PropertyUpdate(BaseModel):
    organization_id: int | None = None
    auction_id: int | None = None
    registration_division_id: int | None = None
    payment_received_by: int | None = None

    registration_number: str | None = Field(default=None, min_length=1, max_length=191)
    property_type: str | None = Field(default=None, min_length=1, max_length=191)
    property_number: str | None = Field(default=None, max_length=191)
    slug: str | None = Field(default=None, max_length=191)
    status: str | None = Field(default=None, max_length=191)
    origin: str | None = Field(default=None, max_length=191)
    reference_css: str | None = Field(default=None, max_length=191)
    customer: str | None = Field(default=None, max_length=191)

    excerpt: str | None = None
    designation: str | None = None
    designation_translate: dict[str, Any] | list[Any] | None = None
    batch_numbers: list[Any] | dict[str, Any] | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None

    sold_at: datetime | None = None
    sold_amount: float | None = None
    sale_confirmed_at: datetime | None = None
    approved_at: datetime | None = None
    cancel_reason: str | None = None
    transaction_date: date | None = None
    transaction_excerpt: str | None = None
    transactions: list[Any] | dict[str, Any] | None = None

    taxable: bool | None = None
    active: bool | None = None
    is_sold: bool | None = None

    mrc_fees: float | None = None
    is_mrc_fees_automatic: bool | None = None
    owed_taxes_school_board: float | None = None
    owed_taxes_municipality: float | None = None
    bid_starting_amount: Decimal | None = None
    is_starting_amount_automatic: bool | None = None
    highest_bid: Decimal | None = None

    acquisition_number: str | None = Field(default=None, max_length=191)
    acquisition_method: str | None = Field(default=None, max_length=191)

    country: str | None = Field(default=None, max_length=255)
    state: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=255)
    zipcode: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    latitude: Decimal | None = None
    longitude: Decimal | None = None

    infos_links: list[Any] | dict[str, Any] | None = None
    taxes_school_board_list: list[Any] | dict[str, Any] | None = None

    location_ids: list[int] | None = None
    contact_ids: list[int] | None = None


class PropertyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    created_by: int
    updated_by: int
    auction_id: int | None = None
    registration_division_id: int | None = None
    payment_received_by: int | None = None

    registration_number: str
    property_type: str
    property_number: str | None = None
    slug: str | None = None
    status: str | None = None
    origin: str | None = None
    reference_css: str | None = None
    customer: str | None = None

    excerpt: str | None = None
    designation: str | None = None
    designation_translate: dict[str, Any] | list[Any] | None = None
    batch_numbers: list[Any] | dict[str, Any] | None = None

    start_at: datetime | None = None
    end_at: datetime | None = None

    sold_at: datetime | None = None
    sold_amount: float | None = None
    sale_confirmed_at: datetime | None = None
    approved_at: datetime | None = None
    cancel_reason: str | None = None
    transaction_date: date | None = None
    transaction_excerpt: str | None = None
    transactions: list[Any] | dict[str, Any] | None = None

    taxable: bool | None = None
    active: bool | None = None
    is_sold: bool = False

    mrc_fees: float | None = None
    is_mrc_fees_automatic: bool = True
    owed_taxes_school_board: float | None = None
    owed_taxes_municipality: float | None = None
    bid_starting_amount: Decimal | None = None
    is_starting_amount_automatic: bool = True
    highest_bid: Decimal | None = None

    acquisition_number: str | None = None
    acquisition_method: str | None = None

    country: str | None = None
    state: str | None = None
    city: str | None = None
    zipcode: str | None = None
    address: str | None = None
    latitude: Decimal | None = None
    longitude: Decimal | None = None

    infos_links: list[Any] | dict[str, Any] | None = None
    taxes_school_board_list: list[Any] | dict[str, Any] | None = None

    location_ids: list[int] = []
    contact_ids: list[int] = []

    created_at: datetime | None = None
    updated_at: datetime | None = None