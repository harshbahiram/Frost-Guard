"""Offline tests. The claims below simulate the trusted API Gateway event, not a JWT verifier."""

import json
from decimal import Decimal
from unittest.mock import patch

import boto3
import pytest
from botocore.exceptions import ClientError, NoCredentialsError
from fastapi.testclient import TestClient
from moto import mock_aws

from app.main import app, handler

FORM = {
    "name": "Demo Farmer",
    "language": "hi",
    "village": "Demo Village",
    "latitude": 18.5204,
    "longitude": 73.8567,
    "crops": [" Tomato ", "tomato"],
    "livestock": ["Goats"],
    "consent": True,
}


@pytest.fixture()
def table(monkeypatch):
    for key in (
        "AWS_PROFILE",
        "AWS_DEFAULT_PROFILE",
        "AWS_ENDPOINT_URL",
        "AWS_ENDPOINT_URL_DYNAMODB",
        "AWS_SESSION_TOKEN",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "test")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "test")
    monkeypatch.setenv("AWS_DEFAULT_REGION", "ap-southeast-2")
    monkeypatch.setenv("AWS_IGNORE_CONFIGURED_ENDPOINT_URLS", "true")
    monkeypatch.setenv("FARMERS_TABLE", "fake-farmers")
    with mock_aws():
        yield boto3.resource("dynamodb").create_table(
            TableName="fake-farmers",
            KeySchema=[{"AttributeName": "farmer_id", "KeyType": "HASH"}],
            AttributeDefinitions=[{"AttributeName": "farmer_id", "AttributeType": "S"}],
            BillingMode="PAY_PER_REQUEST",
        )


def invoke(method="GET", body=None, sub="owner-one", token="access"):
    path = "/farmers/me"
    event = {
        "version": "2.0",
        "routeKey": f"{method} {path}",
        "rawPath": path,
        "rawQueryString": "",
        "isBase64Encoded": False,
        "headers": {"host": "example.test", "content-type": "application/json"},
        "requestContext": {
            "http": {"method": method, "path": path, "sourceIp": "127.0.0.1"},
            "authorizer": {"jwt": {"claims": {"sub": sub, "token_use": token}}},
        },
        "body": json.dumps(body) if body is not None else None,
    }
    return handler(event, {})


def test_round_trip(table):
    saved = invoke("POST", FORM)
    assert saved["statusCode"] == 201, saved
    profile = json.loads(saved["body"])
    assert profile["farmer_id"] == "owner-one"
    assert profile["consent_at"] == profile["created_at"]
    assert profile["crops"] == ["tomato"]
    assert profile["livestock"] == ["goats"]
    assert profile["contact_channel"] == "web"
    item = table.get_item(Key={"farmer_id": "owner-one"})["Item"]
    assert item["latitude"] == Decimal("18.5204")
    result = invoke()
    assert result["statusCode"] == 200
    assert result["headers"]["cache-control"] == "no-store"
    assert json.loads(result["body"]) == profile


def test_no_overwrite(table):
    assert invoke("POST", FORM)["statusCode"] == 201
    assert invoke("POST", {**FORM, "name": "Replacement"})["statusCode"] == 409
    assert json.loads(invoke()["body"])["name"] == FORM["name"]


def test_isolation(table):
    assert invoke("POST", FORM)["statusCode"] == 201
    assert invoke(sub="owner-two")["statusCode"] == 404
    assert invoke("POST", {**FORM, "name": "Second"}, sub="owner-two")["statusCode"] == 201
    assert json.loads(invoke()["body"])["name"] == FORM["name"]


@pytest.mark.parametrize(
    "change",
    [
        {"consent": False},
        {"consent": "true"},
        {"consent": 1},
        {"language": "fr"},
        {"latitude": 91},
        {"longitude": -181},
        {"latitude": 18.1234567},
        {"farmer_id": "owner-two"},
        {"name": " "},
        {"crops": [" "]},
        {"crops": [], "livestock": []},
        {"consent_at": "yesterday"},
    ],
)
def test_bad_input_is_never_saved(table, change):
    assert invoke("POST", {**FORM, **change})["statusCode"] == 422
    assert invoke()["statusCode"] == 404


def test_missing_consent(table):
    assert invoke("POST", {k: v for k, v in FORM.items() if k != "consent"})["statusCode"] == 422


@pytest.mark.parametrize("lang", ["hi", "mr", "en"])
def test_livestock_only(table, lang):
    form = {**FORM, "crops": [], "language": lang, "name": "सुनीता"}
    assert invoke("POST", form)["statusCode"] == 201


def test_no_header_bypass():
    with TestClient(app) as client:
        headers = {"X-Farmer-Id": "owner-one", "Authorization": "Bearer fake"}
        assert client.get("/farmers/me", headers=headers).status_code == 401
        assert client.post("/farmers/me", json=FORM, headers=headers).status_code == 401


def test_wrong_token_or_missing_owner():
    assert invoke(token="id")["statusCode"] == 401
    assert invoke(sub="")["statusCode"] == 401


def test_missing_table_setting(monkeypatch):
    monkeypatch.delenv("FARMERS_TABLE", raising=False)
    assert invoke()["statusCode"] == 503
    assert invoke("POST", FORM)["statusCode"] == 503


@pytest.mark.parametrize(
    "error",
    [
        NoCredentialsError(),
        ClientError(
            {"Error": {"Code": "AccessDeniedException", "Message": "private internal details"}},
            "PutItem",
        ),
    ],
)
def test_storage_failure_is_private(error):
    with patch("app.repositories.farmers._table", side_effect=error):
        for response in [invoke(), invoke("POST", FORM)]:
            assert response["statusCode"] == 503
            assert "private internal details" not in response["body"]


def test_update_real_profile(table):
    assert invoke("PUT", FORM)["statusCode"] == 404
    before = json.loads(invoke("POST", FORM)["body"])
    changed = {
        **FORM,
        "latitude": 19.1,
        "language": "mr",
        "alerts_enabled": False,
        "minimum_risk": "High",
        "voice_alerts": False,
        "ai_alerts": True,
        "email_alerts": True,
    }
    assert invoke("PUT", changed, sub="someone-else")["statusCode"] == 404
    result = invoke("PUT", changed)
    assert result["statusCode"] == 200
    data = json.loads(result["body"])
    assert data["created_at"] == before["created_at"] and data["consent_at"] == before["consent_at"]
    assert data["language"] == "mr" and not data["alerts_enabled"] and data["email_alerts"]
    assert json.loads(invoke()["body"]) == data
    assert TestClient(app).put("/farmers/me", json=changed).status_code == 401
