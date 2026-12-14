from sqlalchemy import BigInteger, Boolean, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseModel


class Reseller(BaseModel):
    __tablename__ = "resellers"

    name: Mapped[str] = mapped_column(String(191), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    reseller_id: Mapped[int | None] = mapped_column(
        BigInteger, nullable=True, default=3, server_default="3"
    )