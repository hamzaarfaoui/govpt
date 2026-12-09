from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    PrimaryKeyConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class RoleHasPermission(Base):
    __tablename__ = "role_has_permissions"
    __table_args__ = (PrimaryKeyConstraint("permission_id", "role_id"),)

    permission_id = Column(
        BigInteger, ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False
    )
    role_id = Column(
        BigInteger, ForeignKey("roles.id", ondelete="CASCADE"), nullable=False
    )


class ModelHasRole(Base):
    __tablename__ = "model_has_roles"
    __table_args__ = (PrimaryKeyConstraint("role_id", "model_id", "model_type"),)

    role_id = Column(
        BigInteger, ForeignKey("roles.id", ondelete="CASCADE"), nullable=False
    )
    model_type = Column(String(191), nullable=False)
    model_id = Column(BigInteger, nullable=False)


class Permission(Base):
    __tablename__ = "permissions"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    name = Column(String(191), nullable=False)
    key = Column(String(191), nullable=False)
    scope = Column(String(191), nullable=False)
    guard_name = Column(String(191), nullable=False)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)

    roles = relationship(
        "Role",
        secondary="role_has_permissions",
        back_populates="permissions",
    )


class Role(Base):
    __tablename__ = "roles"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    name = Column(String(191), nullable=False)
    guard_name = Column(String(191), nullable=False)
    created_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, nullable=True)
    deleted_at = Column(DateTime, nullable=True)
    reseller_id = Column(BigInteger, ForeignKey("resellers.id"), nullable=True)
    organization_id = Column(BigInteger, ForeignKey("organizations.id"), nullable=True)
    excerpt = Column(String(191), nullable=True)
    permissions_list = Column(Text, nullable=True)
    system = Column(Boolean, nullable=False, default=False)

    permissions = relationship(
        "Permission",
        secondary="role_has_permissions",
        back_populates="roles",
    )