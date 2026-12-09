from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.models.organization import Organization
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationUpdate,
    OrganizationResponse,
)

router = APIRouter(prefix="/organizations", tags=["Organizations"])


def _validate_foreign_keys(
    db: Session,
    reseller_id: int | None = None,
    owner_id: int | None = None,
) -> None:
    if reseller_id is not None:
        reseller = db.execute(
            text("SELECT id FROM resellers WHERE id = :rid AND deleted_at IS NULL"),
            {"rid": reseller_id},
        ).first()
        if not reseller:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Reseller {reseller_id} introuvable",
            )

    if owner_id is not None:
        owner = (
            db.query(User)
            .filter(User.id == owner_id, User.deleted_at.is_(None))
            .first()
        )
        if not owner:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Owner (user) {owner_id} introuvable",
            )


@router.get("", response_model=list[OrganizationResponse])
def list_organizations(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    reseller_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(
        require_permission(
            "organizations.index", "organizations.view", "list-organizations"
        )
    ),
    db: Session = Depends(get_db),
):
    query = db.query(Organization).filter(Organization.deleted_at.is_(None))
    if reseller_id is not None:
        query = query.filter(Organization.reseller_id == reseller_id)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            Organization.name.ilike(pattern)
            | Organization.slug.ilike(pattern)
            | Organization.email.ilike(pattern)
        )
    return query.offset(skip).limit(limit).all()


@router.get("/{organization_id}", response_model=OrganizationResponse)
def get_organization(
    organization_id: int,
    _: User = Depends(
        require_permission(
            "organizations.show", "organizations.view", "view-organization"
        )
    ),
    db: Session = Depends(get_db),
):
    org = (
        db.query(Organization)
        .filter(Organization.id == organization_id, Organization.deleted_at.is_(None))
        .first()
    )
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organisation introuvable",
        )
    return org


@router.post(
    "", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED
)
def create_organization(
    payload: OrganizationCreate,
    _: User = Depends(
        require_permission(
            "organizations.create", "organizations.store", "create-organization"
        )
    ),
    db: Session = Depends(get_db),
):
    _validate_foreign_keys(db, reseller_id=payload.reseller_id, owner_id=payload.owner_id)

    if payload.slug:
        existing_slug = (
            db.query(Organization).filter(Organization.slug == payload.slug).first()
        )
        if existing_slug:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce slug est déjà utilisé",
            )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    org = Organization(
        **payload.model_dump(),
        created_at=now,
        updated_at=now,
    )
    db.add(org)
    db.commit()
    db.refresh(org)
    return org


@router.put("/{organization_id}", response_model=OrganizationResponse)
@router.patch("/{organization_id}", response_model=OrganizationResponse)
def update_organization(
    organization_id: int,
    payload: OrganizationUpdate,
    _: User = Depends(
        require_permission(
            "organizations.update", "organizations.edit", "edit-organization"
        )
    ),
    db: Session = Depends(get_db),
):
    org = (
        db.query(Organization)
        .filter(Organization.id == organization_id, Organization.deleted_at.is_(None))
        .first()
    )
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organisation introuvable",
        )

    updates = payload.model_dump(exclude_unset=True)
    _validate_foreign_keys(
        db,
        reseller_id=updates.get("reseller_id"),
        owner_id=updates.get("owner_id"),
    )

    if "slug" in updates and updates["slug"] and updates["slug"] != org.slug:
        conflict = (
            db.query(Organization)
            .filter(Organization.slug == updates["slug"], Organization.id != organization_id)
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce slug est déjà utilisé",
            )

    for field, value in updates.items():
        setattr(org, field, value)

    org.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(org)
    return org


@router.delete("/{organization_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_organization(
    organization_id: int,
    _: User = Depends(
        require_permission(
            "organizations.delete", "organizations.destroy", "delete-organization"
        )
    ),
    db: Session = Depends(get_db),
):
    org = (
        db.query(Organization)
        .filter(Organization.id == organization_id, Organization.deleted_at.is_(None))
        .first()
    )
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organisation introuvable",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    org.deleted_at = now
    org.updated_at = now
    db.commit()
    return None