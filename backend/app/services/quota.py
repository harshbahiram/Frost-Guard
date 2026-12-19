"""Atomic per-owner hourly caps. Fail closed if usage storage is unavailable."""

import os
import time

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import HTTPException

from app.services.alerts import client, encode


def charge(owner, category="chat", limit=40):
    now = int(time.time())
    table = os.getenv("ALERTS_TABLE")
    if not table:
        raise HTTPException(503, "Usage storage unavailable.")
    try:
        client("dynamodb").update_item(
            TableName=table,
            Key=encode({"farmer_id": owner, "sort_key": f"usage#{category}#{now // 3600}"}),
            UpdateExpression="SET expires_at = :expiry ADD calls :one",
            ConditionExpression="attribute_not_exists(calls) OR calls < :limit",
            ExpressionAttributeValues=encode(
                {
                    ":expiry": (now // 3600 + 2) * 3600,
                    ":one": 1,
                    ":limit": limit,
                }
            ),
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise HTTPException(429, "Hourly limit reached. Try again later.") from exc
        raise HTTPException(503, "Usage storage unavailable.") from exc
    except BotoCoreError as exc:
        raise HTTPException(503, "Usage storage unavailable.") from exc
