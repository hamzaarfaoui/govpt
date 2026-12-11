from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.controllers.contacts_controller import ContactsController
from app.core.database import get_db
from app.core.rbac import require_permission
from app.models.user import User
from app.schemas.contact import ContactCreate, ContactResponse, ContactUpdate

router = APIRouter(prefix="/contacts", tags=["Contacts (Owners)"])


@router.get("")
def list_contacts_route(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str | None = None,
    organization_id: int | None = None,
    label_id: int | None = None,
    constitutive_law_id: int | None = None,
    uncollected_taxes: bool | None = None,
    city: str | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_MODULE_CONTACTS")),
):
    result = ContactsController(db).list_contacts(
        current_user=current_user,
        page=page,
        per_page=per_page,
        search=search,
        organization_id=organization_id,
        label_id=label_id,
        constitutive_law_id=constitutive_law_id,
        uncollected_taxes=uncollected_taxes,
        city=city,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    return {
        "items": [ContactResponse.model_validate(item) for item in result["items"]],
        "meta": result["meta"],
    }


@router.get("/{contact_id}", response_model=ContactResponse)
def get_contact_route(
    contact_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_VIEW_CONTACTS")),
):
    return ContactsController(db).get_contact_for_user(contact_id, current_user)


@router.post("", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
def create_contact_route(
    payload: ContactCreate,
    allow_duplicate: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_CREATE_CONTACTS")),
):
    return ContactsController(db).create_contact(
        payload.model_dump(), current_user, allow_duplicate=allow_duplicate
    )


@router.patch("/{contact_id}", response_model=ContactResponse)
def update_contact_route(
    contact_id: int,
    payload: ContactUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_EDIT_CONTACTS")),
):
    return ContactsController(db).update_contact(
        contact_id, payload.model_dump(exclude_unset=True), current_user
    )


@router.delete("/{contact_id}")
def delete_contact_route(
    contact_id: int,
    soft: bool = True,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("PERM_DELETE_CONTACTS")),
):
    return ContactsController(db).delete_contact(
        contact_id=contact_id, current_user=current_user, soft=soft
    )