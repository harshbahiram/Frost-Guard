"""Open-Meteo hourly forecasts. Store weather only and slice each request against UTC."""

import hashlib
import json
import os
import time
from decimal import Decimal

import boto3
import httpx
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.engines.frost import Hour, assess, utc_stamp

URL = "https://api.open-meteo.com/v1/forecast"
FRESH_SECONDS = 3600
MAX_AGE = 6 * 3600
FIELDS = ["temperature_2m", "wind_speed_10m", "cloud_cover", "is_day"]


class ForecastUnavailable(Exception):
    """No complete recent forecast is available."""


def parse(data: dict) -> list[Hour]:
    units = data["hourly_units"]
    if not isinstance(units, dict) or [units.get(k) for k in ["time", *FIELDS[:3]]] != [
        "unixtime",
        "°C",
        "km/h",
        "%",
    ]:
        raise ValueError("Unexpected units")
    hourly = data["hourly"]
    columns = [hourly[name] for name in ["time", *FIELDS]]
    if any(not isinstance(c, list) or not 48 <= len(c) <= 60 for c in columns):
        raise ValueError("Invalid hourly arrays")
    rows = []
    for epoch, temp, wind, cloud, day in zip(*columns, strict=True):
        if type(day) is not int or day not in (0, 1):
            raise ValueError("Invalid daylight")
        rows.append(
            Hour(
                epoch=epoch, temperature_c=temp, wind_kmh=wind, cloud_pct=cloud, daylight=bool(day)
            )
        )
    return rows


def select(rows: list[Hour], now: int) -> list[Hour]:
    start = now // 3600 * 3600
    if any(h.epoch % 3600 or h.epoch != rows[0].epoch + 3600 * i for i, h in enumerate(rows)):
        raise ValueError("Invalid time series")
    upcoming = [h for h in rows if start <= h.epoch < start + 48 * 3600]
    if len(upcoming) != 48:
        raise ValueError("Missing forecast hours")
    return upcoming


def download(lat: str, lon: str) -> list[Hour]:
    try:
        key = os.getenv("OPEN_METEO_API_KEY", "")
        params = {"apikey": key} if key else {}
        # Request extra hours so a fallback can still cover the full rolling horizon.
        response = httpx.get(
            "https://customer-api.open-meteo.com/v1/forecast" if key else URL,
            params={
                **params,
                "latitude": lat,
                "longitude": lon,
                "hourly": ",".join(FIELDS),
                "timezone": "GMT",
                "timeformat": "unixtime",
                "forecast_hours": 55,
                "wind_speed_unit": "kmh",
                "temperature_unit": "celsius",
            },
            timeout=httpx.Timeout(6.0, connect=3.0),
        )
        response.raise_for_status()
        return parse(response.json())
    except (httpx.HTTPError, KeyError, TypeError, ValueError, OverflowError):
        raise ForecastUnavailable from None


def cache_table():
    name = os.getenv("FORECAST_CACHE_TABLE")
    if not name:
        return None
    try:
        config = Config(connect_timeout=1, read_timeout=2, retries={"total_max_attempts": 1})
        return boto3.resource("dynamodb", config=config).Table(name)
    except (BotoCoreError, ClientError):
        return None


def read_cache(table, key, now):
    if table is None:
        return None
    try:
        item = table.get_item(Key={"location_key": key}).get("Item")
        if not item:
            return None
        fetched = int(item["fetched_at"])
        if not 0 <= now - fetched < MAX_AGE or int(item["expires_at"]) <= now:
            return None
        rows = [Hour.model_validate(row) for row in json.loads(item["payload"])]
        return fetched, select(rows, now)
    except (BotoCoreError, ClientError, KeyError, ValueError, TypeError, OverflowError):
        return None


def write_cache(table, key, now, rows):
    if table is None:
        return False
    try:
        table.put_item(
            Item={
                "location_key": key,
                "fetched_at": now,
                "expires_at": now + MAX_AGE,
                "payload": json.dumps([r.model_dump() for r in rows], allow_nan=False),
            },
            ConditionExpression="attribute_not_exists(fetched_at) OR fetched_at <= :now",
            ExpressionAttributeValues={":now": now},
        )
        return True
    except (BotoCoreError, ClientError):
        return False


def forecast(latitude: Decimal, longitude: Decimal, crops: list[str], *, use_cache=True) -> dict:
    now = int(time.time())
    lat, lon = f"{latitude:.2f}", f"{longitude:.2f}"
    key = hashlib.sha256(f"v1|{lat}|{lon}".encode()).hexdigest()
    table = cache_table() if use_cache else None
    cached = read_cache(table, key, now)
    if cached and now - cached[0] < FRESH_SECONDS:
        fetched, hours = cached
        status = "cached"
    else:
        try:
            raw = download(lat, lon)
            hours = select(raw, now)
        except (ForecastUnavailable, ValueError):
            if not cached:
                raise ForecastUnavailable from None
            fetched, hours = cached
            status = "stale"
        else:
            fetched = now
            stored = write_cache(table, key, now, raw)
            status = "live" if stored or not use_cache else "live_uncached"
    report = assess(hours, crops)
    return {
        **report,
        "source": "Open-Meteo",
        "source_url": "https://open-meteo.com/",
        "fetched_at": utc_stamp(fetched),
        "data_status": status,
        "stale": status == "stale",
        "alert_eligible": status != "stale" and report["risk"] != "Low",
    }
