"""Send opted-in alert summaries only to the verified Cognito email address."""

import logging
import os

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.services.bedrock_qa import REGION

log = logging.getLogger(__name__)
CONFIG = Config(connect_timeout=2, read_timeout=5, retries={"total_max_attempts": 1})


def deliver(owner, draft):
    sender = os.getenv("ALERT_FROM_EMAIL", "")
    pool = os.getenv("USER_POOL_ID", "")
    if not sender or not pool:
        return "email_unavailable"
    try:
        account = boto3.client("cognito-idp", region_name=REGION, config=CONFIG).admin_get_user(
            UserPoolId=pool,
            Username=owner,
        )
        attrs = {item["Name"]: item["Value"] for item in account["UserAttributes"]}
        if (
            not account.get("Enabled")
            or attrs.get("email_verified") != "true"
            or not attrs.get("email")
        ):
            return "email_unavailable"
        boto3.client("ses", region_name=REGION, config=CONFIG).send_email(
            Source=sender,
            Destination={"ToAddresses": [attrs["email"]]},
            Message={
                "Subject": {"Data": "Frost Guard · " + draft["title"], "Charset": "UTF-8"},
                "Body": {
                    "Text": {
                        "Data": (
                            draft["message"]
                            + "\n\n"
                            + "\n".join(draft["actions"])
                            + "\n\nFrost Guard — manage email preferences in My farm."
                        ),
                        "Charset": "UTF-8",
                    }
                },
            },
        )
        return "email_sent"
    except (BotoCoreError, ClientError, KeyError, ValueError) as exc:
        log.warning("email_delivery_failed=%s", type(exc).__name__)
        return "email_unavailable"
