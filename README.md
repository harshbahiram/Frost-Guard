<div align="center">

<img src="frontend/public/mark.svg" alt="Frost Guard logo" width="76" />

# Frost Guard

### Predict. Prepare. Protect.

**An AI-powered winter early-warning and agricultural advisory platform built on AWS.**

[![Live application](https://img.shields.io/badge/Live%20application-Visit%20Frost%20Guard-16794b?style=for-the-badge)](https://d2kwfxe24scv3b.cloudfront.net/)
![AWS Winter Hacks 2026](https://img.shields.io/badge/AWS-Winter%20Hacks%202026-FF9900?style=for-the-badge&logo=amazonwebservices&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=flat-square&logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-TypeScript-149ECA?style=flat-square&logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi&logoColor=white)

[Live application](https://d2kwfxe24scv3b.cloudfront.net/) · [How it works](#how-it-works) · [AWS architecture](#aws-architecture) · [Getting started](#getting-started) · [Testing](#testing)

</div>

![Vineyards on a misty winter morning — illustrative Frost Guard hero artwork](frontend/public/valley.webp)

> **What if a farmer could prepare for a dangerous cold night before it arrives?**
>
> Frost Guard brings weather intelligence, crop-aware risk screening, personalized alerts and multilingual agricultural assistance together in one accessible application.

Built by **Harsh Bahiram** for **AWS Winter Hacks 2026**.

## The problem

Farmers invest weeks or months in growing crops, yet sudden winter temperature drops can threaten that effort. A conventional weather forecast tells a farmer how cold it may get, but often leaves important questions unanswered:

- Is this forecast a concern for the crops I grow?
- When might risky conditions occur?
- What practical precautions should I consider?
- How can I receive information in a language I understand without constantly checking a website?

Frost Guard addresses the gap between **weather awareness and actionable farm preparation**. It is designed as decision support, not a calibrated field-frost detector or a substitute for local agricultural expertise.

## The solution

A farmer signs in, saves a farm profile with geographic coordinates and preferences, and receives a location-aware 48-hour forecast. A deterministic risk engine screens forecast conditions against crop-aware rules. The application presents protection guidance, and an event-driven AWS pipeline checks registered farms hourly for qualifying warnings.

Amazon Bedrock supports an interactive farm assistant and can prioritize existing alert actions. Multilingual text and voice features make the guidance more accessible.

| Conventional forecast experience | Frost Guard |
| --- | --- |
| General temperature forecast | Location-specific, crop-aware frost risk screening |
| User repeatedly checks the weather | Scheduled monitoring with personalized alert preferences |
| Information without a next step | Practical agricultural recommendations and cited guidance where available |
| Primarily text-based interaction | Regional-language interface, microphone input and speech playback |
| Separate weather and advice tools | One farm profile, forecast, assistant and alert inbox |

## How it works

1. **Register:** Create a real account and verify the email through Amazon Cognito.
2. **Personalize:** Save farm location (with permission or manual entry), crops, livestock, language and notification preferences.
3. **Assess:** Retrieve hourly weather from Open-Meteo, cache the weather in DynamoDB and compute crop-aware risk for the next 48 hours.
4. **Prepare:** Display low, medium or high risk, forecast windows and relevant protection guidance. Ask the AI assistant follow-up questions.
5. **Monitor:** EventBridge triggers a dispatcher hourly. SQS distributes farm-processing work to Lambda.
6. **Notify:** If real forecast conditions qualify, persist a private alert, deduplicate repeat warnings and optionally deliver speech and email.

## Features

| Capability | Implementation |
| --- | --- |
| Authentication | Amazon Cognito registration, email verification, sign-in and password recovery |
| Farm personalization | Persistent DynamoDB profile; location, crop/livestock preferences and language |
| Weather intelligence | Live Open-Meteo data, hourly 48-hour outlook and cache status |
| Frost-risk engine | Deterministic weather screening, crop-specific risk levels and forecast windows |
| Agricultural assistant | General farm conversations, greetings, curated frost guidance and Bedrock-backed answers |
| Knowledge grounding | Curated agricultural passages, Titan embeddings when indexed, citations where supported |
| Language accessibility | English, Hindi and Marathi interface and alert guidance |
| Voice assistance | Browser microphone input where supported; Amazon Polly for English/Hindi; compatible browser speech for Marathi |
| Alert inbox | Private notification history and refresh while the dashboard is active |
| Browser alerts | Desktop notifications with browser permission and an active website tab |
| Email alerts | Optional Amazon SES delivery to verified, opted-in account addresses |
| Alert customization | Minimum risk, alert pause, voice, email and AI guidance prioritization |
| Automated processing | Hourly EventBridge schedule, SQS, bounded Lambda concurrency, retries and a dead-letter queue |

**Current boundaries:** This release does not implement WhatsApp, SMS or true background Web Push when the website is closed. Email sending requires SES configuration and account permissions. Geographic coverage depends on weather provider availability.

## AWS architecture

The frontend and backend are deployed in separate CloudFormation stacks. The regional workload runs in **Asia Pacific (Sydney), `ap-southeast-2`**; CloudFront provides global HTTPS delivery.

```mermaid
flowchart TB
    Farmer(["Farmer · Web browser"])
    Farmer --> CF["Amazon CloudFront"]
    CF --> Site["Private S3 · React frontend"]
    Farmer <-->|Sign-in / tokens| Cog["Amazon Cognito"]
    Farmer -->|Bearer JWT| API["API Gateway HTTP API"]
    Cog -.->|JWT validation| API
    API --> App["AWS Lambda · FastAPI / Mangum"]
    App --> DB[("Amazon DynamoDB")]
    App --> Weather["Open-Meteo · Weather API"]
    App --> AI["Amazon Bedrock · Nova Lite / Titan"]
    App --> Polly["Amazon Polly"]
    App <--> Audio[("Private S3 · Voice audio")]

    EB["Amazon EventBridge Scheduler<br/>Every hour"] --> Dispatch["Lambda · Alert dispatcher"]
    Dispatch -->|Read farm keys| DB
    Dispatch --> Queue["Amazon SQS"]
    Queue --> Worker["Lambda · Alert processor"]
    Queue -.->|Repeated failures| DLQ["Dead-letter queue"]
    Worker --> DB
    Worker --> Weather
    Worker --> AI
    Worker --> Polly
    Worker --> Audio
    Worker --> SES["Amazon SES · Optional email"]
    SES --> Farmer
    DLQ -.-> CW["CloudWatch alarm"]
```

### Why AWS?

AWS is part of the application's core workflow, not simply its hosting provider.

| AWS service | Role in Frost Guard |
| --- | --- |
| **Amazon Cognito** | Identity management, email verification and authenticated session tokens |
| **Amazon API Gateway** | HTTPS API routing, JWT authorizer, CORS and request throttling |
| **AWS Lambda** | Executes FastAPI requests, scheduled dispatch and queue-driven alert processing |
| **Amazon DynamoDB** | Farm profiles, weather cache, user alerts, deduplication records and usage quotas |
| **Amazon Bedrock** | Nova Lite conversational inference and constrained alert prioritization; Titan Text Embeddings V2 for indexed source retrieval |
| **Amazon EventBridge Scheduler** | Triggers farm monitoring every hour |
| **Amazon SQS** | Decouples dispatch from processing and supports retries and dead-letter handling |
| **Amazon Polly** | Generates English and Hindi audio guidance |
| **Amazon SES** | Sends optional warning emails to verified, opted-in users |
| **Amazon S3** | Private website origin and short-lived stored alert audio |
| **Amazon CloudFront** | Distributes the React application over HTTPS |
| **Amazon CloudWatch** | Worker logs and dead-letter queue monitoring |
| **AWS SAM / CloudFormation** | Reproducible infrastructure deployment |
| **AWS Secrets Manager** | Optional storage of a paid weather-provider API key |

### The AI layer

Frost Guard separates the risk decision from generative advice:

- **Risk assessment:** Deterministic rules calculate forecast-based risk; the language model does not invent meteorological readings or decide whether to publish a warning.
- **Grounded frost guidance:** The advisory engine can retrieve relevant curated agricultural passages using Titan embeddings and generate answers with source references using Nova Lite.
- **General farming chat:** Nova Lite answers broader questions, while local greetings and supported fallback responses preserve limited functionality when inference is unavailable. General AI answers are not all source-grounded.
- **Personalized actions:** Optional AI prioritization ranks existing approved protection actions rather than introducing arbitrary new actions into alerts.

The application exposes advisory response modes so a local fallback is not mistaken for a successful live Bedrock response.

### Reliability by design

- Cached forecast data reduces repeated requests to the weather provider.
- SQS decouples hourly dispatch from processing and allows bounded concurrency.
- DynamoDB conditional writes deduplicate same-risk warnings for 12 hours.
- Text alerts are committed before optional voice and email delivery.
- Per-user AI and speech quotas reduce abuse and unnecessary inference calls.
- An SQS dead-letter queue and CloudWatch alarm support operational troubleshooting.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, CSS, Lucide, AWS Amplify Auth |
| Backend | Python 3.13, FastAPI, Pydantic, Mangum, Boto3 |
| AI | Amazon Bedrock, Nova Lite, Titan Text Embeddings V2, curated agricultural knowledge |
| Weather | Open-Meteo hourly forecasts |
| Data | Amazon DynamoDB, Amazon S3 |
| Authentication | Amazon Cognito and JWT |
| Infrastructure | AWS SAM, CloudFormation, API Gateway, Lambda, EventBridge, SQS, CloudFront |
| Accessibility | English/Hindi/Marathi localization, Web Speech APIs, Amazon Polly |
| Testing | pytest, Node.js native test runner, TypeScript build checks |

## Live deployment

**[Launch Frost Guard](https://d2kwfxe24scv3b.cloudfront.net/)**

The live application is hosted on Amazon CloudFront with a private S3 origin and uses real Cognito authentication and the deployed Lambda API. User-specific features require registration and a saved farm profile. Notifications depend on actual weather conditions and configured preferences.

## Getting started

### Prerequisites

- Windows PowerShell (the provided deployment script targets Windows)
- Python 3.13 and pip
- Node.js 24 recommended and npm (supports the project's Vite version and native TypeScript test runner)
- AWS CLI, AWS SAM CLI and an authorized AWS profile for deployment
- Access to the required regional AWS services, including the selected Bedrock models if cloud advisory is enabled

### 1. Set up Python

From the repository root:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements-dev.txt
```

### 2. Configure the frontend

```powershell
Set-Location frontend
npm ci
Copy-Item .env.example .env.local
```

Fill in `frontend/.env.local` with the outputs of an AWS backend deployment:

```dotenv
VITE_API_URL=https://<api-id>.execute-api.ap-southeast-2.amazonaws.com
VITE_USER_POOL_ID=<cognito-user-pool-id>
VITE_USER_POOL_CLIENT_ID=<cognito-user-pool-client-id>
```

These are frontend configuration identifiers, not private AWS credentials. Never expose AWS access keys, secret tokens or paid weather API keys in Vite variables.

### 3. Run the frontend

While inside the frontend directory:

```powershell
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Without a valid AWS configuration, the frontend shows a service-configuration notice rather than fabricated forecasts or accounts. The backend must allow this exact local origin; deploy with `-Local` for local frontend development. Switching the origin on a shared stack may temporarily prevent the public frontend from accessing its API.

## AWS deployment

From the repository root, with the intended AWS CLI session active:

```powershell
aws sts get-caller-identity --profile frostguard --region ap-southeast-2

powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\deploy-production.ps1 `
  -Profile frostguard `
  -Stack frost-guard
```

The script:

1. Runs backend tests and prepares or diagnoses the advisory index.
2. Deploys or updates the CloudFront/S3 hosting stack.
3. Builds and deploys the SAM application stack after changeset confirmation.
4. Writes the backend output identifiers into `frontend/.env.local`.
5. Checks the API health endpoint.
6. Runs frontend tests, builds the site, uploads assets and invalidates CloudFront entry points.

Use the original backend stack name for upgrades. Review changesets for unexpected resource replacement, especially Cognito and DynamoDB. The deployment creates billable AWS resources; monitor credits, budgets and usage.

### Deployment options

Pass these options to the same script when needed:

| Option | Purpose |
| --- | --- |
| `-Local` | Skip public hosting deployment and configure backend CORS for localhost |
| `-NoSchedule` | Pause hourly alert dispatch |
| `-UseContainer` | Build SAM dependencies in a container |
| `-WeatherKeySecret "frostguard/open-meteo"` | Use a Secrets Manager entry containing a licensed weather-provider API key |
| `-AlertFromEmail "alerts@example.com"` | Configure a verified SES sender for optional frost notifications |
| `-CognitoEmailSourceArn "<verified-ses-identity-arn>"` | Optionally configure Cognito's own email sender |

SES requires a verified sending identity in Sydney; sandbox accounts also restrict recipient delivery. Cognito verification mail and frost-warning email delivery are separate paths. The default public Open-Meteo endpoint is intended for eligible non-commercial use; commercial operation requires suitable weather-provider terms and configuration.

See [production deployment and operations](docs/production.md) for detailed setup and troubleshooting.

### Backend configuration

The SAM template supplies Lambda environment settings:

| Variable | Purpose |
| --- | --- |
| `FARMERS_TABLE` | Persistent farmer profiles |
| `FORECAST_CACHE_TABLE` | Weather forecast cache |
| `ALERTS_TABLE` | Alert history, deduplication and quota records |
| `ALERT_QUEUE_URL` | Notification-dispatch queue |
| `AUDIO_BUCKET` | Private alert audio storage |
| `OPEN_METEO_API_KEY` | Optional licensed weather-provider key (server only) |
| `QA_MODE` | `local` or `bedrock` advisory mode |
| `ALERT_FROM_EMAIL` | Optional verified SES sender |
| `USER_POOL_ID` | Cognito pool used by the alert processor |

## API overview

Protected endpoints use a Cognito bearer JWT and derive the farmer identity from the authenticated subject.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/` | Application information |
| GET | `/health` | Basic API process health |
| POST | `/farmers/me` | Register the authenticated farm profile |
| GET | `/farmers/me` | Read the authenticated profile |
| PUT | `/farmers/me` | Update farm details and notification preferences |
| GET | `/farmers/me/forecast` | 48-hour forecast and frost-risk assessment |
| GET | `/farmers/me/alerts` | Read private alert history |
| POST | `/advisory/ask` | Ask a farming question |
| POST | `/advisory/speak` | Generate bounded English/Hindi speech as base64-encoded MP3 |

FastAPI exposes `/docs` when running directly; the production HTTP API only exposes routes configured in the SAM template.

## Testing

### Backend

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest backend\tests -q
```

### Frontend

```powershell
Set-Location frontend
npm ci
npm test
npm run build
```

The test suite exercises application logic with isolated test data; it is not evidence of delivery during real-world frost. The deployment script checks tests before uploading the updated application.

### Integration verification

The project build includes a deployed HTTPS frontend, and manual testing covered registration, email verification, sign-in, saving a farm profile, location-based weather, profile persistence, AI chat, voice interaction and repeated sign-in.

Before treating this as a broad production service, verify cross-account isolation, permissions, mobile accessibility, billing, SES delivery to eligible recipients and an automated alert during a genuine qualifying weather event. A healthy scheduler or successful isolated email check does not prove end-to-end warning delivery.

Avoid creating fake frost alerts in the live database. Demonstrate real weather, actual monitoring logs and genuine features.

## Project structure

```text
backend/
  app/
    api/           FastAPI routers
    engines/       Frost-risk, farm conversation and advisory logic
    handlers/      Scheduled and SQS-driven Lambda handlers
    knowledge/     Curated agricultural knowledge
    repositories/  DynamoDB profile persistence
    schemas/       Pydantic request and profile models
    services/      Weather, alerts, Bedrock, quotas and email services
    main.py        FastAPI entry point and Mangum adapter
  tests/           Backend tests
  advisor_cli.py   Advisory index and Bedrock diagnostics
frontend/
  public/          Application logo and visual assets
  src/
    main.tsx       Application shell and navigation
    forms.tsx      Authentication and farm profile settings
    forecast.tsx   Weather and crop views
    chat.tsx       AI farming assistant
    inbox.tsx      Private alert inbox
  tests/           Frontend tests
infrastructure/
  template.yaml    AWS SAM backend, authentication and alert stack
  hosting.yaml     S3 and CloudFront hosting stack
scripts/
  deploy-production.ps1
docs/              Deployment and subsystem documentation
```

## Security and privacy

- Cognito JWT authorization protects all farmer and advisory API routes.
- Data access is scoped to the authenticated Cognito subject rather than a user-supplied account ID.
- Private S3 buckets and short-lived signed URLs protect stored voice audio.
- Saved alert audio has a seven-day storage lifecycle; alert history expires logically after 30 days, with asynchronous physical deletion.
- Notification recipients are obtained from verified user identities and email alerts require opt-in.
- User-specific API responses disable inappropriate caching where configured.
- AI and speech requests are bounded by application quotas.
- The browser requests location, microphone and notification permissions as needed.

A full independent security review, self-service account/data deletion workflow and published operator privacy/contact process remain necessary before broad real-user rollout.

## Impact and future direction

Frost Guard aims to help farmers make earlier, more informed winter preparation decisions, particularly when generic weather information is not enough or text-only guidance is difficult to access. The project has not yet established measured crop-loss reductions through field trials.

Next steps:

- True background Web Push and opt-in WhatsApp communication.
- More local crop varieties, growth stages and regional languages.
- Field-sensor integration and validation against observed temperatures.
- Wider farmer usability testing, operational hardening and privacy controls.

## Documentation

- [Weather and risk engine](docs/forecast.md)
- [Agricultural advisory and knowledge retrieval](docs/advisory.md)
- [Event-driven alerts](docs/alerts.md)
- [Frontend](docs/frontend.md)
- [Production deployment and operations](docs/production.md)

## Acknowledgements and AI disclosure

Built for [AWS Winter Hacks 2026](https://www.wemakedevs.org/aws/winter) by **Harsh Bahiram**.

ChatGPT and GitHub Copilot were used to assist with project planning, code generation, debugging, testing and documentation. The repository's curated advisory data includes publisher/source links; weather data is provided by [Open-Meteo](https://open-meteo.com/). The hero illustration was generated with AI. Third-party tools and assets remain subject to their respective terms.

## Disclaimer

Frost Guard is a working hackathon application with an experimental forecast-based frost-risk screening engine. Forecast uncertainty, field microclimates and model limitations affect accuracy. It does not confirm frost or plant damage, guarantee crop protection, or replace local agricultural or veterinary expertise. Farmers should verify actual field conditions before taking action.

---

<div align="center">

**Technology cannot stop winter. It can help farmers prepare for it.**

[Explore the live application](https://d2kwfxe24scv3b.cloudfront.net/) · Built with AWS

</div>
