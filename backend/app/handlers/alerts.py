"""Scheduled fan-out. The queue carries internal owner keys, never forecast data."""

import json
import logging
import os

import boto3
from pydantic import ValidationError

from app.repositories.farmers import get_profile
from app.services.alerts import publish
from app.services.forecast import forecast

log = logging.getLogger(__name__)
log.setLevel(logging.INFO)


def handler(event, context):
    table = boto3.resource("dynamodb").Table(os.environ["FARMERS_TABLE"])
    queue = os.environ["ALERT_QUEUE_URL"]
    sqs = boto3.client("sqs")
    count = 0
    params = {"ProjectionExpression": "farmer_id", "Limit": 250}
    while True:
        page = table.scan(**params)
        ids = [item["farmer_id"] for item in page["Items"]]
        for i in range(0, len(ids), 10):
            result = sqs.send_message_batch(
                QueueUrl=queue,
                Entries=[
                    {"Id": str(j), "MessageBody": json.dumps({"owner": owner})}
                    for j, owner in enumerate(ids[i : i + 10])
                ],
            )
            if result.get("Failed"):
                raise RuntimeError("Alert enqueue failed")
            count += len(ids[i : i + 10])
        if not page.get("LastEvaluatedKey"):
            break
        params["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    log.info("queued=%d", count)
    return {"queued": count}


def process(event, context):
    failures = []
    for record in event["Records"]:
        try:
            body = json.loads(record["body"])
            profile = get_profile(body["owner"])
            if profile is None or not profile.consent or not profile.alerts_enabled:
                continue
            report = forecast(profile.latitude, profile.longitude, profile.crops)
            status = publish(profile, report)
            log.info("alert_decision=%s risk=%s", status, report["risk"])
        except ValidationError:
            log.warning("alert_decision=invalid_profile")
        except Exception as exc:
            log.warning("alert_failed=%s", type(exc).__name__)
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}
