import io
import json
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse

import boto3
import pytest
from botocore.exceptions import ClientError, NoCredentialsError
from fastapi.testclient import TestClient
from moto import mock_aws

from app.engines.advisory import compose, simulated_forecast
from app.handlers import alerts as worker
from app.main import app, handler
from app.repositories.farmers import register
from app.schemas.farmer import FarmerRegistration
from app.services import alerts as service
from app.services.forecast import ForecastUnavailable

NOW = 1797602400
BUCKET = "fg-demo-audio-unit"
FORM = {
    "name": "Private Demo",
    "language": "hi",
    "latitude": 18.52,
    "longitude": 73.86,
    "village": "Private Test Village",
    "consent": True,
    "crops": ["grapes", "tomato"],
    "livestock": ["goats", "cattle"],
}


@pytest.fixture
def db(monkeypatch):
    for key in (
        "AWS_PROFILE",
        "AWS_DEFAULT_PROFILE",
        "AWS_ENDPOINT_URL",
        "AWS_ENDPOINT_URL_DYNAMODB",
        "AWS_SESSION_TOKEN",
        "DEMO_ADMIN_SUB",
    ):
        monkeypatch.delenv(key, raising=False)
    for key, value in {
        "AWS_DEFAULT_REGION": "ap-southeast-2",
        "AWS_ACCESS_KEY_ID": "test",
        "AWS_SECRET_ACCESS_KEY": "test",
        "AWS_IGNORE_CONFIGURED_ENDPOINT_URLS": "true",
        "FARMERS_TABLE": "test-farmers",
        "ALERTS_TABLE": "test-alerts",
        "AUDIO_BUCKET": BUCKET,
    }.items():
        monkeypatch.setenv(key, value)
    with mock_aws():
        ddb = boto3.resource("dynamodb")
        for name, attrs in [
            ("test-farmers", ["farmer_id"]),
            ("test-alerts", ["farmer_id", "sort_key"]),
        ]:
            ddb.create_table(
                TableName=name,
                BillingMode="PAY_PER_REQUEST",
                KeySchema=[
                    {"AttributeName": a, "KeyType": "HASH" if i == 0 else "RANGE"}
                    for i, a in enumerate(attrs)
                ],
                AttributeDefinitions=[{"AttributeName": a, "AttributeType": "S"} for a in attrs],
            )
        boto3.client("s3").create_bucket(
            Bucket=BUCKET, CreateBucketConfiguration={"LocationConstraint": "ap-southeast-2"}
        )
        yield ddb.Table("test-alerts")


@pytest.fixture
def farmer(db):
    return register("owner", FarmerRegistration(**FORM))


@pytest.fixture
def report(farmer):
    return simulated_forecast(farmer, NOW)


@pytest.mark.parametrize(
    ("lang", "word", "crop", "animal"),
    [
        ("hi", "पाले", "टमाटर", "बकरियों"),
        ("en", "Frost", "tomatoes", "goats"),
        ("mr", "दंव", "टोमॅटो", "शेळ्यांसाठी"),
    ],
)
def test_localization(farmer, report, lang, word, crop, animal):
    draft = compose(farmer.model_copy(update={"language": lang}), report, demo=True)
    assert word in draft["title"] and "02:30" in draft["message"] and "06:30" in draft["message"]
    assert crop in draft["speech"] and animal in draft["speech"]
    assert len(draft["sources"]) == 4 and len(draft["actions"]) == 4
    assert "Private" not in str(draft) and "18.52" not in str(draft)


@pytest.mark.parametrize(
    "update", [{"stale": True}, {"alert_eligible": False}, {"risk": "Low"}, {"windows": []}]
)
def test_no_false_alert(farmer, report, update):
    assert service.publish(farmer, {**report, **update}) == "skipped"
    assert not service.inbox("owner")


