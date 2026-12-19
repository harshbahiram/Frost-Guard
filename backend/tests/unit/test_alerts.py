import io
import json
from datetime import UTC, datetime
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse

import boto3
import pytest
from botocore.exceptions import ClientError, NoCredentialsError
from fastapi.testclient import TestClient
from moto import mock_aws

from app.engines.advisory import IST, compose
from app.engines.frost import Hour, assess, utc_stamp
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
    return cold_fixture(farmer, NOW)


def cold_fixture(profile, now):
    start = now // 3600 * 3600
    onset = (2 - datetime.fromtimestamp(start, UTC).astimezone(IST).hour) % 24 or 24
    hours = []
    for i in range(48):
        epoch = start + 3600 * i
        hour = datetime.fromtimestamp(epoch, UTC).astimezone(IST).hour
        hours.append(
            Hour(
                epoch=epoch,
                temperature_c=1 if onset <= i < onset + 4 else 12,
                wind_kmh=3,
                cloud_pct=15,
                daylight=6 <= hour < 18,
            )
        )
    return {
        **assess(hours, profile.crops),
        "stale": False,
        "alert_eligible": True,
        "fetched_at": utc_stamp(now),
        "data_status": "live",
    }


@pytest.mark.parametrize(
    ("lang", "word", "crop", "animal"),
    [
        ("hi", "पाले", "टमाटर", "बकरियों"),
        ("en", "Frost", "tomatoes", "goats"),
        ("mr", "दंव", "टोमॅटो", "शेळ्यांसाठी"),
    ],
)
def test_localization(farmer, report, lang, word, crop, animal):
    draft = compose(farmer.model_copy(update={"language": lang}), report)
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
        voice.assert_not_called()
    result = service.inbox("owner", now=NOW + 43203)
    assert len(result) == 3 and "simulated" not in result[0]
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


def test_removed_admin_route(farmer, monkeypatch, report):
    monkeypatch.setenv("DEMO_ADMIN_SUB", "owner")
    assert call(post=True)["statusCode"] == 404
    with patch.object(service, "synthesize", side_effect=OSError()):
        service.publish(farmer, report, now=NOW)
    assert json.loads(call("other")["body"]) == {"alerts": []}


def test_api_errors(farmer, monkeypatch):
    monkeypatch.setenv("DEMO_ADMIN_SUB", "owner")
    monkeypatch.delenv("ALERTS_TABLE")
    assert call()["statusCode"] == 503
    assert call(post=True)["statusCode"] == 404


def test_no_auth():
    with TestClient(app) as c:
        assert c.get("/farmers/me/alerts").status_code == 401
        assert c.post("/admin/simulate").status_code == 404


def test_queue_process(farmer, report, caplog):
    event = {
        "Records": [
            {"messageId": "first", "body": json.dumps({"owner": "owner"})},
            {"messageId": "none", "body": json.dumps({"owner": "missing"})},
        ]
    }
    with (
        patch.object(worker, "forecast", return_value=report),
        patch.object(service, "synthesize", side_effect=OSError()),
    ):
        assert worker.process(event, None) == {"batchItemFailures": []}
        assert worker.process(event, None) == {"batchItemFailures": []}
    with patch.object(worker, "forecast", side_effect=ForecastUnavailable):
        assert worker.process(event, None) == {"batchItemFailures": [{"itemIdentifier": "first"}]}
    assert "Private Demo" not in caplog.text


def test_pagination():
    table = Mock()
    table.scan.side_effect = [
        {"Items": [{"farmer_id": "owner"}], "LastEvaluatedKey": {"farmer_id": "owner"}},
        {"Items": []},
    ]
    with (
        patch.dict("os.environ", {"FARMERS_TABLE": "test", "ALERT_QUEUE_URL": "test-queue"}),
        patch.object(worker.boto3, "resource") as resource,
        patch.object(worker.boto3, "client") as client,
    ):
        resource.return_value.Table.return_value = table
        client.return_value.send_message_batch.return_value = {"Successful": [{"Id": "0"}]}
        assert worker.handler({}, None) == {"queued": 1}
        assert table.scan.call_args.kwargs["ExclusiveStartKey"] == {"farmer_id": "owner"}
        assert (
            client.return_value.send_message_batch.call_args.kwargs["Entries"][0]["MessageBody"]
            == '{"owner": "owner"}'
        )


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


def test_fixture_has_four_cold_hours(farmer):
    for offset in range(24):
        now = NOW + offset * 3600
        report = cold_fixture(farmer, now)
        assert len(report["windows"]) == 1
        assert sum(row["risk"] == "High" for row in report["hourly"]) == 4
        assert "02:30" in compose(farmer, report)["message"]


def test_preferences(farmer, report):
    assert service.publish(farmer.model_copy(update={"alerts_enabled": False}), report) == "skipped"
    medium = {**report, "risk": "Medium"}
    assert service.publish(farmer.model_copy(update={"minimum_risk": "High"}), medium) == "skipped"
    custom = farmer.model_copy(
        update={"voice_alerts": False, "ai_alerts": True, "email_alerts": True}
    )
    with (
        patch.object(service, "prioritize", side_effect=lambda p, r, a: list(reversed(a))) as ai,
        patch.object(service, "deliver", return_value="email_sent") as email,
        patch.object(service, "synthesize") as voice,
    ):
        assert service.publish(custom, report, now=NOW) == "text_only"
        assert service.publish(custom, report, now=NOW) == "duplicate"
        ai.assert_called_once()
        email.assert_called_once()
        voice.assert_not_called()
    data = service.inbox("owner", now=NOW)[0]
    assert data["email_status"] == "email_sent" and data["guidance_mode"] == "ai_prioritized"
    assert data["actions"] == list(reversed(compose(custom, report)["actions"]))


def test_old_simulated_records_hidden(farmer, report, db):
    with patch.object(service, "synthesize", side_effect=OSError()):
        service.publish(farmer, report, now=NOW)
    row = next(x for x in db.scan()["Items"] if x["sort_key"].startswith("inbox#"))
    row["simulated"] = True
    db.put_item(Item=row)
    assert service.inbox("owner", now=NOW) == []


def test_quota(db):
    from fastapi import HTTPException

    from app.services.quota import charge

    for _ in range(2):
        charge("one", limit=2)
    with pytest.raises(HTTPException) as exc:
        charge("one", limit=2)
    assert exc.value.status_code == 429
    charge("two", limit=2)


@pytest.mark.parametrize(
    "output,valid",
    [("[1,0]", True), ("[0,0]", False), ("[true,0]", False), ("No", False), ("[0,1,2]", False)],
)
def test_alert_ai_reorders_only(farmer, report, monkeypatch, output, valid):
    from app.services import alert_ai, bedrock_qa

    monkeypatch.setenv("QA_MODE", "bedrock")
    with patch.object(bedrock_qa, "runtime") as runtime:
        runtime.return_value.converse.return_value = {
            "stopReason": "end_turn",
            "output": {"message": {"content": [{"text": output}]}},
        }
        result = alert_ai.prioritize(farmer, report, ["first", "second"])
        assert result == (["second", "first"] if valid else None)
        assert "Private Test Village" not in str(runtime.call_args_list)
