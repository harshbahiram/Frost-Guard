"""Bedrock prioritizes approved instructions. It cannot modify warning facts or advice text."""

import json
import logging
import os

from app.services import bedrock_qa


def prioritize(profile, report, actions):
    if os.getenv("QA_MODE") != "bedrock":
        return None
    try:
        with bedrock_qa.at_stage("alert_priority"):
            response = bedrock_qa.runtime(timeout=10).converse(
                modelId=bedrock_qa.MODEL,
                system=[
                    {
                        "text": (
                            "Prioritize the provided, approved farm actions for this frost risk. "
                            "Return ONLY a JSON array of all the integer action indices in "
                            "priority order. Never add text or change the guidance."
                        )
                    }
                ],
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "text": json.dumps(
                                    {
                                        "risk": report["risk"],
                                        "minimum_c": report["min_c"],
                                        "language": profile.language,
                                        "actions": [
                                            {"index": i, "text": s} for i, s in enumerate(actions)
                                        ],
                                    },
                                    ensure_ascii=False,
                                )
                            }
                        ],
                    }
                ],
                inferenceConfig={"maxTokens": 80, "temperature": 0.0},
            )
            if response.get("stopReason") != "end_turn":
                raise ValueError("Incomplete response")
            order = json.loads(response["output"]["message"]["content"][0]["text"])
            if (
                not isinstance(order, list)
                or any(type(i) is not int for i in order)
                or sorted(order) != list(range(len(actions)))
            ):
                raise ValueError("Invalid action indices")
            return [actions[i] for i in order]
    except bedrock_qa.AdvisoryFailure as exc:
        logging.getLogger(__name__).warning("alert_ai_fallback=%s", exc)
        return None
