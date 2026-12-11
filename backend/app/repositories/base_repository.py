from datetime import datetime, timezone
from typing import Any, Generic, TypeVar

from sqlalchemy.orm import Query, Session

from app.models.base_model import BaseModel

ModelType = TypeVar("ModelType", bound=BaseModel)


class BaseRepository(Generic[ModelType]):
    """Repository générique encapsulant les interactions SQLAlchemy."""

    model: type[ModelType]
    soft_delete_enabled: bool = True
    default_order_by: str = "id"
    default_order_desc: bool = False

    def __init__(self, db: Session):
        self.db = db

    def get_base_query(self, include_deleted: bool = False) -> Query:
        query = self.db.query(self.model)
        if (
            not include_deleted
            and self.soft_delete_enabled
            and hasattr(self.model, "deleted_at")
        ):
            query = query.filter(self.model.deleted_at.is_(None))
        return query

    def apply_filters(
        self, query: Query, filters: dict[str, Any] | None = None
    ) -> Query:
        if not filters:
            return query

        for field_name, value in filters.items():
            if value is None or not hasattr(self.model, field_name):
                continue
            col = getattr(self.model, field_name)
            if isinstance(value, (list, tuple, set)):
                if len(value) > 0:
                    query = query.filter(col.in_(list(value)))
            else:
                query = query.filter(col == value)
        return query

    def apply_ordering(
        self,
        query: Query,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> Query:
        order_col_name = sort_by or self.default_order_by
        desc = self.default_order_desc if sort_desc is None else sort_desc
        if order_col_name and hasattr(self.model, order_col_name):
            col = getattr(self.model, order_col_name)
            query = query.order_by(col.desc() if desc else col.asc())
        return query

    def get_by_id(self, item_id: Any, include_deleted: bool = False) -> ModelType | None:
        return (
            self.get_base_query(include_deleted=include_deleted)
            .filter(self.model.id == item_id)
            .first()
        )

    def paginate(
        self,
        page: int = 1,
        per_page: int = 20,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
        custom_query: Query | None = None,
    ) -> tuple[list[ModelType], int]:
        page = max(1, page)
        per_page = min(max(1, per_page), 100)

        query = custom_query if custom_query is not None else self.get_base_query()
        query = self.apply_filters(query, filters)
        total = query.count()

        query = self.apply_ordering(query, sort_by=sort_by, sort_desc=sort_desc)
        items = query.offset((page - 1) * per_page).limit(per_page).all()
        return items, total

    def create(self, payload: dict[str, Any], commit: bool = True) -> ModelType:
        obj = self.model(**payload)
        self.db.add(obj)
        self.db.flush()
        if commit:
            self.db.commit()
            self.db.refresh(obj)
        return obj

    def update(
        self, db_obj: ModelType, payload: dict[str, Any], commit: bool = True
    ) -> ModelType:
        for field_name, value in payload.items():
            if hasattr(db_obj, field_name):
                setattr(db_obj, field_name, value)
        if hasattr(db_obj, "updated_at"):
            db_obj.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
        self.db.flush()
        if commit:
            self.db.commit()
            self.db.refresh(db_obj)
        return db_obj

    def delete(
        self, db_obj: ModelType, soft: bool = True, commit: bool = True
    ) -> None:
        if soft and self.soft_delete_enabled and hasattr(db_obj, "deleted_at"):
            db_obj.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None)
            self.db.flush()
        else:
            self.db.delete(db_obj)
            self.db.flush()

        if commit:
            self.db.commit()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()