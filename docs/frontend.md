# Frost Guard real-user portal

Run the repository with real AWS outputs in frontend/.env.local. The development command is a local frontend for the real backend. Sample accounts, synthetic forecasts and simulation controls were removed.

~~~powershell
Set-Location D:\Frost-Guard\frontend
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run dev
~~~

The API's FrontendOrigin must allow http://localhost:5173 during local work. For public deployment use the CloudFront origin. Do not use a public developer server or add wildcard CORS. See docs/production.md for the deployment script.

## Usage

- Create a Cognito account, confirm the email and sign in.
- Enter farm details and choose the language. Select **Use my location** while at the farm, or enter its coordinates manually. This requests the browser position once with permission. It does not track users in the background.
- View the actual 48-hour Open-Meteo forecast and risk windows. An unavailable forecast produces an error and retry, and a cached stale report pauses warnings. Risk is a heuristic, not a measured frost event.
- Edit farm details and preferences in My farm. Pause alerts, choose medium-or-high or high-only warnings, enable stored Polly voice or enable AI prioritization.
- Opt in to email if an AWS SES sender is configured. Browser notifications are optional and work while the website is active. Alerts persist in the private web inbox.
- Ask questions in English, Hindi or Marathi. The microphone uses the browser's speech recognition service when supported. English and Hindi responses offer Polly speech and a device fallback. Marathi needs a matching device voice. A unavailable voice leaves readable text.

Chat sends the latest question plus up to three prior questions, without automatically attaching private coordinates or farmer identity. Warnings retain their factual forecast and curated instructions. Optional Bedrock prioritization only changes the order of those instructions. The UI labels the result. Advice is informational and should be checked locally.

Public frontend environment variables contain the API URL, user pool ID and client ID only. Keep AWS credentials and provider keys out of the browser. 
