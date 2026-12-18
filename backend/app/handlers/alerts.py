"""Hourly pilot worker. Never trust event input as an account ID or a simulated forecast."""

import logging
import os
from collections import Counter

import boto3
from pydantic import ValidationError

from app.schemas.farmer import FarmerProfile
from app.services.alerts import AWS_ERRORS, publish
from app.services.forecast import ForecastUnavailable, forecast

log = logging.getLogger(__name__)
log.setLevel(logging.INFO)


def handler(event, context):
    table = boto3.resource("dynamodb").Table(os.environ["FARMERS_TABLE"])
    counts = Counter()
    options = {"Limit": 25}
    while True:
        page = table.scan(**options)
        for item in page["Items"]:
            try:
                if item.get("consent") is not True:
                    counts["no_consent"] += 1
                    continue
                profile = FarmerProfile.model_validate(item)
                report = forecast(profile.latitude, profile.longitude, profile.crops)
                result = publish(profile, report)
                counts[result] += 1
                log.info(
                    "decision=%s risk=%s status=%s min_c=%s rule=%s",
                    result,
                    report["risk"],
                    report["data_status"],
                    report["min_c"],
                    report["rule_version"],
                )
            except (ForecastUnavailable, ValidationError, *AWS_ERRORS) as exc:
                counts["failed"] += 1
                log.warning("decision=failed type=%s", type(exc).__name__)
        if not page.get("LastEvaluatedKey"):
            break
        options["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    log.info("alert_summary=%s", dict(counts))
    return dict(counts)
