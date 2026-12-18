import io
import json
from unittest.mock import Mock, patch

import boto3
import pytest
from botocore.exceptions import ClientError, NoCredentialsError
from botocore.stub import Stubber

from app.engines.qa import CARDS, Question, answer
from app.services import bedrock_qa as br


def tool_result(ids):
    return {
        "stopReason": "tool_use",
        "output": {
            "message": {
                "role": "assistant",
                "content": [
                    {
                        "toolUse": {
                            "name": "select_evidence",
                            "toolUseId": "test",
                            "input": {"ids": ids},
                        }
                    }
                ],
            }
        },
        "usage": {"inputTokens": 12, "outputTokens": 6, "totalTokens": 18},
        "metrics": {"latencyMs": 200},
    }


@pytest.fixture
def index(monkeypatch, tmp_path):
    path = tmp_path / "titan-index.json"
    monkeypatch.setattr(br, "INDEX", path)
    values = {card["id"]: {lang: [1] * 256 for lang in card["text"]} for card in CARDS}
    path.write_text(json.dumps({"digest": br.digest(), "model": br.EMBED, "vectors": values}))
    return path


@pytest.mark.parametrize(
    "mode,code",
    [
        ("stale", "StaleIndex"),
        ("zero", "InvalidVector"),
        ("missing", "FileNotFoundError"),
        ("broken", "JSONDecodeError"),
    ],
)
def test_offline_check(index, mode, code):
    obj = json.loads(index.read_text())
    if mode == "stale":
        obj["digest"] = "wrong"
        index.write_text(json.dumps(obj))
    if mode == "zero":
        obj["vectors"]["goat"]["mr"] = [0] * 256
        index.write_text(json.dumps(obj))
    if mode == "missing":
        index.unlink()
    if mode == "broken":
        index.write_text("}")
    with (
        patch.object(br, "runtime") as aws,
        pytest.raises(br.AdvisoryFailure, match=f"stage=index code={code}"),
    ):
        br.check_index()
    aws.assert_not_called()


def test_sdk_request_and_selection(index, monkeypatch):
    monkeypatch.delenv("AWS_PROFILE", raising=False)
    monkeypatch.delenv("AWS_DEFAULT_PROFILE", raising=False)
    client = boto3.Session().client(
        "bedrock-runtime",
        region_name=br.REGION,
        aws_access_key_id="dummy",
        aws_secret_access_key="dummy",
    )
    with Stubber(client) as stub, patch.object(br, "runtime", return_value=client):
        stub.add_response(
            "invoke_model",
            {
                "body": io.BytesIO(json.dumps({"embedding": [1] * 256}).encode()),
                "contentType": "application/json",
            },
        )
        stub.add_response("converse", tool_result(["tomato", "goat"]))
        # Stubber validates the Converse request against the installed boto3 schema.
        result = answer(
            Question(question="How to protect tomatoes and goats from frost?"), cloud=True
        )
        assert result["mode"] == "bedrock"
        assert [c["passage"] for c in result["citations"]] == ["tomato", "goat"]
        stub.assert_no_pending_responses()


@pytest.mark.parametrize("ids", [["fake"], ["tomato", "tomato"], ["goat"], [1], ["tomato"] * 4])
def test_reject_bad_ids(ids):
    with pytest.raises(br.AdvisoryFailure, match="InvalidEvidenceIDs"):
        br.parse_selection(tool_result(ids), [CARDS[0]])


def test_parse_safe():
    assert br.parse_selection(tool_result([]), CARDS) == []
    bad = tool_result([])
    bad["output"]["message"]["content"][0]["toolUse"]["name"] = "other"
    with pytest.raises(br.AdvisoryFailure, match="UnexpectedTool"):
        br.parse_selection(bad, CARDS)
    bad = tool_result([])
    bad["output"]["message"]["content"][0]["toolUse"]["input"]["url"] = "fake"
    with pytest.raises(br.AdvisoryFailure, match="InvalidToolInput"):
        br.parse_selection(bad, CARDS)
    text = {
        "stopReason": "end_turn",
        "output": {"message": {"content": [{"text": '```json\n["tomato"]\n```'}]}},
    }
    assert br.parse_selection(text, CARDS) == [CARDS[0]]
    text["output"]["message"]["content"] = []
    with pytest.raises(br.AdvisoryFailure, match="UnexpectedContent"):
        br.parse_selection(text, CARDS)


def test_safe_log(index, caplog):
    aws = Mock()
    q = "Private question about protecting tomatoes from frost"
    with patch.object(br, "runtime", return_value=aws):
        aws.invoke_model.side_effect = ClientError(
            {"Error": {"Code": "AccessDeniedException", "Message": "raw-secret"}}, "InvokeModel"
        )
        assert answer(Question(question=q), cloud=True)["mode"] == "local_fallback"
        assert "stage=titan code=AccessDeniedException" in caplog.text
        assert q not in caplog.text and "raw-secret" not in caplog.text
        aws.invoke_model.side_effect = ValueError("raw-secret")
        answer(Question(question=q), cloud=True)
        assert "stage=titan code=InvalidEmbedding" in caplog.text
    with patch.object(br, "runtime", side_effect=NoCredentialsError()):
        answer(Question(question=q), cloud=True)
        assert "stage=aws_session code=NoCredentialsError" in caplog.text


def test_unsafe_error_code_is_redacted():
    with (
        pytest.raises(br.AdvisoryFailure, match=r"^stage=nova code=ClientError$"),
        br.at_stage("nova"),
    ):
        raise ClientError({"Error": {"Code": "unsafe details", "Message": "private"}}, "Converse")
