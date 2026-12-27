from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict
from app.schemas.public.organization import PublicOrganizationListItem

AuctionScheduleStatus = Literal["UPCOMING", "OPEN", "CLOSED"]


class PublicAuctionListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: int
    name: str
    slug: Optional[str] = None
    excerpt: Optional[str] = None
    auction_type: str
    object_type: str
    start_at: datetime
    end_at: datetime
    pre_opening_at: Optional[datetime] = None
    activated_timer: bool = False
    deposit_required_to_bet_online: bool = False
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    schedule_status: AuctionScheduleStatus = "UPCOMING"
    is_bidding_open: bool = False
    organization: Optional[PublicOrganizationListItem] = None


class PublicAuctionDetail(PublicAuctionListItem):
    extension_time: Optional[int] = None
    delay: Optional[int] = None
    delay_between_properties: Optional[int] = None
    address: Optional[str] = None
    zipcode: Optional[str] = None
    place: Optional[str] = None
    advance_payment: Optional[str] = None


class PublicAuctionPaginationMeta(BaseModel):
    page: int
    per_page: int
    total: int
    total_pages: int


class PublicAuctionListResponse(BaseModel):
    items: list[PublicAuctionListItem]
    meta: PublicAuctionPaginationMeta