@pytest.mark.parametrize(
    "crop,animal,count", [(["young plants"], [], 1), (["wheat"], ["poultry"], 2), ([], ["goat"], 1)]
)
def test_other_profiles(farmer, report, crop, animal, count):
    form = farmer.model_copy(update={"crops": crop, "livestock": animal})
    assert len(compose(form, report)["actions"]) == count


def test_duplicate_rolling_window_and_escalation(farmer, report):
    mr = farmer.model_copy(update={"language": "mr"})
    medium = {**report, "risk": "Medium", "windows": [{**report["windows"][0], "risk": "Medium"}]}
    with patch.object(service, "synthesize") as voice:
        assert service.publish(mr, medium, now=NOW) == "text_only"
        assert service.publish(mr, report, now=NOW + 1) == "text_only"
        assert service.publish(mr, report, now=NOW + 43200) == "duplicate"
        assert service.publish(mr, report, now=NOW + 43201) == "text_only"
        assert service.publish(mr, report, now=NOW + 43202, demo=True) == "text_only"
        assert service.publish(mr, report, now=NOW + 43203, demo=True) == "duplicate"
        voice.assert_not_called()
    result = service.inbox("owner", now=NOW + 43203)
    assert len(result) == 4 and result[0]["simulated"]
    assert not service.inbox("other", now=NOW)
    assert not service.inbox("owner", now=NOW + 32 * 86400)


@pytest.mark.parametrize(("lang", "code"), [("hi", "hi-IN"), ("en", "en-IN")])
def test_audio_and_private_url(farmer, report, lang, code):
    polly = Mock()
    polly.synthesize_speech.return_value = {"AudioStream": io.BytesIO(b"mock-audio")}
    original = service.client
    with patch.object(
        service, "client", side_effect=lambda name: polly if name == "polly" else original(name)
    ):
        assert (
            service.publish(farmer.model_copy(update={"language": lang}), report, now=NOW)
            == "ready"
        )
    request = polly.synthesize_speech.call_args.kwargs
    assert request["VoiceId"] == "Aditi" and request["LanguageCode"] == code
    assert request["TextType"] == "text" and request["OutputFormat"] == "mp3"
    entry = service.inbox("owner", now=NOW)[0]
    assert "farmer_id" not in entry and "audio_key" not in entry
    assert parse_qs(urlparse(entry["audio_url"]).query)["X-Amz-Expires"] == ["300"]
    obj = original("s3").get_object(
        Bucket=BUCKET, Key=service.audio_prefix("owner") + entry["id"] + ".mp3"
    )
    assert obj["Body"].read() == b"mock-audio" and obj["ContentType"] == "audio/mpeg"
    assert service.inbox("owner", now=NOW + 7 * 86400)[0]["audio_status"] == "expired"


def test_empty_audio(farmer, report):
    fake = Mock()
    fake.synthesize_speech.return_value = {"AudioStream": io.BytesIO(b"")}
    with patch.object(service, "client", return_value=fake), pytest.raises(ValueError):
        service.synthesize("owner", compose(farmer, report))


def test_audio_failure_preserves_text(farmer, report):
    with patch.object(service, "synthesize", side_effect=NoCredentialsError()):
        assert service.publish(farmer, report, now=NOW) == "unavailable"
        assert service.publish(farmer, report, now=NOW) == "duplicate"
    message = service.inbox("owner", now=NOW)[0]
    assert message["actions"] and "audio_url" not in message


def test_unexpected_transaction_failure(farmer, report):
    fake = Mock()
    fake.transact_write_items.side_effect = ClientError(
        {"Error": {"Code": "AccessDeniedException"}}, "TransactWriteItems"
    )
    with patch.object(service, "client", return_value=fake), pytest.raises(ClientError):
        service.publish(farmer, report)


def test_pending_or_wrong_key(farmer, report, db):
    with patch.object(service, "synthesize", return_value="other-user.mp3"):
        service.publish(farmer, report, now=NOW)
    entry = service.inbox("owner", now=NOW)[0]
    assert entry["audio_status"] == "unavailable" and "audio_url" not in entry
    row = next(x for x in db.scan()["Items"] if x["sort_key"].startswith("inbox#"))
    row["audio_status"] = "pending"
    db.put_item(Item=row)
    assert service.inbox("owner", now=NOW + 301)[0]["audio_status"] == "unavailable"


