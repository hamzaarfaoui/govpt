from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Boolean,
    DateTime,
    Date,
    ForeignKey,
)
from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    active = Column(Boolean, nullable=False, default=False)
    firstname = Column(String(191), nullable=True)
    lastname = Column(String(191), nullable=True)
    email = Column(String(191), unique=True, nullable=False)
    phone = Column(String(191), nullable=True)
    locale = Column(String(191), nullable=False, default="fr")
    email_verified_at = Column(DateTime, nullable=True)
    password = Column(String(191), nullable=False)
    is_staff = Column(Boolean, nullable=False, default=False)
    profile_image = Column(String(191), nullable=True)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    deleted_at = Column(DateTime, nullable=True)
    is_in_trash = Column(Boolean, nullable=False, default=False)
    reseller_id = Column(BigInteger, ForeignKey("resellers.id"), nullable=True)
    organization_id = Column(BigInteger, ForeignKey("organizations.id"), nullable=True)
    restrict_to_locations = Column(Boolean, nullable=False, default=False)
    job_title = Column(String(191), nullable=True)
    company_name = Column(String(191), nullable=True)
    address = Column(String(191), nullable=True)
    city = Column(String(191), nullable=True)
    state = Column(String(191), nullable=True)
    country = Column(String(191), nullable=True)
    zipcode = Column(String(191), nullable=True)
    date_of_birth = Column(Date, nullable=True)