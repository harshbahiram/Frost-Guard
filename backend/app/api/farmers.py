"""HTTP API v2 validates JWTs before invoking Lambda. Never accept a client-supplied ID."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from app.repositories import farmers
from app.schemas.farmer import FarmerProfile, FarmerRegistration

router = APIRouter(prefix="/farmers", tags=["Farmers"])


def authenticated_owner(request: Request) -> str:
    event = request.scope.get("aws.event") or {}
    context = event.get("requestContext") or {}
    authorizer = context.get("authorizer") or {}
    claims = (authorizer.get("jwt") or {}).get("claims") or {}
    owner = claims.get("sub")
    if claims.get("token_use") != "access" or not isinstance(owner, str) or not owner.strip():
        raise HTTPException(status_code=401, detail="Sign in with your Cognito access token.")
    return owner


Owner = Annotated[str, Depends(authenticated_owner)]


@router.post("/me", status_code=201)
def register_farmer(form: FarmerRegistration, owner: Owner, response: Response) -> FarmerProfile:
    response.headers["Cache-Control"] = "no-store"
    try:
        return farmers.register(owner, form)
    except farmers.AlreadyRegistered as exc:
        raise HTTPException(409, "A farmer profile already exists.") from exc
    except farmers.StoreUnavailable as exc:
        raise HTTPException(503, "Profile storage is unavailable.") from exc


@router.get("/me")
def read_farmer(owner: Owner, response: Response) -> FarmerProfile:
    response.headers["Cache-Control"] = "no-store"
    try:
        profile = farmers.get_profile(owner)
    except farmers.StoreUnavailable as exc:
        raise HTTPException(503, "Profile storage is unavailable.") from exc
    if not profile:
        raise HTTPException(404, "No farmer profile yet.")
    return profile


@router.put("/me")
def edit_farmer(form: FarmerRegistration, owner: Owner, response: Response) -> FarmerProfile:
    response.headers["Cache-Control"] = "no-store"
    try:
        profile = farmers.update_profile(owner, form)
    except farmers.StoreUnavailable as exc:
        raise HTTPException(503, "Profile storage unavailable.") from exc
    if profile is None:
        raise HTTPException(404, "No farmer profile yet.")
    return profile
