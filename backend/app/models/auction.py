from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    Numeric,
    String,
    Table,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base_model import BaseModel, utc_now_naive

auction_managers = Table(
    "auction_managers",
    Base.metadata,
    Column(
        "user_id",
        BigInteger,
        ForeignKey("users.id"),
        nullable=False,
    ),
    Column(
        "auction_id",
        BigInteger,
        ForeignKey("auctions.id"),
        nullable=False,
    ),
    Column("created_at", DateTime, default=utc_now_naive, nullable=True),
    Column("updated_at", DateTime, default=utc_now_naive, onupdate=utc_now_naive, nullable=True),
)


class Auction(BaseModel):
    """Modèle `auctions` aligné sur le dump MySQL et héritant de `BaseModel`."""

    __tablename__ = "auctions"
    name: Mapped[str] = mapped_column(String(191), nullable=False, index=True)
    slug: Mapped[str | None] = mapped_column(String(191), unique=True, nullable=True)
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    auction_type: Mapped[str] = mapped_column(String(191), nullable=False)
    object_type: Mapped[str] = mapped_column(String(191), nullable=False)

    start_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    end_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    activated_timer: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    pre_opening_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    extension_time: Mapped[int | None] = mapped_column(Integer, nullable=True, default=0)
    delay: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    authorized_payments: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )

    country: Mapped[str | None] = mapped_column(String(255), nullable=True)
    state: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(255), nullable=True)
    zipcode: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    lat: Mapped[Decimal | None] = mapped_column(Numeric(10, 6), nullable=True)
    long: Mapped[Decimal | None] = mapped_column(Numeric(10, 6), nullable=True)

    listings_registrations_open_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )
    listings_registrations_close_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )
    advance_payment: Mapped[str | None] = mapped_column(String(191), nullable=True)
    place: Mapped[str | None] = mapped_column(String(191), nullable=True)
    deposit_required_to_bet_online: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    is_starting_amount_automatic: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    delay_between_properties: Mapped[int | None] = mapped_column(Integer, nullable=True)
    organization_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=False, index=True
    )