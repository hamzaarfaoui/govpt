from typing import Optional
from pydantic import BaseModel, ConfigDict


class PublicLocationItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    organization_id: Optional[int] = None
    name: str
    slug: Optional[str] = None
    is_municipal: bool = False