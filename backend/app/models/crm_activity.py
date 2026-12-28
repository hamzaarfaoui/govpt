from datetime import datetime
from typing import Optional

from sqlalchemy import BigInteger, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base_model import BaseModel


class CrmActivity(BaseModel):
    __tablename__ = "crm_activities"

    organization_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    property_id: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("properties.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    contact_id: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("contacts.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_by: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    activity_type: Mapped[str] = mapped_column(String(32), nullable=False, default="NOTE")
    pipeline_stage: Mapped[str] = mapped_column(
        String(32), nullable=False, default="NEW", index=True
    )
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    next_action_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, nullable=True, index=True
    )

    organization = relationship("Organization", lazy="select")
    property = relationship("Property", lazy="select")
    contact = relationship("Contact", lazy="select")
    creator = relationship("User", foreign_keys=[created_by], lazy="select")