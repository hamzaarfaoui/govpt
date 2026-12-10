from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
)
from app.core.database import Base


class Location(Base):
    __tablename__ = "locations"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    excerpt = Column(Text, nullable=True)
    organization_id = Column(BigInteger, ForeignKey("organizations.id"), nullable=False)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    deleted_at = Column(DateTime, nullable=True)
    manager_id = Column(BigInteger, ForeignKey("users.id"), nullable=True)
    is_municipal = Column(Boolean, nullable=True, default=False)
    location_code = Column(String(191), nullable=True)
    unorganized_territory = Column(Boolean, nullable=True, default=False)