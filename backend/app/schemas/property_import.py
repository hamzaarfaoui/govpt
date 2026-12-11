from typing import Any
from pydantic import BaseModel, Field


class ImportErrorItem(BaseModel):
    name: str
    error: str


class PropertyImportResponse(BaseModel):
    dry_run: bool = False
    contactsAdded: int = 0
    contactsUpdated: int = 0
    propertiesAdded: int = 0
    propertiesUpdated: int = 0
    contactEmtyAddress: int = 0
    contactIncorrectAddress: int = 0
    errors: list[ImportErrorItem] = Field(default_factory=list)
    meta: dict[str, Any] = Field(default_factory=dict)