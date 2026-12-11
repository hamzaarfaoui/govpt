from typing import Any, Generic, TypeVar

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.base_model import BaseModel
from app.repositories.base_repository import BaseRepository

ModelType = TypeVar("ModelType", bound=BaseModel)
RepoType = TypeVar("RepoType", bound=BaseRepository[Any])


class BaseController(Generic[ModelType, RepoType]):
    """Contrôleur générique léger orchestrant la logique métier via un Repository."""

    repository_class: type[RepoType]

    def __init__(self, db: Session, repository: RepoType | None = None):
        self.db = db
        self.repository: RepoType = repository or self.repository_class(db)

    @staticmethod
    def _format_paginated(
        items: list[ModelType], total: int, page: int, per_page: int
    ) -> dict[str, Any]:
        page = max(1, page)
        per_page = min(max(1, per_page), 100)
        total_pages = (total + per_page - 1) // per_page if total > 0 else 0
        return {
            "items": items,
            "meta": {
                "page": page,
                "per_page": per_page,
                "total": total,
                "total_pages": total_pages,
            },
        }

    def get_or_404(self, item_id: Any, detail: str | None = None) -> ModelType:
        obj = self.repository.get_by_id(item_id)
        if not obj:
            model_name = getattr(self.repository.model, "__name__", "Ressource")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=detail or f"{model_name} #{item_id} introuvable",
            )
        return obj

    def list_items(
        self,
        page: int = 1,
        per_page: int = 20,
        filters: dict[str, Any] | None = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> dict[str, Any]:
        items, total = self.repository.paginate(
            page=page,
            per_page=per_page,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
        )
        return self._format_paginated(items, total, page, per_page)

    def create_item(self, payload: dict[str, Any], commit: bool = True) -> ModelType:
        return self.repository.create(payload, commit=commit)

    def update_item(
        self, item_id: Any, payload: dict[str, Any], commit: bool = True
    ) -> ModelType:
        obj = self.get_or_404(item_id)
        return self.repository.update(obj, payload, commit=commit)

    def delete_item(
        self, item_id: Any, soft: bool = True, commit: bool = True
    ) -> dict[str, Any]:
        obj = self.get_or_404(item_id)
        self.repository.delete(obj, soft=soft, commit=commit)
        return {"deleted": True, "id": item_id}