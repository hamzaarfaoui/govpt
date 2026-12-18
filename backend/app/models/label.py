from typing import Any

from sqlalchemy import JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Label(BaseModel):
    """Modèle `labels` (formes juridiques, lois constitutives, etc.)."""

    __tablename__ = "labels"

    slug: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    name_translate: Mapped[dict[str, Any] | list[Any] | None] = mapped_column(
        JSON, nullable=True
    )