from typing import Any, Optional

from sqlalchemy import func
from sqlalchemy.orm import selectinload

from app.models.crm_activity import CrmActivity
from app.repositories.base_repository import BaseRepository


class CrmActivityRepository(BaseRepository[CrmActivity]):
    model = CrmActivity
    soft_delete_enabled = True
    default_order_by = "created_at"
    default_order_desc = True

    def list_with_search(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        filters: dict[str, Any] | None = None,
        search: Optional[str] = None,
        sort_by: str | None = None,
        sort_desc: bool | None = None,
    ) -> tuple[list[CrmActivity], int]:
        query = self.get_base_query().options(
            selectinload(CrmActivity.organization),
            selectinload(CrmActivity.property),
            selectinload(CrmActivity.contact),
            selectinload(CrmActivity.creator),
        )
        if search and search.strip():
            query = query.filter(CrmActivity.summary.ilike(f"%{search.strip()}%"))

        return self.paginate(
            page=page,
            per_page=per_page,
            filters=filters,
            sort_by=sort_by,
            sort_desc=sort_desc,
            custom_query=query,
        )

    def count_by_stage(
        self, organization_id: Optional[int] = None
    ) -> dict[str, int]:
        query = self.get_base_query().with_entities(
            CrmActivity.pipeline_stage, func.count(CrmActivity.id)
        )
        if organization_id is not None:
            query = query.filter(CrmActivity.organization_id == organization_id)

        rows = query.group_by(CrmActivity.pipeline_stage).all()
        counts = {
            "NEW": 0,
            "IN_REVIEW": 0,
            "VALIDATED": 0,
            "MIGRATED": 0,
        }
        for stage, count in rows:
            counts[str(stage)] = int(count)
        return counts