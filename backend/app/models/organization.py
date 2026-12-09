from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Boolean,
    DateTime,
    JSON,
    ForeignKey,
)
from app.core.database import Base


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    name = Column(String(191), nullable=False)
    slug = Column(String(191), unique=True, nullable=True)
    excerpt = Column(String(191), nullable=True)
    email = Column(String(191), nullable=False)
    address = Column(String(191), nullable=False)
    phone = Column(String(191), nullable=False)
    logo = Column(String(191), nullable=True)
    signature = Column(String(191), nullable=True)
    billing_entity_type = Column(String(255), nullable=False, default="COMPANY")
    billing_company_name = Column(String(191), nullable=True)
    billing_firstname = Column(String(255), nullable=True)
    billing_lastname = Column(String(255), nullable=True)
    billing_country = Column(String(255), nullable=True)
    billing_state = Column(String(255), nullable=True)
    billing_city = Column(String(255), nullable=True)
    billing_zipcode = Column(String(255), nullable=True)
    billing_address = Column(String(255), nullable=True)
    billing_email = Column(String(255), nullable=True)
    owner_id = Column(BigInteger, ForeignKey("users.id"), nullable=True)
    reseller_id = Column(BigInteger, ForeignKey("resellers.id"), nullable=False)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    deleted_at = Column(DateTime, nullable=True)
    phone_extension = Column(String(255), nullable=True)
    other_phones = Column(JSON, nullable=True)
    website = Column(String(191), nullable=True)
    phone_type = Column(String(255), nullable=True)
    is_recto = Column(Boolean, nullable=False, default=False)
    taxes = Column(JSON, nullable=True)
    logo_png = Column(String(191), nullable=True)