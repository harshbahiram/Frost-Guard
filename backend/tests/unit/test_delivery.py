import io
from unittest.mock import Mock, patch

from fastapi import Response
from fastapi.testclient import TestClient

from app.api.voice import Speech, speak
from app.main import app
from app.services import email_delivery


def test_voice_auth_and_validation():
    assert (
        TestClient(app)
        .post("/advisory/speak", json={"text": "hello", "language": "en"})
        .status_code
        == 401
    )
    with patch("app.api.voice.charge"), patch("app.api.voice.client") as client:
        client.return_value.synthesize_speech.return_value = {"AudioStream": io.BytesIO(b"voice")}
        assert speak(Speech(text="hello", language="en"), "owner", Response()) == {
            "audio": "dm9pY2U="
        }


def test_email_verified_only(monkeypatch):
    monkeypatch.setenv("ALERT_FROM_EMAIL", "sender@example.test")
    monkeypatch.setenv("USER_POOL_ID", "pool")
    account = Mock()
    mail = Mock()
    with patch.object(
        email_delivery.boto3,
        "client",
        side_effect=lambda s, **_: account if s == "cognito-idp" else mail,
    ):
        draft = {"title": "Warning", "message": "Cold forecast", "actions": ["Prepare covers"]}
        account.admin_get_user.return_value = {
            "Enabled": True,
            "UserAttributes": [
                {"Name": "email", "Value": "verified@example.test"},
                {"Name": "email_verified", "Value": "false"},
            ],
        }
        assert email_delivery.deliver("owner", draft) == "email_unavailable"
        mail.send_email.assert_not_called()
        account.admin_get_user.return_value["UserAttributes"][1]["Value"] = "true"
        assert email_delivery.deliver("owner", draft) == "email_sent"
        assert mail.send_email.call_args.kwargs["Destination"] == {
            "ToAddresses": ["verified@example.test"]
        }
