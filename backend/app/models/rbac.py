from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    PrimaryKeyConstraint,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base_model import BaseModel, utc_now_naive


class RoleHasPermission(Base):
    __tablename__ = "role_has_permissions"
    __table_args__ = (PrimaryKeyConstraint("permission_id", "role_id"),)

    permission_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True
    )
    role_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )


class ModelHasRole(Base):
    __tablename__ = "model_has_roles"
    __table_args__ = (PrimaryKeyConstraint("role_id", "model_id", "model_type"),)

    role_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True
    )
    model_type: Mapped[str] = mapped_column(String(191), primary_key=True)
    model_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)


class Permission(Base):
    __tablename__ = "permissions"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(191), nullable=False)
    key: Mapped[str] = mapped_column(String(191), nullable=False)
    scope: Mapped[str] = mapped_column(String(191), nullable=False)
    guard_name: Mapped[str] = mapped_column(String(191), nullable=False)
    created_at: Mapped[datetime | None] = mapped_column(
        DateTime, default=utc_now_naive, nullable=True
    )
    updated_at: Mapped[datetime | None] = mapped_column(
        DateTime, default=utc_now_naive, onupdate=utc_now_naive, nullable=True
    )

    roles: Mapped[list["Role"]] = relationship(
        "Role",
        secondary="role_has_permissions",
        back_populates="permissions",
        lazy="selectin",
    )


class Role(BaseModel):
    __tablename__ = "roles"

    name: Mapped[str] = mapped_column(String(191), nullable=False)
    guard_name: Mapped[str] = mapped_column(String(191), nullable=False)
    reseller_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("resellers.id"), nullable=True, default=3, server_default="3"
    )
    organization_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=True
    )
    excerpt: Mapped[str | None] = mapped_column(String(191), nullable=True)
    organization_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("organizations.id"), nullable=False, index=True
    )
    permissions_list: Mapped[str | None] = mapped_column(Text, nullable=True)
    system: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    permissions: Mapped[list[Permission]] = relationship(
        "Permission",
        secondary="role_has_permissions",
        back_populates="roles",
        lazy="selectin",
    )