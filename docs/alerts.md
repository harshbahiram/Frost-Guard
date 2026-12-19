# Real frost alerts

The hourly EventBridge schedule dispatches profile keys to an encrypted SQS queue. A constrained Lambda consumer reloads each latest profile, checks consent and preferences, fetches real weather and creates a private inbox item only for qualifying forecast windows. DynamoDB guards deduplicate risk levels for twelve hours. SQS retries processing failures, with a dead-letter queue after the configured retry count.

Users can choose minimum risk, notification language, alert pause, stored voice, optional AI priority and email delivery. Nova can rank existing approved instruction indices and cannot introduce new warnings, prescriptions or factual forecast data through that path. An invalid ranking leaves the saved instruction order unchanged.

Polly generates English and Hindi voice clips in private S3; signed audio URLs are short-lived, and Marathi can use supported browser voices. Optional SES email is delivered only to the verified Cognito email address of an opted-in user. Email delivery is best effort; the inbox is committed first. See production.md for sender setup and operational checks. Browser notifications require user permission and a running browser tab.

The API never exposes a simulation endpoint. Old simulated inbox records are filtered out and expire by TTL. Test-only weather fixtures run with isolated test storage.
