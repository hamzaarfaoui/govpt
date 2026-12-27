from typing import Any


def to_jsonapi_resource(
    resource_type: str,
    resource_id: int | str,
    attributes: dict[str, Any],
    relationships: dict[str, Any] | None = None,
) -> dict[str, Any]:
    obj: dict[str, Any] = {
        "id": str(resource_id),
        "type": resource_type,
        "attributes": attributes,
    }
    if relationships:
        obj["relationships"] = relationships
    return obj


def to_jsonapi_list(
    data: list[dict[str, Any]],
    total: int,
    page: int,
    per_page: int,
    included: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    last_page = max(1, (total + per_page - 1) // per_page) if per_page > 0 else 1
    payload: dict[str, Any] = {
        "data": data,
        "meta": {
            "page": {
                "total": total,
                "current_page": page,
                "per_page": per_page,
                "last_page": last_page,
            }
        },
    }
    if included:
        payload["included"] = included
    return payload