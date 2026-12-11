from datetime import datetime, timezone
from typing import Any

from sqlalchemy import DateTime, Integer
from sqlalchemy.orm import DeclarativeBase, Mapped, declared_attr, mapped_column


def utc_now_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


class BaseModel(Base):
    """Classe de base pour les modèles SQLAlchemy avec id, timestamps et soft delete."""

    __abstract__ = True

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now_naive, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now_naive, onupdate=utc_now_naive, nullable=False
    )
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True, default=None, index=True
    )

    @declared_attr.directive
    def __tablename__(cls) -> str:
        name = cls.__name__
        chars: list[str] = []
        for idx, ch in enumerate(name):
            if ch.isupper() and idx > 0:
                chars.append("_")
            chars.append(ch.lower())
        return "".join(chars) + "s"

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None

    def to_dict(self, exclude: set[str] | None = None) -> dict[str, Any]:
        hidden = exclude or set()
        return {
            col.name: getattr(self, col.name)
            for col in self.__table__.columns
            if col.name not in hidden
        }