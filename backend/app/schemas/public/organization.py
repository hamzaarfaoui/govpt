from typing import Optional
from pydantic import BaseModel, ConfigDict


class PublicOrganizationListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    active: bool = True


class PublicOrganizationDetail(PublicOrganizationListItem):
    address: Optional[str] = None
    zipcode: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    excerpt: Optional[str] = None


class PublicPaginationMeta(BaseModel):
    page: int
    per_page: int
    total: int
    total_pages: int


class PublicOrganizationListResponse(BaseModel):
    items: list[PublicOrganizationListItem]
    meta: PublicPaginationMeta