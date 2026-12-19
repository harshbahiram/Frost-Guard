import os

from fastapi import APIRouter, Response

from app.api.farmers import Owner
from app.engines.farm_chat import Chat, reply
from app.services.quota import charge

router = APIRouter(tags=["Advisory"])


@router.post("/advisory/ask")
def ask(request: Chat, owner: Owner, response: Response) -> dict:
    """Accept the question and up to three prior questions. No stored profile is loaded."""
    response.headers["Cache-Control"] = "private, no-store"
    cloud = os.getenv("QA_MODE") == "bedrock"
    if cloud:
        charge(owner)
    return reply(request, cloud=cloud)
