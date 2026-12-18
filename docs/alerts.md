# Frost Guard alert delivery

## Test locally

Use the Phase 4 checkout and the active Python 3.13 environment. The ZIP is an
executable Python archive. Preview it before applying. If the installer detects a
custom SAM template it stops before making changes. Compare against the two
templates in the archive before merging it manually.

~~~powershell
Set-Location "D:\Frost-Guard"
.\.venv\Scripts\Activate.ps1
$kit = Join-Path $HOME 'Downloads\FrostGuard-Alerts.zip'
python "$kit"
python "$kit" --apply
python -m pip install -r backend/requirements-dev.txt
python -m pip check
python -m ruff check backend
python -m ruff format --check backend
python -m pytest backend/tests -q --cov=backend/app --cov-report=term-missing
python backend/alert_demo.py
~~~

Open http://127.0.0.1:8765/ on the same laptop. Switch languages, press Listen,
and test a notification. The local server has only sample data. It uses the actual
risk and advisory rules with a fictional tomato farm with goats, isolated from
Cognito, AWS and real accounts. The preview uses browser speech where available.
Desktop notifications are optional. The preview always displays an in-page banner.
Press Ctrl+C to stop. For a port conflict, use python backend/alert_demo.py --port 8766.

~~~powershell
sam validate --lint -t infrastructure/template.yaml --region ap-southeast-2 --profile frostguard
sam build --use-container -t infrastructure/template.yaml --region ap-southeast-2
~~~

Docker Desktop in Linux container mode is needed for the container build. Neither
command deploys the stack.

## Cloud integration

- AlertWorker uses EventBridge Scheduler every hour when AlertScheduleState is ENABLED.
  It is DISABLED by default to avoid accidental usage. Its 300-second execution
  limit and sequential paginated scan are for a small pilot. Monitor its duration.
  Queue individual farmers and distribute work before scaling.
- Each consented profile is evaluated using the cached or live 48-hour forecast.
  A missing, stale, invalid or Low report does not generate a new alert.
  Medium and High are eligible. The card describes the first window of the highest
  severity and uses that window's minimum. Display time is India Standard Time.
  A warning lead time of 12 hours is a goal, not guaranteed.
- A DynamoDB transaction writes the inbox card and a rolling suppression record
  together. Suppression is per account and severity for 12 hours. Escalation can
  publish immediately. A second distinct episode at the same severity during the
  period is also suppressed. Demo records have a separate 60-second guard.
- Inbox publication is the delivery channel. Publication does not establish that
  a person read or heard the warning. Scheduled runs log severity, data status,
  temperature and outcome without logging contact details, credentials or audio URLs.
- Aditi reads English and Hindi using Polly standard synthesis. Marathi is text
  only in AWS. The preview can use Marathi if that device has the voice. S3
  audio is private and encrypted. MP3 objects expire after seven days and links
  last up to five minutes. Reload the inbox to refresh a link. A voice or upload
  failure leaves text intact. The API treats pending audio older than five minutes
  as unavailable. This version does not regenerate failed audio in the background.
- GET /farmers/me/alerts requires the Cognito access token. The response has an
  alerts list ordered newest first, up to 20 records from the last 30 days.
  Render title, message, actions, fetched_at, risk, simulated, sources and
  audio_status. If audio_url exists, expose it to an audio element on demand.
  Do not log, persist or forward signed URLs. Show a demo badge for simulated
  data and a timestamp for historical entries. Suppress outdated warnings.
- POST /admin/simulate accepts no account ID. The signed-in user must match
  DemoAdminSub, a single dedicated Cognito subject configured at deployment,
  and must have a profile. An empty parameter disables the route. It injects
  a high window for that account only. There is no reusable demo bypass.
- web/alerts/inbox.js exports watchInbox for the upcoming authenticated app.
  Serve /farmers/me/alerts through the same origin. Supply getAccessToken as
  an async callback and onChange and onError as functions. Call the returned
  cleanup function on sign-out or unmount. Polling runs once per minute while
  the page remains open. Request Notification permission through a user gesture
  before opting in to desktop alerts. Closed-browser push, SMS and email are
  outside this implementation. The standalone preview uses only fixture data.

## Deployment acceptance checks

Check billing limits and use only test profiles. Initially leave the schedule off.
Set DemoAdminSub to a dedicated tester and sign in as that user. Register a
fictional Hindi profile. Call POST /admin/simulate then GET /farmers/me/alerts.
Confirm a demo label, crop and livestock actions, playable Hindi audio and that a
repeat request within a minute is suppressed. Another account should receive
403 for simulation and see only its own inbox. Repeat with an English tester
after changing the demo subject. Verify Marathi text-only behavior. Check speech
duration and translations with speakers before sharing the demo. Test the
worker on a pilot list and review logs before enabling scheduled processing.
Cloud resources and Polly usage may incur charges.

## Guidance and limitations

The rules and localized wording are prototypes for Indian farms. They have not
been field calibrated or reviewed by a local agronomist or veterinarian. They
do not recommend pesticide or medication doses. Unknown categories receive
general guidance. Users should check local agricultural advisories.

- [Tomato row covers, Utah State University Extension](https://extension.usu.edu/yardandgarden/research/tomatoes-in-the-garden)
- [Grapevine frost, Penn State Extension](https://extension.psu.edu/understanding-and-preventing-spring-frost-and-freeze-damage-to-grapes)
- [Cold weather advisories, India Meteorological Department](https://mausam.imd.gov.in/backend/assets/aiwfb_pdf/05cdb2ee6c41415381f0d3e02a8ba9ff.pdf)
- [Goat shelter, Penn State Extension](https://extension.psu.edu/animals-and-livestock/goats/production-and-management)
- [Winter cattle care, University of Minnesota Extension](https://extension.umn.edu/agriculture/animals-and-livestock/beef/preparing-your-cattle-for-severe-winter-weather)
- [Weather data by Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with Frost Guard risk calculations. Preserve this attribution in the live UI.
- [Amazon Polly voices](https://docs.aws.amazon.com/polly/latest/dg/available-voices.html)
- [AWS SAM ScheduleV2](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-property-function-schedulev2.html)
