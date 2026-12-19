# Deploy Frost Guard for real users

This release removes demo endpoints, sample weather and test-account configuration. Authentication is handled by Cognito and existing profile and inbox keys are preserved. The deployment script targets Sydney. Use the AWS account that owns your existing stack and check the change set for unexpected resource replacements.

## Windows deployment

Prerequisites: an active AWS CLI profile, AWS SAM CLI, Python 3.13 virtual environment with backend/requirements-dev.txt, Node and npm. The public host uses CloudFront, a global service managed through a Sydney CloudFormation stack. Hackathon accounts can restrict some AWS services; actual permissions must be verified in your account.

~~~powershell
Set-Location D:\Frost-Guard
aws sts get-caller-identity --profile frostguard --region ap-southeast-2
aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --profile frostguard --region ap-southeast-2
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\deploy-production.ps1 -Profile frostguard -Stack frost-guard
~~~

Set -Stack to the actual existing **backend** stack name. The separate hosting stack is named <stack>-web. The script uses the existing Environment value to preserve the API Lambda name. It checks tests and tries the Titan index, creates HTTPS hosting, sets API CORS to that web origin, enables Bedrock and the hourly worker, builds and deploys the backend and uploads the frontend. Review the SAM changeset. AWS charges are possible. Creating a new stack creates a new pool and tables, so use the original name for upgrades. Existing demo alert history is excluded from the inbox and expires normally.

For local testing with real AWS first, pass -Local (sets CORS to http://localhost:5173 and skips public hosting). Pass -NoSchedule to explicitly pause hourly processing. Run the public command after testing to switch the origin. If SAM cannot locate the installed Python 3.13 runtime, start Docker and pass -UseContainer. Existing public deployment can be rerun to update code. A stale or missing Titan index is reported separately; rebuild it as described below.

## Required account configuration before opening broadly

- **Email**. The default Cognito sender is limited. Verify a sender identity in SES in Sydney and request production email access before sending to arbitrary recipients. Supply -AlertFromEmail and -CognitoEmailSourceArn to the script. Verified email is retrieved from Cognito, never entered as an arbitrary alert destination. Only opted-in profiles receive email. SES accepted delivery is not a guarantee of arrival. Email failures do not remove web alerts. See https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html and https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html.
- **Weather**. The default Open-Meteo endpoint is for eligible non-commercial use and has quotas. For commercial or higher-volume use purchase a suitable plan at https://open-meteo.com/en/pricing. Store the paid key as a plain secret value in AWS Secrets Manager in Sydney (use console, do not commit or paste the key into commands), and pass -WeatherKeySecret <secret-name>. Deployment reads the current secret version into Lambda environment configuration. Redeploy after rotation. Existing public weather attribution stays visible.
- **AWS spend and monitoring**. Set a budget and alarm notifications for the account. The stack automatically creates an SQS dead-letter alarm; attach your operations alarm actions and check Lambda errors, throttles, DLQ depth and forecast failures. API gateway throttles at 20 requests/s (burst 40); AI chat is capped at 40 requests per account/hour, speech at 25/hour. These are launch defaults, not a spend guarantee. The hourly dispatcher queues farms in batches; the processor concurrency is bounded to five. Load test and adjust capacity before high-volume rollout.
- **Privacy operations**. The UI describes the data flow and lets users edit their profile, stop alerts and email. Inbox data is logically expired at 30 days; stored MP3 audio has a 7-day lifecycle. DynamoDB TTL and S3 lifecycle physical deletion is asynchronous. Farmer profiles remain stored; a complete self-service deletion workflow and a published operator contact/data request process still need to be added before a broad public launch. Do not present the privacy summary as a jurisdiction-specific legal compliance certification.
- **Safety**. Weather-based risk is experimental, and generated guidance may be incomplete. Do not market this as a guaranteed crop protection or veterinary system. Local field conditions and expert advice are essential.

## Real-user acceptance checks

1. Check the CloudFront URL printed by the script and HTTPS. Create your own real test account, receive and enter the verification code, sign in, and save a farm after consent. Sign out and sign back in. Confirm the profile persists in DynamoDB.
2. Allow location access while at the farm. Confirm the coordinates and real local forecast. Change a notification preference and language. Refresh and verify persistence.
3. Try greetings and a broad question such as "Why rotate wheat with chickpeas?" Verify the response is labeled Bedrock general AI guidance. A curated answer or local fallback does not prove inference worked.
4. Try English/Hindi Polly playback and supported browser microphone and Marathi speech. Deny microphone/location permission and verify the typed/manual paths.
5. Verify a second account cannot read or edit the first account's profile or inbox. Attempt the removed /admin/simulate route and confirm it does not exist. No fake frost event is published. Check hourly schedule, queue and worker logs. Real warning delivery requires qualifying weather and enabled preferences.
6. After configuring SES, opt in with a verified recipient and verify actual delivery when a real weather warning is issued. Do not send test spam or manufacture weather events in the live database.

If live inference falls back, from the repo root run:
~~~powershell
$env:AWS_PROFILE = 'frostguard'
$env:AWS_DEFAULT_REGION = 'ap-southeast-2'
python backend/advisor_cli.py --check-bedrock
python backend/advisor_cli.py --diagnose
~~~
If index is missing or stale, build via python backend/advisor_cli.py --build-index, then redeploy. It sends a bounded set of curated passages to Titan. Broad AI questions use Nova independently. Never share credentials, auth tokens or personal profile records when troubleshooting.

## Rollback

Installer backs up local changed files and deletes only recognized old demo files. Restore originals from the printed backup if needed. CloudFormation manages backend rollback on a failed change set. Keep the original hosting distribution and backend stack. To pause new notification processing, redeploy using -NoSchedule. The site bucket retains old hashed assets to avoid broken cached pages. Never delete the backend stack to fix a deployment error.
