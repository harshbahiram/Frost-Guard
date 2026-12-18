"""Loopback-only UI fixtures. Never mounted in app.main or invoked by Lambda."""

import math
import time
from datetime import UTC, datetime

import uvicorn
from fastapi import FastAPI, Response
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.engines.advisory import IST, compose
from app.engines.frost import Hour, assess, utc_stamp
from app.engines.qa import Question, answer
from app.schemas.farmer import FarmerProfile, FarmerRegistration

demo = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
demo.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


@demo.post("/demo/ask")
def ask(request: Question, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return answer(request, cloud=False)


@demo.post("/demo/farm")
def preview(form: FarmerRegistration, response: Response, cold: bool = False):
    response.headers["Cache-Control"] = "no-store"
    now = int(time.time())
    stamp = utc_stamp(now)
    profile = FarmerProfile(
        **form.model_dump(), farmer_id="sample", created_at=stamp, consent_at=stamp
    )
    start = now // 3600 * 3600
    onset = (4 - datetime.fromtimestamp(start, IST).hour) % 24 or 24
    hours = []
    for i in range(48):
        ts = start + 3600 * i
        h = datetime.fromtimestamp(ts, UTC).astimezone(IST).hour
        sun = 6 <= h < 18
        distance = abs(i - onset)
        temp = 14 - 6 * math.cos((h - 4) * math.pi / 12)
        if cold:
            temp -= 7 * math.exp(-((distance / 3.4) ** 2))
        hours.append(
            Hour(
                epoch=ts,
                temperature_c=round(temp, 1),
                wind_kmh=9 if sun else 3,
                cloud_pct=36 if sun else 12,
                daylight=sun,
            )
        )
    report = dict(
        assess(hours, profile.crops),
        stale=False,
        fetched_at=stamp,
        data_status="simulated",
        alert_eligible=cold,
    )
    alert = compose(profile, report, demo=True)
    alerts = (
        [dict(alert, id="simulation", created_at=stamp, audio_status="text_only")] if alert else []
    )
    return {"forecast": report, "alerts": alerts}


if __name__ == "__main__":
    uvicorn.run(demo, host="127.0.0.1", port=8767, access_log=False)
