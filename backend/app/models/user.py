from datetime import date, datetime
from typing import Any

from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class User(BaseModel):
    __tablename__ = "users"

    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    firstname: Mapped[str | None] = mapped_column(String(191), nullable=True)
    lastname: Mapped[str | None] = mapped_column(String(191), nullable=True)
    email: Mapped[str] = mapped_column(String(191), unique=True, nullable=False, index=True)
    phone: Mapped[str | None] = mapped_column(String(191), nullable=True)
    locale: Mapped[str] = mapped_column(String(191), nullable=False, default="fr")
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    password: Mapped[str] = mapped_column(String(191), nullable=False)
    is_staff: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    profile_image: Mapped[str | None] = mapped_column(String(191), nullable=True)

    billing_entity_type: Mapped[str] = mapped_column(
        String(255), nullable=False, default="INDIVIDUAL"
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

    is_in_trash: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    reseller_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("resellers.id"), nullable=True, default=3, server_default="3"
    )
    organization_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=True
    )
    restrict_to_locations: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )

    phone_extension: Mapped[str | None] = mapped_column(String(255), nullable=True)
    other_phones: Mapped[list[Any] | dict[str, Any] | None] = mapped_column(
        JSON, nullable=True
    )
    phone_type: Mapped[str | None] = mapped_column(String(255), nullable=True)

    tsp_number: Mapped[str | None] = mapped_column(String(191), nullable=True)
    tvq_number: Mapped[str | None] = mapped_column(String(191), nullable=True)
    company_name: Mapped[str | None] = mapped_column(String(191), nullable=True)
    address: Mapped[str | None] = mapped_column(String(191), nullable=True)
    city: Mapped[str | None] = mapped_column(String(191), nullable=True)
    country: Mapped[str | None] = mapped_column(String(191), nullable=True)
    type_id: Mapped[str | None] = mapped_column(String(191), nullable=True)
    zipcode: Mapped[str | None] = mapped_column(String(191), nullable=True)
    job_title: Mapped[str | None] = mapped_column(String(191), nullable=True)
    state: Mapped[str | None] = mapped_column(String(191), nullable=True)
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    legal_form: Mapped[str | None] = mapped_column(String(191), nullable=True)