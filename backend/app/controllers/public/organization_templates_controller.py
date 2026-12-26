import json
from typing import Any
from fastapi import HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.repositories.organization_repository import OrganizationRepository


def _parse_json_field(value: Any) -> Any:
    if value is None:
        return None
    current = value
    for _ in range(2):
        if isinstance(current, str):
            s = current.strip()
            if not s:
                return None
            try:
                current = json.loads(s)
            except json.JSONDecodeError:
                return {"fr": s, "en": s}
        else:
            break
    return current


class PublicOrganizationTemplatesController:
    def __init__(self, db: Session):
        self.db = db
        self.org_repo = OrganizationRepository(db)

    def list_public_templates(self, organization_id: int) -> list[dict[str, Any]]:
        org = self.org_repo.get_public_by_id(organization_id=organization_id)
        if not org:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Organization not found or not publicly available.",
            )

        rows = (
            self.db.execute(
                text(
                    """
                    SELECT
                        id,
                        organization_id,
                        block_name,
                        title,
                        position,
                        content_translate
                    FROM organization_templates
                    WHERE organization_id = :organization_id
                      AND deleted_at IS NULL
                      AND content_translate IS NOT NULL
                    ORDER BY position ASC, id ASC
                    """
                ),
                {"organization_id": organization_id},
            )
            .mappings()
            .all()
        )

        result: list[dict[str, Any]] = []
        for row in rows:
            content_translate = _parse_json_field(row["content_translate"])
            if content_translate is None:
                continue
            result.append(
                {
                    "id": row["id"],
                    "organization_id": row["organization_id"],
                    "block_name": row["block_name"],
                    "title": row["title"],
                    "position": row["position"],
                    "content_translate": content_translate,
                }
            )

        return result