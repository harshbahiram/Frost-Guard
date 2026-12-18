# Frost Guard · Phase 7

The React portal runs against two separate environments. The development server starts a loopback-only FastAPI demo with fictional weather. The deployed application requires Cognito and the protected Sydney API.

## Windows development

Use the repo root, the existing Python 3.13 environment and Node 24. Keep the ZIP in Downloads. No extraction is needed.

~~~powershell
Set-Location D:\Frost-Guard
$zip = Join-Path $HOME 'Downloads\FrostGuard-Frontend.zip'
$py = (Resolve-Path .\.venv\Scripts\python.exe).Path
& $py $zip
if ($LASTEXITCODE -ne 0) { throw 'Check the installer preview.' }
& $py $zip --apply
if ($LASTEXITCODE -ne 0) { throw 'Check installation.' }
& $py -m pytest backend/tests -q
if ($LASTEXITCODE -ne 0) { throw 'Check the backend tests.' }
Set-Location frontend
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Check npm ci.' }
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Check the frontend tests.' }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Check the frontend build.' }
npm.cmd run dev
~~~

Open http://localhost:5173 and stop with Ctrl+C. The launcher uses port 8767 for Python. Keep both ports free. If Python libraries are missing, run the following in the repo root.

~~~powershell
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
~~~

The installer previews every path, compares the Phase 6 SAM template, backs up changed files in the temp directory and skips identical files. It stops on conflicting content. It leaves the Bedrock index, credentials, local environment files and Git history untouched. No deployment is performed.

## One-minute walkthrough

1. Choose **Open sample farm**. Inspect the chart by clicking, dragging or using the arrow keys on the slider. All times use India Standard Time.
2. Choose **Simulate cold wave**. The next overnight minimum becomes 1 °C, the sensitive crops show high risk and the simulated inbox gets an alert. The fictional profile uses grape, tomato and goat.
3. Choose **View alerts**. Try **Listen** if a matching voice is available on the device. Text remains available. Browser speech can use a network voice depending on the device.
4. Choose **Ask**. Try the tomato and goat suggestion. Open citations. Try a pesticide dosage request and verify the restricted response. The knowledge base covers frost precautions. It cannot diagnose a pest or select a treatment.
5. Switch languages and ask again. The language selector changes the interface and new questions. Existing alerts stay in the registered language. To test a Marathi alert, exit, choose Marathi and open the sample again.
6. Exit and choose **Create a farm** to try the consent and location form. Use fictional details. The demo stores the current farm in page memory only. A refresh or exit clears it. Resetting the weather clears the demo alert.

The demo calls the actual Python assess, compose and local answer functions. Its synthetic temperature curve ignores coordinates. It does not contact Cognito, DynamoDB, Open-Meteo, Polly or Bedrock. Only the local development server exposes the demo. The dist build requires AWS settings. The local sample never grants API access.

## Sydney integration

The updated SAM template adds a FrontendOrigin parameter for HTTP API CORS. After a separate deployment, set it to the exact browser origin without a final slash. The default is http://localhost:5173. For a hosted build set the actual HTTPS origin instead. Only one origin is configured at a time. The Lambda routes still verify the access token subject.

Copy frontend/.env.example to frontend/.env.local and populate the three public outputs from the deployed Sydney stack. Restart development or rebuild after changes.

| Frontend variable | Stack output or value |
| --- | --- |
| VITE_API_URL | ApiUrl |
| VITE_USER_POOL_ID | UserPoolId |
| VITE_USER_POOL_CLIENT_ID | UserPoolClientId |
| VITE_DEMO_ADMIN_SUB | Optional public subject for showing the simulation button to the configured demo admin |

All VITE variables are public. Never enter passwords, tokens, client secrets or AWS keys here. The optional subject only controls button visibility. The server checks DemoAdminSub independently. In the cloud a simulation creates a labeled inbox entry for that account and leaves real weather unchanged. The scheduled alert worker defaults to disabled. A user must sign in to view web alerts. Device push, SMS and calls are outside this build.

After deployment, register with a test email, confirm the code, sign in, consent and save one farm. There is no profile edit route. Confirm the profile persists after signing out and back in. Verify a second account cannot see the first inbox. The inbox refreshes every minute while visible. Weather refreshes every 30 minutes and on return to the tab. Forecast risk is experimental. Verify local conditions before acting.

The voice player refreshes a signed URL for ready cloud audio and attempts device speech if needed. Marathi uses device speech or text. The Q&A displays the exact server mode. The sample always uses local. A live Bedrock check requires the indexed backend, AdvisoryMode set to bedrock and an eligible question with returned mode bedrock. A local_fallback response does not establish successful inference.

## Code map

| Path | Purpose |
| --- | --- |
| frontend/src/main.tsx | Page navigation, sessions, loading, refresh and simulation |
| frontend/src/api.ts | Sydney configuration and authenticated requests |
| frontend/src/forms.tsx | Email signup, verification, sign-in, reset and farm consent |
| frontend/src/forecast.tsx | Risk summary, interactive chart, crop ratings and windows |
| frontend/src/inbox.tsx | Voice, alerts, questions and source links |
| frontend/src/model.ts and words.ts | Shared types, helpers and language labels |
| frontend/scripts/dev.mjs | Local Vite and Python launcher |
| backend/portal_demo.py | Loopback fixtures, separate from the production app |
| infrastructure/template.yaml | API Gateway origin for the browser |
