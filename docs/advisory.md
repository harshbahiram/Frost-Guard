# Frost Guard | Cited advisory assistant

## Run locally from the repository root

First install the ZIP with the same Python 3.13 virtual environment used for Phase 5.
The browser preview always runs locally, even if QA_MODE is set. Its loopback-only
routes are separate from the production Lambda handler. It makes no AWS calls.

~~~powershell
Set-Location "D:\Frost-Guard"
.\.venv\Scripts\Activate.ps1
$kit = Join-Path $HOME "Downloads\FrostGuard-Advisor.zip"
python "$kit"
python "$kit" --apply
python -m pip check
python -m ruff check backend
python -m ruff format --check backend
python -m pytest backend/tests -q --cov=backend/app --cov-report=term-missing
python backend/advisor_demo.py
~~~

Visit http://127.0.0.1:8766/ and try the four prompts in each language. Stop with Ctrl+C.
Use --port 8767 if needed. The language switch selects an example in the new language.
Choose an example or enter a short question in the selected language. Ask an unrelated
question to see the no-source response. Clicking a citation opens the publisher's site.

## Application interface

POST /advisory/ask expects a Cognito access token. Authorization is handled by
API Gateway and the same owner dependency as the farmer endpoints. The assistant
does not fetch a profile or look up a farm location. No conversation state is stored.
Send a complete, single-turn question with language en, hi or mr. English is the default.
The local preview exposes a separate unprotected route on the loopback interface
with no model access. Never publish the preview server.

~~~json
{"question":"How can I protect tomatoes and goats from frost?","language":"en"}
~~~

- status is answered, unsupported or restricted. Unsupported and restricted responses
  have no citations. Do not add an unrelated link when the answer is unknown.
- answer is plain text. Each paragraph ends with a numbered source reference.
  Render as text, preserving newlines. citations contains number, passage,
  publisher, title, section and url. Links point to the original resource, and
  the section field identifies which part was used.
- mode is local, bedrock or local_fallback. Display the actual mode in demos.
  The local mode is deterministic retrieval, without an LLM. A fallback indicates
  a missing or invalid index, invalid model output, or an AWS error.
- 401 indicates missing valid Cognito claims. 422 indicates invalid input.
  Use /farmers/me/forecast for live weather questions.

## Knowledge and retrieval

The Lambda package includes backend/app/knowledge/advisories.json. It holds
14 independently written summaries of cited source sections in three languages.
Source metadata includes publisher, source title, URL, date consulted and rights.
There is no copied PDF, scraped text corpus or generated bibliography. These
passages are manually selected chunks. To extend them, review the source, add
one unique ID with all three summaries and a source section, update topic
selection and tests, and recreate the optional vector index.

The local engine recognizes topic phrases in English, Hindi and Marathi. It
does not understand every paraphrase. Short ambiguous questions can miss a
relevant passage. Safety filters are best effort. All successful answers draw
only from the curated text. No formula, application rate, disease diagnosis,
medicine recommendation or live forecast is generated. The supplied language
versions and agricultural guidance still require local expert review. Some
references discuss other climates. The cited IMD bulletin is an example of
regional guidance, not a current forecast for the user.

## Optional Sydney Bedrock setup

The code and template default to local mode. No cross-region profile is used.
Model availability for a region does not guarantee your project has invocation
permissions or sufficient credits. Check billing first. These commands can incur
charges. Use the already authenticated frostguard profile in Blank Canvas.
Only the local CLI needs the CRT dependency for AWS console login credentials.

~~~powershell
$env:AWS_PROFILE = "frostguard"
$env:AWS_REGION = "ap-southeast-2"
$env:AWS_DEFAULT_REGION = "ap-southeast-2"
python -m pip install "boto3[crt]>=1.42,<2"
python backend/advisor_demo.py --check-bedrock
~~~

The check sends one synthetic query to Titan and one short prompt to Nova Lite.
If either request fails, use the local preview. Do not create new access keys.
If the check succeeds and you want to enable semantic retrieval, continue.

