from sqlalchemy import text
from sqlalchemy.orm import Session


def get_allowed_location_ids(db: Session, model_type: str, model_id: int) -> list[int]:
    """Retourne les identifiants de localisations autorisées pour un modèle polymorphe."""
    rows = db.execute(
        text(
            """
            SELECT location_id
            FROM model_allowed_locations
            WHERE model_type = :model_type AND model_id = :model_id
            ORDER BY location_id ASC
            """
        ),
        {"model_type": model_type, "model_id": model_id},
    ).fetchall()
    return [int(row.location_id) for row in rows]


def sync_allowed_locations(
    db: Session,
    model_type: str,
    model_id: int,
    location_ids: list[int],
) -> list[int]:
    """Synchronise les localisations autorisées d'un modèle dans `model_allowed_locations`."""
    unique_ids = sorted({int(loc_id) for loc_id in location_ids})

    db.execute(
        text(
            """
            DELETE FROM model_allowed_locations
            WHERE model_type = :model_type AND model_id = :model_id
            """
        ),
        {"model_type": model_type, "model_id": model_id},
    )

    for loc_id in unique_ids:
        db.execute(
            text(
                """
                INSERT INTO model_allowed_locations (model_type, model_id, location_id)
                VALUES (:model_type, :model_id, :location_id)
                """
            ),
            {"model_type": model_type, "model_id": model_id, "location_id": loc_id},
        )

    return unique_ids