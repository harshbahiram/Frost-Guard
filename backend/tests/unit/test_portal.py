import pytest
from fastapi.testclient import TestClient

from app.main import app
from portal_demo import demo

client = TestClient(demo, base_url="http://localhost")
farm = dict(
    name="Sample",
    village="Demo",
    latitude=18,
    longitude=74,
    consent=True,
    crops=["tomato"],
    livestock=["goat"],
)


@pytest.mark.parametrize("language", ["en", "hi", "mr"])
def test_scenario(language):
    data = dict(farm, language=language)
    warm = client.post("/demo/farm", json=data).json()
    assert not warm["alerts"]
    assert warm["forecast"]["risk"] == "Low"
    result = client.post("/demo/farm?cold=true", json=data)
    assert result.headers["Cache-Control"] == "no-store"
    report = result.json()["forecast"]
    assert len(report["hourly"]) == 48
    assert report["risk"] == "High" and report["min_c"] == 1
    (alert,) = result.json()["alerts"]
    assert alert["simulated"] and alert["language"] == language
    assert len(alert["actions"]) == 2


def test_no_bypass():
    assert TestClient(app).post("/demo/farm").status_code == 404
    assert TestClient(demo).post("/demo/ask").status_code == 400
    assert (
        client.post("/demo/farm", json=dict(farm, consent=False, language="en")).status_code == 422
    )


def test_local_advice(monkeypatch):
    monkeypatch.setenv("QA_MODE", "bedrock")
    result = client.post(
        "/demo/ask", json={"question": "Protect tomatoes and goats from frost?"}
    ).json()
    assert result["mode"] == "local" and len(result["citations"]) == 2
    blocked = client.post("/demo/ask", json={"question": "Pesticide dose?"}).json()
    assert blocked["status"] == "restricted"
