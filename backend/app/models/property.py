from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    JSON,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Property(BaseModel):
    """Modèle `properties` aligné sur le dump MySQL et héritant de `BaseModel`."""

    __tablename__ = "properties"

    auction_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("auctions.id"), nullable=True, index=True
    )
    location_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("locations.id"), nullable=True, index=True
    )
    customer_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("customers.id"), nullable=True, index=True
    )
    winner_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=True, index=True
    )
    organization_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=False, index=True
    )

    name: Mapped[str] = mapped_column(String(191), nullable=False, index=True)
    slug: Mapped[str | None] = mapped_column(String(191), unique=True, nullable=True)
    reference: Mapped[str | None] = mapped_column(String(191), nullable=True, index=True)
    property_type: Mapped[str | None] = mapped_column(String(191), nullable=True)
    status: Mapped[str] = mapped_column(String(191), nullable=False, default="DRAFT")

    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    start_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    end_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    pre_opening_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    initial_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    starting_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    current_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    reserve_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    sold_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    deposit_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    buy_now_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    tax_rate: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)

    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_sold: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sold_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    country: Mapped[str | None] = mapped_column(String(255), nullable=True)
    state: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(255), nullable=True)
    zipcode: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    lat: Mapped[Decimal | None] = mapped_column(Numeric(10, 6), nullable=True)
    long: Mapped[Decimal | None] = mapped_column(Numeric(10, 6), nullable=True)

    specifications: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    photos: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(JSON, nullable=True)