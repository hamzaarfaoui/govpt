from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Double,
    ForeignKey,
    JSON,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Property(BaseModel):
    """Modèle `properties` aligné exactement sur le schéma MySQL."""

    __tablename__ = "properties"

    organization_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=False, index=True
    )
    created_by: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False, index=True
    )
    updated_by: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False, index=True
    )

    status: Mapped[str | None] = mapped_column(
        String(191), nullable=True, default="PENDING"
    )
    sold_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    sold_amount: Mapped[float | None] = mapped_column(Double, nullable=True)

    registration_number: Mapped[str] = mapped_column(String(191), nullable=False)
    property_type: Mapped[str] = mapped_column(String(191), nullable=False)

    country: Mapped[str | None] = mapped_column(String(255), nullable=True)
    state: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(255), nullable=True)
    zipcode: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)

    batch_numbers: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    taxable: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=False)
    active: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=True)

    mrc_fees: Mapped[float | None] = mapped_column(Double, nullable=True)
    is_mrc_fees_automatic: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    owed_taxes_school_board: Mapped[float | None] = mapped_column(Double, nullable=True)
    owed_taxes_municipality: Mapped[float | None] = mapped_column(Double, nullable=True)

    bid_starting_amount: Mapped[Decimal | None] = mapped_column(
        Numeric(10, 2), nullable=True
    )
    is_starting_amount_automatic: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )

    acquisition_number: Mapped[str | None] = mapped_column(String(191), nullable=True)
    acquisition_method: Mapped[str | None] = mapped_column(String(191), nullable=True)
    property_number: Mapped[str | None] = mapped_column(String(191), nullable=True)
    slug: Mapped[str | None] = mapped_column(String(191), unique=True, nullable=True)

    auction_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("auctions.id"), nullable=True, index=True
    )
    registration_division_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("registration_divisions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    designation: Mapped[str | None] = mapped_column(Text, nullable=True)
    sale_confirmed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    cancel_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    transaction_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    transaction_excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    transactions: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )

    customer: Mapped[str | None] = mapped_column(String(191), nullable=True)
    payment_received_by: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=True, index=True
    )
    reference_css: Mapped[str | None] = mapped_column(String(191), nullable=True)
    origin: Mapped[str | None] = mapped_column(String(191), nullable=True)
    is_sold: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    designation_translate: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    infos_links: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    end_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    highest_bid: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(10, 7), nullable=True)
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(10, 7), nullable=True)
    start_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    taxes_school_board_list: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )