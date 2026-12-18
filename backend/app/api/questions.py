import os

from fastapi import APIRouter, Response

from app.api.farmers import Owner
from app.engines.qa import Question, answer

router = APIRouter(tags=["Advisory"])


@router.post("/advisory/ask")
def ask(request: Question, owner: Owner, response: Response) -> dict:
    """Only the question and language participate in retrieval. No farmer data is loaded."""
    response.headers["Cache-Control"] = "private, no-store"
    return answer(request, cloud=os.getenv("QA_MODE") == "bedrock")
