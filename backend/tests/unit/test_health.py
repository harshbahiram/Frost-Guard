from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_status_code():
    response = client.get("/")

    assert response.status_code == 200


def test_root_application_name():
    response = client.get("/")
    data = response.json()

    assert data["application"] == "Frost Guard"


def test_health_status_code():
    response = client.get("/health")

    assert response.status_code == 200


def test_health_status():
    response = client.get("/health")
    data = response.json()

    assert data["status"] == "healthy"


def test_health_service_name():
    response = client.get("/health")
    data = response.json()

    assert data["service"] == "frost-guard-api"


def test_health_version():
    response = client.get("/health")
    data = response.json()

    assert data["version"] == app.version


def test_swagger_documentation():
    response = client.get("/docs")

    assert response.status_code == 200


def test_unknown_endpoint():
    response = client.get("/unknown")

    assert response.status_code == 404
