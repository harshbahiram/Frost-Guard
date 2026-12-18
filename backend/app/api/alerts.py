"""Private web inbox and opt-in simulation for a single demo administrator."""

import os
import time

from fastapi import APIRouter, HTTPException, Response

from app.api.farmers import Owner, read_farmer
from app.engines.advisory import simulated_forecast
from app.services.alerts import AWS_ERRORS, inbox, publish

router = APIRouter(tags=["Alerts"])


@router.get("/farmers/me/alerts")
def get_alerts(owner: Owner, response: Response) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return {"alerts": inbox(owner)}
    except (*AWS_ERRORS, KeyError) as exc:
        raise HTTPException(503, "Alert history unavailable.") from exc


@router.post("/admin/simulate")
def simulate(owner: Owner, response: Response) -> dict:
    if owner != os.getenv("DEMO_ADMIN_SUB", ""):
        raise HTTPException(403, "Demo account required.")
    profile = read_farmer(owner, response)
    now = int(time.time())
    try:
        status = publish(profile, simulated_forecast(profile, now), demo=True, now=now)
        return {"simulated": True, "result": status}
    except (*AWS_ERRORS, KeyError) as exc:
        raise HTTPException(503, "Simulation unavailable.") from exc
