"""Only the authenticated owner's key is needed. No scans or table-wide reads."""

import os
from datetime import UTC, datetime

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.schemas.farmer import FarmerProfile, FarmerRegistration


class AlreadyRegistered(Exception):
    pass


class StoreUnavailable(Exception):
    pass


def _table():
    name = os.getenv("FARMERS_TABLE")
    if not name:
        raise StoreUnavailable
    config = Config(connect_timeout=2, read_timeout=4, retries={"total_max_attempts": 2})
    return boto3.resource("dynamodb", config=config).Table(name)


def register(owner: str, form: FarmerRegistration) -> FarmerProfile:
    now = datetime.now(UTC)
    record = FarmerProfile(**form.model_dump(), farmer_id=owner, consent_at=now, created_at=now)
    item = record.model_dump()
    for key in ("consent_at", "created_at"):
        item[key] = now.isoformat()
    try:
        _table().put_item(Item=item, ConditionExpression="attribute_not_exists(farmer_id)")
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise AlreadyRegistered from exc
        raise StoreUnavailable from exc
    except BotoCoreError as exc:
        raise StoreUnavailable from exc
    return record


def get_profile(owner: str) -> FarmerProfile | None:
    try:
        item = _table().get_item(Key={"farmer_id": owner}, ConsistentRead=True).get("Item")
    except (BotoCoreError, ClientError) as exc:
        raise StoreUnavailable from exc
    return FarmerProfile.model_validate(item) if item else None


def update_profile(owner: str, form: FarmerRegistration) -> FarmerProfile | None:
    previous = get_profile(owner)
    if previous is None:
        return None
    record = FarmerProfile(
        **form.model_dump(),
        farmer_id=owner,
        created_at=previous.created_at,
        consent_at=previous.consent_at,
    )
    item = record.model_dump()
    for key in ("consent_at", "created_at"):
        item[key] = item[key].isoformat()
    try:
        _table().put_item(Item=item, ConditionExpression="attribute_exists(farmer_id)")
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return None
        raise StoreUnavailable from exc
    except BotoCoreError as exc:
        raise StoreUnavailable from exc
    return record
