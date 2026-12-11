from sqlalchemy import BigInteger, Boolean, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Location(BaseModel):
    """Modèle `locations` aligné sur le dump MySQL et héritant de `BaseModel`."""

    __tablename__ = "locations"
    __table_args__ = (
        UniqueConstraint(
            "organization_id", "name", name="locations_organization_id_name_unique"
        ),
        UniqueConstraint(
            "organization_id",
            "location_code",
            name="locations_organization_id_location_code_unique",
        ),
    )

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)
    organization_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=False, index=True
    )
    manager_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=True, index=True
    )
    is_municipal: Mapped[bool | None] = mapped_column(
        Boolean, nullable=True, default=False
    )
    location_code: Mapped[str | None] = mapped_column(String(191), nullable=True)
    unorganized_territory: Mapped[bool | None] = mapped_column(
        Boolean, nullable=True, default=False
    )