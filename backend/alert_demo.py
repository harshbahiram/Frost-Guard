"""Loopback-only fictional demo. Does not start the production app or call AWS."""

import argparse
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal

import uvicorn
from fastapi import FastAPI
from fastapi.responses import FileResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.engines.advisory import compose, simulated_forecast
from app.engines.frost import utc_stamp
from app.schemas.farmer import FarmerProfile

assets = Path(__file__).resolve().parents[1] / "web" / "alerts"
demo = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
demo.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


@demo.get("/")
def home():
    return FileResponse(assets / "index.html")


@demo.get("/inbox.js")
def js():
    return FileResponse(assets / "inbox.js", media_type="text/javascript")


@demo.get("/demo/{language}")
def sample(language: Literal["en", "hi", "mr"]):
    now = int(time.time())
    stamp = datetime.fromtimestamp(now, UTC)
    farmer = FarmerProfile(
        name="Asha",
        village="Sample",
        language=language,
        crops=["tomato"],
        livestock=["goats"],
        latitude=18,
        longitude=74,
        consent=True,
        farmer_id="sample",
        created_at=stamp,
        consent_at=stamp,
    )
    report = simulated_forecast(farmer, now)
    draft = compose(farmer, report, demo=True)
    return {
        "alerts": [
            {
                **draft,
                "id": "demo-" + language,
                "audio_status": "local",
                "created_at": utc_stamp(now),
            }
        ]
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    print(f"Fictional alerts only. Open http://127.0.0.1:{args.port}/")
    uvicorn.run(demo, host="127.0.0.1", port=args.port, access_log=False)
