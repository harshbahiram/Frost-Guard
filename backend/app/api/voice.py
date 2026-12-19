"""Authenticated speech synthesis, with bounded text and per-owner quotas."""

import base64
from contextlib import closing
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from app.api.farmers import Owner
from app.services.alerts import AWS_ERRORS, client
from app.services.quota import charge

router = APIRouter(tags=["Voice"])


class Speech(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=2200)
    language: Literal["en", "hi"]


@router.post("/advisory/speak")
def speak(form: Speech, owner: Owner, response: Response):
    charge(owner, category="voice", limit=25)
    response.headers["Cache-Control"] = "private, no-store"
    try:
        result = client("polly").synthesize_speech(
            VoiceId="Aditi",
            LanguageCode=form.language + "-IN",
            Engine="standard",
            OutputFormat="mp3",
            TextType="text",
            Text=form.text,
        )
        with closing(result["AudioStream"]) as stream:
            audio = stream.read(2_000_001)
        if not audio or len(audio) > 2_000_000:
            raise ValueError("Invalid speech size")
    except (*AWS_ERRORS, OSError, ValueError, KeyError) as exc:
        raise HTTPException(503, "Speech is unavailable.") from exc
    return {"audio": base64.b64encode(audio).decode("ascii")}
