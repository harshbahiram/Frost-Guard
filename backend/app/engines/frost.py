"""Versioned hackathon screening rules. These do not establish field frost or crop loss."""

from datetime import UTC, datetime
from itertools import groupby

from pydantic import BaseModel, ConfigDict, Field

LEVEL = ("Low", "Medium", "High")
# Prototype settings. Revisit with local agronomists before field use.
COLD_C = 2.0
NIGHT_C = 4.0
WATCH_C = 6.0
CALM_KMH = 5.0
CLEAR_PERCENT = 25.0
SENSITIVE = frozenset(
    {
        "tomato",
        "tomatoes",
        "grape",
        "grapes",
        "banana",
        "papaya",
        "nursery",
        "young plants",
        "टमाटर",
        "टोमॅटो",
        "अंगूर",
        "द्राक्ष",
        "केला",
        "केळी",
        "पपीता",
        "पपई",
        "रोपवाटिका",
    }
)


class Hour(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False, frozen=True)
    epoch: int
    temperature_c: float = Field(ge=-100, le=65)
    wind_kmh: float = Field(ge=0, le=500)
    cloud_pct: float = Field(ge=0, le=100)
    daylight: bool


def utc_stamp(epoch: int) -> str:
    return datetime.fromtimestamp(epoch, UTC).isoformat().replace("+00:00", "Z")


def base_risk(h: Hour) -> tuple[int, str]:
    if h.temperature_c <= COLD_C:
        return 2, "cold_threshold"
    if (
        not h.daylight
        and h.temperature_c <= NIGHT_C
        and h.wind_kmh <= CALM_KMH
        and h.cloud_pct <= CLEAR_PERCENT
    ):
        return 2, "clear_calm_night"
    if h.temperature_c <= WATCH_C:
        return 1, "cool_threshold"
    return 0, "above_watch_threshold"


def assess(hours: list[Hour], crops: list[str]) -> dict:
    if len(hours) != 48 or any(h.epoch != hours[0].epoch + i * 3600 for i, h in enumerate(hours)):
        raise ValueError("Expected 48 consecutive hourly samples.")
    sensitive = [c for c in crops if c.strip().casefold() in SENSITIVE]
    series = []
    max_base = 0
    for h in hours:
        level, reason = base_risk(h)
        max_base = max(max_base, level)
        if sensitive and level == 1:
            level, reason = 2, "sensitive_crop"
        series.append(
            {
                "time": utc_stamp(h.epoch),
                "temperature_c": h.temperature_c,
                "wind_kmh": h.wind_kmh,
                "cloud_pct": h.cloud_pct,
                "daylight": h.daylight,
                "risk": LEVEL[level],
                "reason": reason,
            }
        )

    windows = []
    for risk, group in groupby(series, key=lambda row: row["risk"]):
        points = list(group)
        if risk == "Low":
            continue
        last = datetime.fromisoformat(points[-1]["time"])
        windows.append(
            {
                "start": points[0]["time"],
                "end_exclusive": utc_stamp(int(last.timestamp()) + 3600),
                "risk": risk,
                "min_c": min(row["temperature_c"] for row in points),
                "reasons": sorted({row["reason"] for row in points}),
            }
        )
    coldest = min(hours, key=lambda h: h.temperature_c)
    by_crop = {c: LEVEL[2 if c in sensitive and max_base == 1 else max_base] for c in crops}
    return {
        "risk": max([LEVEL[max_base], *by_crop.values()], key=LEVEL.index),
        "weather_risk": LEVEL[max_base],
        "crop_risk": by_crop,
        "sensitive_crops": sensitive,
        "min_c": coldest.temperature_c,
        "min_at": utc_stamp(coldest.epoch),
        "windows": windows,
        "hourly": series,
        "rule_version": "demo-1",
        "notice": "Experimental forecast screening. Local frost and crop damage are unconfirmed.",
    }
