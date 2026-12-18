"""All provider responses and AWS resources are isolated from real accounts."""

import json
from decimal import Decimal
from unittest.mock import Mock, patch

import boto3
import httpx
import pytest
from botocore.exceptions import NoCredentialsError
from moto import mock_aws

from app.engines.frost import Hour, assess, base_risk, utc_stamp
from app.main import handler
from app.services import forecast as weather

T = 1800000000
LAT = Decimal("18.521234")
LON = Decimal("73.857890")


def hours(temp=10):
    return [
        Hour(epoch=T + i * 3600, temperature_c=temp, wind_kmh=8, cloud_pct=47, daylight=False)
        for i in range(55)
    ]


def data():
    return {
        "hourly_units": {
            "time": "unixtime",
            "temperature_2m": "°C",
            "wind_speed_10m": "km/h",
            "cloud_cover": "%",
        },
        "hourly": {
            "time": [h.epoch for h in hours()],
            "temperature_2m": [5] * 55,
            "wind_speed_10m": [8] * 55,
            "cloud_cover": [20] * 55,
            "is_day": [0] * 55,
        },
    }


@pytest.mark.parametrize(
    ("temp", "wind", "cloud", "day", "expected"),
    [
        (1, 55, 90, True, 2),
        (2, 99, 60, False, 2),
        (4, 5, 25, False, 2),
        (4, 5.1, 25, False, 1),
        (4, 5, 25.1, False, 1),
        (4, 5, 25, True, 1),
        (4.1, 0, 0, False, 1),
        (6, 0, 0, True, 1),
        (6.1, 0, 0, False, 0),
        (9, 5, 20, True, 0),
    ],
)
def test_risk_boundaries(temp, wind, cloud, day, expected):
    assert (
        base_risk(Hour(epoch=T, temperature_c=temp, wind_kmh=wind, cloud_pct=cloud, daylight=day))[
            0
        ]
        == expected
    )


@pytest.mark.parametrize("crop", ["Tomato", "grapes", "टमाटर", "टोमॅटो", "अंगूर", "पपई"])
def test_crop_effect(crop):
    report = assess(hours(5)[:48], [crop, "wheat"])
    assert report["weather_risk"] == "Medium"
    assert report["risk"] == "High"
    assert report["crop_risk"] == {crop: "High", "wheat": "Medium"}
    assert report["windows"][0]["reasons"] == ["sensitive_crop"]
    assert assess(hours(9)[:48], [crop])["risk"] == "Low"


def test_windows_and_livestock_only():
    rows = hours()[:48]
    for i, t in [(0, 5), (1, 5), (2, 2), (4, -1), (47, 4)]:
        rows[i] = rows[i].model_copy(update={"temperature_c": t})
    report = assess(rows, [])
    assert report["min_c"] == -1 and report["min_at"] == utc_stamp(T + 4 * 3600)
    assert [w["risk"] for w in report["windows"]] == ["Medium", "High", "High", "Medium"]
    assert report["windows"][0]["end_exclusive"] == utc_stamp(T + 7200)
    assert report["windows"][-1]["end_exclusive"] == utc_stamp(T + 48 * 3600)


def test_incomplete_data():
    with pytest.raises(ValueError):
        assess(hours()[:47], [])
    with pytest.raises(ValueError):
        weather.select(hours()[:48], T + 3600)
    with pytest.raises(ValueError):
        weather.select(hours()[::-1], T)


@pytest.mark.parametrize(
    "issue",
    [
        "null",
        "day",
        "units",
        "bad_array",
        "length",
        "negative",
        "invalid_json",
        "rate",
        "timeout",
        "missing",
        "nan",
    ],
)
def test_bad_data_fails_closed(issue):
    payload = data()
    h = payload["hourly"]
    if issue == "null":
        h["temperature_2m"][4] = None
    if issue == "day":
        h["is_day"][0] = 3
    if issue == "units":
        payload["hourly_units"]["temperature_2m"] = "°F"
    if issue == "bad_array":
        h["time"] = "2026"
    if issue == "length":
        h["time"].pop()
    if issue == "negative":
        h["wind_speed_10m"][0] = -1
    if issue == "missing":
        del h["cloud_cover"]
    if issue == "nan":
        h["temperature_2m"][0] = float("nan")
    with patch.object(weather.httpx, "get") as get:
        get.return_value = httpx.Response(
            429 if issue == "rate" else 200,
            content="bad" if issue == "invalid_json" else json.dumps(payload),
            request=httpx.Request("GET", weather.URL),
        )
        if issue == "timeout":
            get.side_effect = httpx.ReadTimeout("timeout")
        with pytest.raises(weather.ForecastUnavailable):
            weather.download("0", "0")


