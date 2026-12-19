"""Authenticated private inbox."""

from fastapi import APIRouter, HTTPException, Response

from app.api.farmers import Owner
from app.services.alerts import AWS_ERRORS, inbox

router = APIRouter(tags=["Alerts"])


@router.get("/farmers/me/alerts")
def get_alerts(owner: Owner, response: Response) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return {"alerts": inbox(owner)}
    except (*AWS_ERRORS, KeyError) as exc:
        raise HTTPException(503, "Alert history unavailable.") from exc
