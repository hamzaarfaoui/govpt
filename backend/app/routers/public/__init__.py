from fastapi import APIRouter
from app.routers.public import auctions, locations, organizations, properties

public_router = APIRouter(prefix="/public", tags=["Public"])
public_router.include_router(properties.router)
public_router.include_router(organizations.router)
public_router.include_router(auctions.router)
public_router.include_router(locations.router)