@pytest.fixture
def db(monkeypatch):
    for key in (
        "AWS_PROFILE",
        "AWS_DEFAULT_PROFILE",
        "AWS_SESSION_TOKEN",
        "AWS_ENDPOINT_URL",
        "AWS_ENDPOINT_URL_DYNAMODB",
    ):
        monkeypatch.delenv(key, raising=False)
    for key, value in {
        "AWS_ACCESS_KEY_ID": "test",
        "AWS_SECRET_ACCESS_KEY": "test",
        "AWS_DEFAULT_REGION": "ap-southeast-2",
        "AWS_IGNORE_CONFIGURED_ENDPOINT_URLS": "true",
        "FORECAST_CACHE_TABLE": "test-weather",
        "FARMERS_TABLE": "test-farmers",
    }.items():
        monkeypatch.setenv(key, value)
    with mock_aws():
        resource = boto3.resource("dynamodb")
        tables = [
            resource.create_table(
                TableName=name,
                KeySchema=[{"AttributeName": key, "KeyType": "HASH"}],
                AttributeDefinitions=[{"AttributeName": key, "AttributeType": "S"}],
                BillingMode="PAY_PER_REQUEST",
            )
            for name, key in [("test-weather", "location_key"), ("test-farmers", "farmer_id")]
        ]
        yield tables[0]


def test_cache_rolling_horizon_and_expiry(db):
    with patch.object(weather, "time") as clock, patch.object(weather, "download") as fetch:
        clock.time.return_value = T + 3500
        fetch.return_value = hours(5)
        first = weather.forecast(LAT, LON, ["wheat"])
        assert first["data_status"] == "live" and first["alert_eligible"]
        fetch.assert_called_once_with("18.52", "73.86")
        cached = db.scan()["Items"][0]
        assert "wheat" not in cached["payload"]
        assert cached["expires_at"] == T + 3500 + 21600
        clock.time.return_value = T + 3601
        second = weather.forecast(LAT, LON, ["tomato"])
        assert second["risk"] == "High" and second["data_status"] == "cached"
        assert second["hourly"][0]["time"] == utc_stamp(T + 3600)
        assert fetch.call_count == 1
        fetch.side_effect = weather.ForecastUnavailable()
        clock.time.return_value = T + 3500 + 3600
        stale = weather.forecast(LAT, LON, ["tomato"])
        assert stale["stale"] and not stale["alert_eligible"]
        assert stale["fetched_at"] == first["fetched_at"]
        with pytest.raises(weather.ForecastUnavailable):
            weather.forecast(LAT + 1, LON, ["tomato"])
        clock.time.return_value = T + 3500 + 21600
        with pytest.raises(weather.ForecastUnavailable):
            weather.forecast(LAT, LON, ["tomato"])


def test_cache_corruption_and_expiry():
    table = Mock()
    table.get_item.return_value = {
        "Item": {"fetched_at": T, "expires_at": T + 300, "payload": "broken"}
    }
    assert weather.read_cache(table, "x", T) is None
    table.get_item.return_value = {
        "Item": {"fetched_at": T + 1, "expires_at": T + 300, "payload": "[]"}
    }
    assert weather.read_cache(table, "x", T) is None


def test_dynamo_failure_does_not_hide_live_data(monkeypatch):
    monkeypatch.delenv("FORECAST_CACHE_TABLE", raising=False)
    assert weather.cache_table() is None
    monkeypatch.setenv("FORECAST_CACHE_TABLE", "table")
    with patch.object(weather.boto3, "resource", side_effect=NoCredentialsError()):
        assert weather.cache_table() is None
    with (
        patch.object(weather, "cache_table") as table,
        patch.object(weather, "time") as clock,
        patch.object(weather, "download", return_value=hours()),
    ):
        table.return_value.get_item.side_effect = NoCredentialsError()
        table.return_value.put_item.side_effect = NoCredentialsError()
        clock.time.return_value = T
        report = weather.forecast(LAT, LON, [])
        assert report["data_status"] == "live_uncached" and not report["alert_eligible"]


def invoke(path="/farmers/me/forecast", owner="owner", form=None):
    method = "GET" if form is None else "POST"
    return handler(
        {
            "version": "2.0",
            "rawPath": path,
            "rawQueryString": "",
            "headers": {"host": "example.test", "content-type": "application/json"},
            "requestContext": {
                "http": {"method": method, "path": path, "sourceIp": "127.0.0.1"},
                "authorizer": {"jwt": {"claims": {"sub": owner, "token_use": "access"}}},
            },
            "body": json.dumps(form) if form else None,
        },
        {},
    )


def test_authenticated_round_trip(db):
    assert invoke(owner="")["statusCode"] == 401
    assert invoke()["statusCode"] == 404
    form = {
        "name": "Private Example",
        "village": "Demo",
        "latitude": str(LAT),
        "longitude": str(LON),
        "language": "mr",
        "crops": ["tomato"],
        "consent": True,
    }
    assert invoke("/farmers/me", form=form)["statusCode"] == 201
    assert invoke(owner="another")["statusCode"] == 404
    with patch.object(weather, "time") as clock, patch.object(weather.httpx, "get") as get:
        clock.time.return_value = T
        get.return_value = httpx.Response(
            200, json=data(), request=httpx.Request("GET", weather.URL)
        )
        result = invoke()
        assert result["statusCode"] == 200, result
        assert "Private Example" not in str(get.call_args)
        assert result["headers"]["cache-control"] == "no-store"
        assert json.loads(result["body"])["risk"] == "High"
        clock.time.return_value = T + 7 * 3600
        get.side_effect = httpx.ReadTimeout("unavailable")
        assert invoke()["statusCode"] == 503


def test_no_db_needed_for_demo():
    with (
        patch.object(weather, "download", return_value=hours()),
        patch.object(weather, "time") as clock,
    ):
        clock.time.return_value = T
        assert weather.forecast(LAT, LON, [], use_cache=False)["data_status"] == "live"
