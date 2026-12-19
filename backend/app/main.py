from fastapi import FastAPI
from mangum import Mangum

from app.api.alerts import router as alerts_router
from app.api.farmers import router as farmers_router
from app.api.forecast import router as forecast_router
from app.api.questions import router as questions_router
from app.api.voice import router as voice_router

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


app.include_router(alerts_router)
app.include_router(farmers_router)
app.include_router(forecast_router)
app.include_router(questions_router)
app.include_router(voice_router)

# AWS Lambda-compatible ASGI handler.
handler = Mangum(app, lifespan="off")
