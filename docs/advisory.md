# Frost Guard farm assistant

The live authenticated POST /advisory/ask endpoint accepts a question of 1–400 characters, language en/hi/mr and up to three earlier questions. It handles simple greetings, common farming topics and curated frost guidance. The API returns the response mode and any verified citations. The chat does not load a stored farm profile. Questions are bounded and obvious private identifiers, unsafe treatment instructions and out-of-scope requests are filtered. These filters are best effort.

General questions use Nova Lite in Sydney independently of the Titan index. General generated answers carry no fabricated references. Frost retrieval selects from localized reviewed sections (backend/app/knowledge/advisories.json). Titan ranks candidates and Nova selects allowed passage IDs. The backend renders the stored passage and source metadata. Missing index, model denial or invalid output falls back to curated content. The UI reports the actual mode. AI answers are informational and may be wrong.

The CLI is for diagnostics and indexing only. From the repo root:

~~~powershell
$env:AWS_PROFILE = "frostguard"
$env:AWS_DEFAULT_REGION = "ap-southeast-2"
python backend/advisor_cli.py --check-bedrock
python backend/advisor_cli.py --build-index
python backend/advisor_cli.py --diagnose
python backend/advisor_cli.py --ask "How can I protect tomatoes from frost?" --bedrock
~~~

Index generation is billable and writes backend/app/knowledge/titan-index.json. It is intentionally not committed. Rebuild after changing source passages. The API uses IAM model permissions and no browser API key. The deployment runbook is docs/production.md.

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