def call(owner="owner", post=False):
    path = "/admin/simulate" if post else "/farmers/me/alerts"
    return handler(
        {
            "version": "2.0",
            "rawPath": path,
            "rawQueryString": "",
            "headers": {"host": "example.test"},
            "requestContext": {
                "http": {
                    "method": "POST" if post else "GET",
                    "path": path,
                    "sourceIp": "127.0.0.1",
                },
                "authorizer": {"jwt": {"claims": {"sub": owner, "token_use": "access"}}},
            },
        },
        {},
    )


def test_admin_scope(farmer, monkeypatch):
    assert call(post=True)["statusCode"] == 403
    monkeypatch.setenv("DEMO_ADMIN_SUB", "owner")
    assert call("other", True)["statusCode"] == 403
    with patch.object(service, "synthesize", side_effect=OSError()):
        result = call(post=True)
        assert result["statusCode"] == 200, result
        assert json.loads(call(post=True)["body"])["result"] == "duplicate"
    response = call()
    assert "no-store" in response["headers"]["cache-control"]
    assert json.loads(response["body"])["alerts"][0]["simulated"]
    assert json.loads(call("other")["body"]) == {"alerts": []}


def test_api_errors(farmer, monkeypatch):
    monkeypatch.setenv("DEMO_ADMIN_SUB", "owner")
    monkeypatch.delenv("ALERTS_TABLE")
    assert call()["statusCode"] == 503
    assert call(post=True)["statusCode"] == 503


def test_no_auth():
    with TestClient(app) as c:
        assert c.get("/farmers/me/alerts").status_code == 401
        assert c.post("/admin/simulate").status_code == 401


def test_scheduler(farmer, report, caplog):
    table = boto3.resource("dynamodb").Table("test-farmers")
    table.put_item(Item={"farmer_id": "opt-out", "consent": False})
    table.put_item(Item={"farmer_id": "broken", "consent": True})
    with (
        patch.object(worker, "forecast", return_value=report),
        patch.object(service, "synthesize", side_effect=OSError()),
    ):
        assert worker.handler({}, None) == {"unavailable": 1, "no_consent": 1, "failed": 1}
        assert worker.handler({}, None)["duplicate"] == 1
    with patch.object(worker, "forecast", side_effect=ForecastUnavailable):
        assert worker.handler({}, None)["failed"] == 2
    assert "Private Demo" not in caplog.text and "73.86" not in caplog.text


def test_pagination():
    table = Mock()
    table.scan.side_effect = [{"Items": [], "LastEvaluatedKey": {"farmer_id": "z"}}, {"Items": []}]
    with (
        patch.dict("os.environ", {"FARMERS_TABLE": "test"}),
        patch.object(worker.boto3, "resource") as resource,
    ):
        resource.return_value.Table.return_value = table
        assert worker.handler({}, None) == {}
        assert table.scan.call_args.kwargs["ExclusiveStartKey"] == {"farmer_id": "z"}


def test_signing_failure_still_returns_history(farmer, report, monkeypatch):
    with patch.object(
        service,
        "synthesize",
        side_effect=lambda owner, entry: service.audio_prefix(owner) + entry["id"] + ".mp3",
    ):
        service.publish(farmer, report, now=NOW)
    monkeypatch.delenv("AUDIO_BUCKET")
    entry = service.inbox("owner", now=NOW + 10)[0]
    assert entry["audio_status"] == "unavailable" and entry["message"]


def test_demo_is_always_four_hours(farmer):
    for offset in range(24):
        now = NOW + offset * 3600
        report = simulated_forecast(farmer, now)
        assert len(report["windows"]) == 1
        assert sum(row["risk"] == "High" for row in report["hourly"]) == 4
        assert "02:30" in compose(farmer, report, demo=True)["message"]
