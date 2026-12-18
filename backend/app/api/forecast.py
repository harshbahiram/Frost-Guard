from fastapi import APIRouter, HTTPException, Response

from app.api.farmers import Owner, read_farmer
from app.services.forecast import ForecastUnavailable, forecast

router = APIRouter(prefix="/farmers", tags=["Forecast"])


@router.get("/me/forecast")
def my_forecast(owner: Owner, response: Response) -> dict:
    profile = read_farmer(owner, response)
    try:
        return forecast(profile.latitude, profile.longitude, profile.crops)
    except ForecastUnavailable as exc:
        raise HTTPException(503, "Weather unavailable. Try again later.") from exc
