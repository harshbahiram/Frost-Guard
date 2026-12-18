from fastapi import FastAPI
from mangum import Mangum

app = FastAPI(
    title="Frost Guard API",
    description=("Intelligent agricultural frost detection, early-warning and advisory system."),
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)


@app.get("/", tags=["General"])
def root() -> dict[str, str]:
    """Return basic application information."""

    return {
        "application": "Frost Guard",
        "version": app.version,
        "message": "Welcome to Frost Guard API",
    }


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Verify that the application process is running."""

    return {
        "status": "healthy",
        "service": "frost-guard-api",
        "version": app.version,
    }


# AWS Lambda-compatible ASGI handler.
handler = Mangum(app, lifespan="off")
