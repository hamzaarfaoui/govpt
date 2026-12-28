from typing import Any, Optional

from sqlalchemy import or_

from app.controllers.base_controller import BaseController
from app.models.auction import Auction
from app.models.contact import Contact
from app.models.crm_activity import CrmActivity
from app.models.property import Property
from app.models.user import User
from app.repositories.crm_activity_repository import CrmActivityRepository
from app.schemas.crm_activity import CrmActivityCreate, CrmActivityUpdate


class CrmActivityController(BaseController[CrmActivity, CrmActivityRepository]):
    repository_class = CrmActivityRepository

    @staticmethod
    def _serialize_activity(activity: CrmActivity) -> dict[str, Any]:
        creator = getattr(activity, "creator", None)
        prop = getattr(activity, "property", None)
        contact = getattr(activity, "contact", None)
        org = getattr(activity, "organization", None)

        creator_first = getattr(creator, "first_name", None) if creator else None
        creator_last = getattr(creator, "last_name", None) if creator else None
        creator_full = " ".join(p for p in (creator_first, creator_last) if p).strip() or None

        prop_label = None
        if prop is not None:
            num = (
                f"#{prop.property_number}"
                if getattr(prop, "property_number", None)
                else f"Propriété #{prop.id}"
            )
            addr = getattr(prop, "adress", None)
            prop_label = f"{num} · {addr}" if addr else num

        contact_label = None
        if contact is not None:
            c_name = " ".join(
                p
                for p in (getattr(contact, "first_name", None), getattr(contact, "last_name", None))
                if p
            ).strip()
            base = (
                c_name
                or getattr(contact, "company_name", None)
                or getattr(contact, "email", None)
            )
            email = getattr(contact, "email", None)
            contact_label = f"{base} · {email}" if (base and email and c_name) else base

        return {
            "id": activity.id,
            "organization_id": activity.organization_id,
            "organization_name": getattr(org, "name", None) if org else None,
            "property_id": activity.property_id,
            "property_label": prop_label,
            "contact_id": activity.contact_id,
            "contact_label": contact_label,
            "created_by": activity.created_by,
            "created_by_name": creator_full,
            "creator_name": creator_full,
            "created_by_user": (
                {
                    "id": creator.id,
                    "firstname": creator_first,
                    "lastname": creator_last,
                    "email": getattr(creator, "email", None),
                }
                if creator is not None
                else None
            ),
            "activity_type": activity.activity_type,
            "pipeline_stage": activity.pipeline_stage,
            "summary": activity.summary,
            "next_action_at": activity.next_action_at.isoformat() if activity.next_action_at else None,
            "created_at": activity.created_at.isoformat() if activity.created_at else None,
            "updated_at": activity.updated_at.isoformat() if activity.updated_at else None,
            "deleted_at": activity.deleted_at.isoformat() if activity.deleted_at else None,
        }

    def get_form_options(
        self,
        *,
        organization_id: int,
        auction_id: Optional[int] = None,
        contact_search: Optional[str] = None,
        property_search: Optional[str] = None,
        limit: int = 20,
    ) -> dict[str, Any]:
        db = self.repository.db
        safe_limit = max(1, min(limit, 100))

        auctions_rows = (
            db.query(Auction)
            .filter(Auction.organization_id == organization_id)
            .order_by(Auction.id.desc())
            .limit(100)
            .all()
        )
        auctions = [{"id": a.id, "name": a.name} for a in auctions_rows]
        auction_ids = [a.id for a in auctions_rows]

        contact_query = db.query(Contact).filter(Contact.organization_id == organization_id)
        if contact_search and contact_search.strip():
            pattern = f"%{contact_search.strip()}%"
            contact_query = contact_query.filter(
                or_(
                    Contact.company_name.ilike(pattern),
                    Contact.first_name.ilike(pattern),
                    Contact.last_name.ilike(pattern),
                    Contact.email.ilike(pattern),
                    Contact.adress.ilike(pattern),
                    Contact.city.ilike(pattern),
                )
            )
        contacts_rows = contact_query.order_by(Contact.id.desc()).limit(safe_limit).all()
        contacts = [
            {
                "id": c.id,
                "company_name": c.company_name,
                "first_name": c.first_name,
                "last_name": c.last_name,
                "email": c.email,
                "adress": c.adress,
                "city": c.city,
                "state": c.state,
                "zipcode": c.zipcode,
                "country": c.country,
            }
            for c in contacts_rows
        ]

        properties: list[dict[str, Any]] = []
        target_auction_ids = [auction_id] if auction_id is not None else auction_ids
        if target_auction_ids:
            prop_query = db.query(Property).filter(Property.auction_id.in_(target_auction_ids))
            if property_search and property_search.strip():
                pattern = f"%{property_search.strip()}%"
                prop_query = prop_query.filter(
                    or_(
                        Property.property_number.ilike(pattern),
                        Property.adress.ilike(pattern),
                        Property.city.ilike(pattern),
                        Property.zipcode.ilike(pattern),
                    )
                )
            props_rows = prop_query.order_by(Property.id.desc()).limit(safe_limit).all()
            properties = [
                {
                    "id": p.id,
                    "property_number": p.property_number,
                    "adress": p.adress,
                    "city": p.city,
                    "state": p.state,
                    "zipcode": p.zipcode,
                    "country": p.country,
                }
                for p in props_rows
            ]

        return {
            "auctions": auctions,
            "contacts": contacts,
            "properties": properties,
        }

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
        result["items"] = [self._serialize_activity(item) for item in items]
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