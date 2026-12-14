from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class RegistrationDivision(BaseModel):
    """Modèle `registration_divisions` (circonscriptions foncières)."""

    __tablename__ = "registration_divisions"

    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    code: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    slug: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)