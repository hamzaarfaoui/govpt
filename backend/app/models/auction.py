from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Text,
    Boolean,
    Integer,
    DateTime,
    JSON,
    Numeric,
    ForeignKey,
)
from app.core.database import Base


class Auction(Base):
    __tablename__ = "auctions"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    organization_id = Column(BigInteger, ForeignKey("organizations.id"), nullable=False)
    name = Column(String(191), nullable=False)
    slug = Column(String(191), unique=True, nullable=True)
    excerpt = Column(Text, nullable=True)
    auction_type = Column(String(191), nullable=False)
    object_type = Column(String(191), nullable=False)
    start_at = Column(DateTime, nullable=False)
    end_at = Column(DateTime, nullable=False)
    activated_timer = Column(Boolean, nullable=False, default=False)
    pre_opening_at = Column(DateTime, nullable=True)
    extension_time = Column(Integer, nullable=True, default=0)
    delay = Column(Integer, nullable=False, default=0)
    authorized_payments = Column(JSON, nullable=True)
    country = Column(String(255), nullable=True)
    state = Column(String(255), nullable=True)
    city = Column(String(255), nullable=True)
    zipcode = Column(String(255), nullable=True)
    address = Column(String(255), nullable=True)
    lat = Column(Numeric(10, 6), nullable=True)
    long = Column(Numeric(10, 6), nullable=True)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    deleted_at = Column(DateTime, nullable=True)
    listings_registrations_open_at = Column(DateTime, nullable=True)
    listings_registrations_close_at = Column(DateTime, nullable=True)
    advance_payment = Column(String(191), nullable=True)
    place = Column(String(191), nullable=True)
    deposit_required_to_bet_online = Column(Boolean, nullable=False, default=False)
    is_starting_amount_automatic = Column(Boolean, nullable=False, default=True)
    delay_between_properties = Column(Integer, nullable=True)