from typing import Any

from sqlalchemy import BigInteger, Boolean, ForeignKey, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Organization(BaseModel):
    """Modèle `organizations` aligné sur le dump MySQL et héritant de `BaseModel`."""

    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(191), nullable=False, index=True)
    slug: Mapped[str | None] = mapped_column(String(191), unique=True, nullable=True)
    excerpt: Mapped[str | None] = mapped_column(String(191), nullable=True)
    email: Mapped[str] = mapped_column(String(191), nullable=False)
    address: Mapped[str] = mapped_column(String(191), nullable=False)
    phone: Mapped[str] = mapped_column(String(191), nullable=False)
    logo: Mapped[str | None] = mapped_column(String(191), nullable=True)
    logo_png: Mapped[str | None] = mapped_column(String(191), nullable=True)
    signature: Mapped[str | None] = mapped_column(String(191), nullable=True)

    billing_entity_type: Mapped[str] = mapped_column(
        String(255), nullable=False, default="COMPANY"
    )
    billing_company_name: Mapped[str | None] = mapped_column(String(191), nullable=True)
    billing_firstname: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_lastname: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_country: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_state: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_city: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_zipcode: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    billing_email: Mapped[str | None] = mapped_column(String(255), nullable=True)

    owner_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=True, index=True
    )
    reseller_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("resellers.id"), nullable=False, index=True, default=3, server_default="3"
    )

    phone_extension: Mapped[str | None] = mapped_column(String(255), nullable=True)
    other_phones: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    website: Mapped[str | None] = mapped_column(String(191), nullable=True)
    phone_type: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_recto: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    taxes: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(JSON, nullable=True)