"""Local advisory preview. Bedrock is opt-in, and no farmer identity is loaded."""

import argparse
import json

from botocore.exceptions import BotoCoreError, ClientError

from app.engines.qa import Question, answer
from app.services import bedrock_qa


def run():
    parser = argparse.ArgumentParser()
    commands = parser.add_mutually_exclusive_group(required=True)
    commands.add_argument(
        "--build-index", action="store_true", help="Billable. Build 42 Sydney Titan embeddings."
    )
    commands.add_argument(
        "--check-bedrock",
        action="store_true",
        help="Billable. Test one Titan request and one Nova call with a synthetic question.",
    )
    commands.add_argument(
        "--diagnose", action="store_true", help="Offline check of all index vectors"
    )
    commands.add_argument("--ask", help="One question, local by default")
    parser.add_argument("--language", choices=["en", "hi", "mr"], default="en")
    parser.add_argument("--bedrock", action="store_true", help="Use a prebuilt index with --ask")
    args = parser.parse_args()
    if args.bedrock and not args.ask:
        parser.error("--bedrock requires --ask")
    if args.diagnose:
        index = bedrock_qa.check_index()
        count = sum(len(v) for v in index["vectors"].values())
        print(f"stage=index code=OK vectors={count} dimensions={bedrock_qa.DIM}")
    elif args.build_index:
        print("Indexed", bedrock_qa.build_index(), "localized passages.")
    elif args.check_bedrock:
        client = bedrock_qa.runtime()
        vector = bedrock_qa.embed(client, "How can I protect tomatoes from frost?")
        print("Titan dimensions:", len(vector))
        result = client.converse(
            modelId=bedrock_qa.MODEL,
            messages=[{"role": "user", "content": [{"text": "Reply with OK only."}]}],
            inferenceConfig={"maxTokens": 12, "temperature": 0.0},
        )
        if not result["output"]["message"]["content"][0]["text"].strip():
            raise ValueError("Nova returned empty text")
        print("Nova Lite responded in Sydney.")
    elif args.ask:
        output = answer(Question(question=args.ask, language=args.language), cloud=args.bedrock)
        print(json.dumps(output, ensure_ascii=False, indent=2))
        if args.bedrock and output["mode"] == "local_fallback":
            raise SystemExit("See the advisory_fallback stage and code above.")
        if args.bedrock and output["mode"] == "local":
            raise SystemExit("Local filter handled the question before Bedrock.")


if __name__ == "__main__":
    try:
        run()
    except bedrock_qa.AdvisoryFailure as exc:
        raise SystemExit(f"{exc}") from None
    except ClientError as exc:
        raise SystemExit(
            f"AWS error: {exc.response['Error']['Code']}. Check Sydney model access."
        ) from None
    except BotoCoreError as exc:
        raise SystemExit(
            f"AWS SDK error: {type(exc).__name__}. Check login and boto3[crt]."
        ) from None
