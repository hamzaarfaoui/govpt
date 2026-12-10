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


class Property(Base):
    __tablename__ = "properties"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    auction_id = Column(BigInteger, ForeignKey("auctions.id"), nullable=True)
    organization_id = Column(BigInteger, ForeignKey("organizations.id"), nullable=False)
    name = Column(String(191), nullable=False)
    slug = Column(String(191), unique=True, nullable=True)
    reference = Column(String(191), nullable=True)
    excerpt = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    property_type = Column(String(191), nullable=True)
    status = Column(String(191), nullable=True)
    starting_price = Column(Numeric(15, 2), nullable=True)
    reserve_price = Column(Numeric(15, 2), nullable=True)
    current_price = Column(Numeric(15, 2), nullable=True)
    bid_increment = Column(Numeric(15, 2), nullable=True)
    start_at = Column(DateTime, nullable=True)
    end_at = Column(DateTime, nullable=True)
    country = Column(String(255), nullable=True)
    state = Column(String(255), nullable=True)
    city = Column(String(255), nullable=True)
    zipcode = Column(String(255), nullable=True)
    address = Column(String(255), nullable=True)
    lat = Column(Numeric(10, 6), nullable=True)
    long = Column(Numeric(10, 6), nullable=True)
    metadata_json = Column("metadata", JSON, nullable=True)
    is_published = Column(Boolean, nullable=False, default=False)
    order_index = Column(Integer, nullable=True, default=0)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    deleted_at = Column(DateTime, nullable=True)