~~~powershell
python backend/advisor_demo.py --build-index
python backend/advisor_demo.py --ask "How can I protect tomatoes and goats from frost?" --bedrock
~~~

Indexing calls Titan Text Embeddings V2 42 times, once per localized passage.
It saves normalized 256-dimensional vectors under backend/app/knowledge/titan-index.json.
The index is ignored by Git. Rebuild it on any new deployment machine or after a
source change. The index fingerprint must match the exact JSON bytes. Keep
the file local until SAM packages it. Run the following after building the index.

~~~powershell
sam validate --lint -t infrastructure/template.yaml --region ap-southeast-2 --profile frostguard
sam build --use-container -t infrastructure/template.yaml --region ap-southeast-2
Test-Path ".aws-sam\build\FrostGuardFunction\app\knowledge\titan-index.json"
~~~

The last check should be True for a Bedrock deployment. The index is optional for
a local-mode deployment. Select AdvisoryMode=bedrock during deployment only after
this check. No stack deployment is performed by the installer or tests.

For a supported question, the cloud path embeds the question with Titan, ranks
the topic-matched summaries by cosine similarity and sends up to five to Nova
Lite via Converse. Nova selects and orders at most three existing passage IDs.
The server validates that list, then assembles the localized text and citations.
Model output is never rendered directly. A valid empty array means abstention.
Malformed responses revert to the locally selected passages. There is no
free-form translation or model-authored farm advice. The API Lambda has
bedrock:InvokeModel scoped to the two Sydney model ARNs.

The local CLI prints mode bedrock only after the full retrieval and model call
succeed. A cloud request includes the typed question and selected summaries.
Do not submit contact details or personal information. A limited format filter
blocks some obvious identifiers but is not general redaction.

## Reference links

- [Titan Text Embeddings V2 availability](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-titan-text-embeddings-v2.html)
- [Titan request format](https://docs.aws.amazon.com/bedrock/latest/userguide/model-parameters-titan-embed-text.html)
- [Nova Lite availability](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-lite.html)

## Agricultural sources

- [Utah State University Extension — How to Grow Tomatoes in Your Garden](https://extension.usu.edu/yardandgarden/research/tomatoes-in-the-garden)
- [University of Arizona — Frost Protection • AZ 1002](https://extension.arizona.edu/sites/default/files/2024-08/az1002.pdf#page=3)
- [University of Minnesota Extension — Escaping spring frost in the Upper Midwest](https://blog-fruit-vegetable-ipm.extension.umn.edu/2024/03/escaping-spring-frost-in-upper-midwest.html)
- [Maharashtra State Disaster Management Authority — Do’s and Don’ts](https://sdma.maharashtra.gov.in/en/dos-and-donts/)
- [India Meteorological Department — Agromet advisories for cold weather](https://mausam.imd.gov.in/backend/assets/aiwfb_pdf/6eddb60a44893a32714a92495b8fada1.pdf#page=17)
- [India Meteorological Department — FAQ on Cold Wave](https://mausam.imd.gov.in/pdfs/heatcolduser/faq.pdf#page=1)
- [UF/IFAS Extension — Livestock Launchpad • Raising Goats](https://blogs.ifas.ufl.edu/desotoco/2026/02/19/livestock-launchpad-a-beginners-guide-to-raising-goats/)
- [University of Minnesota Extension — Preparing your cattle for severe winter weather](https://extension.umn.edu/agriculture/animals-and-livestock/beef/preparing-your-cattle-for-severe-winter-weather)
- [FAO — Frost protection • Fundamentals, practice and economics, Vol. 1](https://www.fao.org/4/y7223e/y7223e08.htm)
- [University of Illinois Extension — What’s the difference between a frost and a freeze?](https://extension.illinois.edu/blogs/all-about-weather/2024-10-04-whats-difference-between-frost-and-freeze)
