from datetime import date
from typing import Any

from sqlalchemy import BigInteger, Boolean, Date, ForeignKey, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Contact(BaseModel):
    """Modèle `contacts` (propriétaires) aligné sur le dump MySQL."""

    __tablename__ = "contacts"

    company_name: Mapped[str | None] = mapped_column(String(191), nullable=True)
    title: Mapped[str | None] = mapped_column(String(191), nullable=True)
    firstname: Mapped[str | None] = mapped_column(String(255), nullable=True)
    lastname: Mapped[str | None] = mapped_column(String(255), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    phone: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)

    country: Mapped[str | None] = mapped_column(String(255), nullable=True)
    state: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(255), nullable=True)
    zipcode: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)

    birthday: Mapped[date | None] = mapped_column(Date, nullable=True)
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)

    contactable_type: Mapped[str | None] = mapped_column(String(191), nullable=True)
    contactable_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    phone_extension: Mapped[str | None] = mapped_column(String(255), nullable=True)
    other_phones: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    phone_type: Mapped[str | None] = mapped_column(String(255), nullable=True)

    label_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("labels.id", ondelete="SET NULL"), nullable=True, index=True
    )
    constitutive_law_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("labels.id", ondelete="SET NULL"), nullable=True, index=True
    )

    taxes: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    uncollected_taxes: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    organization_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=False, index=True
    )