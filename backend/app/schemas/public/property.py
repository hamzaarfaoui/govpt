from datetime import datetime
from decimal import Decimal
from typing import Any, Optional
from pydantic import BaseModel, ConfigDict


class PublicDesignationTranslate(BaseModel):
    fr: Optional[str] = None
    en: Optional[str] = None


class PublicLocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class PublicPropertyListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    auction_id: Optional[int] = None
    property_number: Optional[str] = None
    slug: Optional[str] = None
    property_type: Optional[str] = None
    status: str
    city: Optional[str] = None
    address: Optional[str] = None
    bid_starting_amount: Optional[Decimal] = None
    is_sold: bool = False
    is_featured: bool = False
    designation_translate: Optional[PublicDesignationTranslate] = None
    excerpt: Optional[str] = None


class PublicPropertyDetail(PublicPropertyListItem):
    registration_number: Optional[str] = None
    batch_numbers: Optional[list[dict[str, Any]]] = None
    mrc_fees: Optional[Decimal] = None
    owed_taxes_school_board: Optional[Decimal] = None
    owed_taxes_municipality: Optional[Decimal] = None
    taxable: Optional[bool] = None
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    locations: list[PublicLocationOut] = []


class PublicPaginationMeta(BaseModel):
    page: int
    per_page: int
    total: int
    total_pages: int


class PublicPropertyListResponse(BaseModel):
    items: list[PublicPropertyListItem]
    meta: PublicPaginationMeta