"""Local demo, separate from the protected API. Uses no AWS resources."""

import argparse
from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal

from app.engines.frost import Hour, assess
from app.services.forecast import ForecastUnavailable, forecast

IST = timezone(timedelta(hours=5, minutes=30))


def local(iso):
    return datetime.fromisoformat(iso).astimezone(IST).strftime("%d %b %H:%M IST")


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Fetch Open-Meteo for Pune")
    args = parser.parse_args()
    crops = ["tomato", "wheat"]
    if args.live:
        print("Pune | Live forecast data from Open-Meteo https://open-meteo.com/")
        try:
            report = forecast(Decimal("18.52"), Decimal("73.86"), crops, use_cache=False)
        except ForecastUnavailable:
            raise SystemExit(
                "Live weather unavailable. Run without --live for simulation."
            ) from None
    else:
        print("SIMULATED | Fictional cold night | No notifications sent")
        start = datetime(2026, 12, 18, 12, tzinfo=UTC)
        hours = [
            Hour(
                epoch=int(start.timestamp()) + i * 3600,
                temperature_c={8: 5, 9: 3, 10: 1, 11: 2, 12: 5}.get(i, 10),
                wind_kmh=3,
                cloud_pct=20,
                daylight=6 <= (17 + i) % 24 < 18,
            )
            for i in range(48)
        ]
        report = assess(hours, crops)
    print("Hours:", len(report["hourly"]), "| Overall risk:", report["risk"])
    print("Minimum:", report["min_c"], "C at", local(report["min_at"]))
    for crop, level in report["crop_risk"].items():
        print(crop, level)
    for window in report["windows"]:
        print(window["risk"], local(window["start"]), "-", local(window["end_exclusive"]))
    print(report["notice"])


if __name__ == "__main__":
    run()
