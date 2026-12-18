"""Atomic inbox publication. Speech is best effort and never gates the text alert."""

import contextlib
import hashlib
import os
import time
from uuid import uuid4

import boto3
from boto3.dynamodb.types import TypeDeserializer, TypeSerializer
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.engines.advisory import compose
from app.engines.frost import utc_stamp

DAY = 86400
CONFIG = Config(
    connect_timeout=2, read_timeout=5, retries={"total_max_attempts": 2}, signature_version=None
)
AWS_ERRORS = (ClientError, BotoCoreError)


def client(name):
    cfg = CONFIG.merge(Config(signature_version="s3v4")) if name == "s3" else CONFIG
    return boto3.client(name, config=cfg)


def encode(data):
    return {k: TypeSerializer().serialize(v) for k, v in data.items()}


def decode(data):
    return {k: TypeDeserializer().deserialize(v) for k, v in data.items()}


def audio_prefix(owner):
    return "voice/" + hashlib.sha256(owner.encode()).hexdigest() + "/"


def synthesize(owner, alert):
    language = {"hi": "hi-IN", "en": "en-IN"}[alert["language"]]
    stream = client("polly").synthesize_speech(
        VoiceId="Aditi",
        LanguageCode=language,
        Engine="standard",
        OutputFormat="mp3",
        TextType="text",
        Text=alert["speech"],
    )["AudioStream"]
    with contextlib.closing(stream):
        content = stream.read()
    if not content:
        raise ValueError("Empty speech stream")
    key = audio_prefix(owner) + alert["id"] + ".mp3"
    client("s3").put_object(
        Bucket=os.environ["AUDIO_BUCKET"],
        Key=key,
        Body=content,
        ContentType="audio/mpeg",
        CacheControl="private, no-store",
        ServerSideEncryption="AES256",
    )
    return key


def publish(profile, report, *, demo=False, now=None):
    draft = compose(profile, report, demo=demo)
    if not draft:
        return "skipped"
    now = int(time.time()) if now is None else now
    owner = profile.farmer_id
    table = os.environ["ALERTS_TABLE"]
    db = client("dynamodb")
    mode = "test" if demo else "real"
    guard = {
        "farmer_id": owner,
        "sort_key": f"guard#{mode}#{draft['risk']}",
        "expires_at": now + (60 if demo else 12 * 3600),
    }
    uid = uuid4().hex
    key = {"farmer_id": owner, "sort_key": f"inbox#{now:012d}#{uid}"}
    wants_audio = draft["language"] in ("en", "hi")
    record = {
        **key,
        **draft,
        "id": uid,
        "created_at": utc_stamp(now),
        "expires_at": now + 30 * DAY,
        "delivery": "inbox",
        "audio_status": "pending" if wants_audio else "text_only",
    }
    try:
        db.transact_write_items(
            TransactItems=[
                {
                    "Put": {
                        "TableName": table,
                        "Item": encode(guard),
                        "ConditionExpression": (
                            "attribute_not_exists(farmer_id) OR expires_at <= :now"
                        ),
                        "ExpressionAttributeValues": encode({":now": now}),
                    }
                },
                {
                    "Put": {
                        "TableName": table,
                        "Item": encode(record),
                        "ConditionExpression": "attribute_not_exists(farmer_id)",
                    }
                },
            ]
        )
    except ClientError as exc:
        reasons = exc.response.get("CancellationReasons", [])
        if (
            exc.response["Error"]["Code"] == "TransactionCanceledException"
            and reasons
            and reasons[0].get("Code") == "ConditionalCheckFailed"
        ):
            return "duplicate"
        raise
    if not wants_audio:
        return "text_only"
    try:
        audio = synthesize(owner, record)
        status = "ready"
    except (*AWS_ERRORS, KeyError, ValueError, OSError):
        audio = ""
        status = "unavailable"
    db.update_item(
        TableName=table,
        Key=encode(key),
        UpdateExpression="SET audio_status = :status, audio_key = :key",
        ConditionExpression="attribute_exists(farmer_id)",
        ExpressionAttributeValues=encode({":status": status, ":key": audio}),
    )
    return status


def inbox(owner, *, now=None):
    now = int(time.time()) if now is None else now
    result = client("dynamodb").query(
        TableName=os.environ["ALERTS_TABLE"],
        KeyConditionExpression="farmer_id = :me AND begins_with(sort_key, :prefix)",
        ExpressionAttributeValues=encode({":me": owner, ":prefix": "inbox#"}),
        ConsistentRead=True,
        ScanIndexForward=False,
        Limit=20,
    )
    entries = []
    for raw in result["Items"]:
        item = decode(raw)
        if item["expires_at"] <= now:
            continue
        created = int(item.pop("expires_at")) - 30 * DAY
        item.pop("farmer_id")
        item.pop("sort_key")
        key = item.pop("audio_key", None)
        if item["audio_status"] == "pending" and now - created >= 300:
            item["audio_status"] = "unavailable"
        if item["audio_status"] == "ready":
            if now - created >= 7 * DAY:
                item["audio_status"] = "expired"
            elif key == audio_prefix(owner) + item["id"] + ".mp3":
                try:
                    item["audio_url"] = client("s3").generate_presigned_url(
                        "get_object",
                        Params={"Bucket": os.environ["AUDIO_BUCKET"], "Key": key},
                        ExpiresIn=300,
                    )
                except (*AWS_ERRORS, KeyError):
                    item["audio_status"] = "unavailable"
            else:
                item["audio_status"] = "unavailable"
        entries.append(item)
    return entries
