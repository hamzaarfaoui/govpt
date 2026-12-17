from typing import Any, Optional

from app.controllers.base_controller import BaseController
from app.models.crm_activity import CrmActivity
from app.models.user import User
from app.repositories.crm_activity_repository import CrmActivityRepository
from app.schemas.crm_activity import CrmActivityCreate, CrmActivityUpdate


class CrmActivityController(BaseController[CrmActivity, CrmActivityRepository]):
    repository_class = CrmActivityRepository

    def list_activities(
        self,
        *,
        current_user: User,
        organization_id: Optional[int] = None,
        property_id: Optional[int] = None,
        contact_id: Optional[int] = None,
        activity_type: Optional[str] = None,
        pipeline_stage: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        per_page: int = 20,
    ) -> dict[str, Any]:
        filters: dict[str, Any] = {
            "organization_id": organization_id,
            "property_id": property_id,
            "contact_id": contact_id,
            "activity_type": activity_type,
            "pipeline_stage": pipeline_stage,
        }
        items, total = self.repository.list_with_search(
            page=page,
            per_page=per_page,
            filters=filters,
            search=search,
        )
        result = self._format_paginated(items, total, page, per_page)
        result["stage_counts"] = self.repository.count_by_stage(
            organization_id=organization_id
        )
        return result

    def create_activity(
        self, payload: CrmActivityCreate, current_user: User
    ) -> CrmActivity:
        data = payload.model_dump()
        data["summary"] = data["summary"].strip()
        data["created_by"] = current_user.id
        return self.create_item(data)

    def update_activity(
        self, activity_id: int, payload: CrmActivityUpdate, current_user: User
    ) -> CrmActivity:
        data = payload.model_dump(exclude_unset=True)
        if "summary" in data and isinstance(data["summary"], str):
            data["summary"] = data["summary"].strip()
        return self.update_item(activity_id, data)

    def delete_activity(
        self, activity_id: int, current_user: User, soft: bool = True
    ) -> dict[str, Any]:
        return self.delete_item(activity_id, soft=soft)