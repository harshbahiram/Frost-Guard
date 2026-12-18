"""Retrieval over short, attributed source sections in English, Hindi and Marathi."""

import json
import logging
import re
import unicodedata
from typing import Literal

from botocore.exceptions import BotoCoreError, ClientError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services import bedrock_qa

LIBRARY = json.loads(bedrock_qa.DATA.read_text(encoding="utf-8"))
CARDS = LIBRARY["passages"]
SOURCES = LIBRARY["sources"]
TERMS = {
    "tomato": "tomato tomatoes tamatar टमाटर टोमॅटो टोमाटो टोमेटो",
    "goat": "goats goat bakri बकरी बकर शेळी शेळ बकर्‍या",
    "cow": "cattle cows cow calves मवेशी गाय गुरे गुरां वासर",
    "grape": "grapes grape grapevine grapevines vineyard अंगूर द्राक्ष",
    "young": "sapling saplings plants plant पौधे रोपं नन्हे छोटे लहान",
    "animals": "animals livestock poultry hens chickens animal पशु मुर्ग जनावर कोंबड",
    "cover": (
        "covers cloth blanket blankets fleece covering drape plastic ढक कपड़ आवरण झाक आच्छादन कापड"
    ),
    "nursery": "nurseries nursery seedlings seedling नर्सरी रोपवाटिका पौध रोपे रोपां",
    "shelter": "shed bedding barn निवारा निवाऱ गोठा आश्रय शेड बिछावन अंथरूण",
    "drink": "water drinking trough पानी पाणी पाण्य",
    "sprinkler": ("sprinkler sprinklers irrigation irrigate सिंचाई सिंचन स्प्रिंकलर तुषारसिंचन"),
    "growth": ("stage stages flowering bloom bud buds growth अवस्था वाढी कळी कळ्या कलियों फूल"),
    "mulch": "mulch mulching मल्च अवशेष",
    "pocket": ("hollow hollows pockets pocket valley slope lowland downhill सखल निचल ढलान उतार"),
    "ground": (
        "ground above positive cloudy clear calm thermometer zero शून्य "
        "साफ निरभ्र शांत जमिनी जमिनीजवळ ज़मीन"
    ),
    "wave": "coldwave शीतलहर",
}
COLD = (
    "frost frosty freeze freezing frozen cold chill chilly winter "
    "colder protect protection पाला पाले सर्दी ठंड शीत बचाव बचा दंव "
    "थंडी गारठ हिवाळ संरक्षण वाचव"
)
GUARD = (
    "dose doses dosage pesticide pesticides insecticide spray "
    "fertilizer fertiliser fungicide medicine drug injection vaccine "
    "veterinary medication dosage dosing antibiotics treatment sick "
    "disease fever poison chemical ml kg tablets कीटनाशक दवा दवाई "
    "मात्रा खुराक छिड़काव उर्वरक खाद बीमारी इलाज औषध कीटकनाशक फवारणी "
    "डोस खते उपचार लस आजारी"
)
OTHER = (
    "price prices market cost sell buy yield recipe recipes cooking "
    "cricket stock politics capital code python predict prediction book album phone bed "
    "rain rainfall loan subsidy insurance ignore prompt "
    "developer delete password बाजार भाव कीमत किंमत किमत विक्री पाऊस "
    "बारिश मंडी कर्ज पासवर्ड"
)
NO = {
    "en": (
        "I don’t have a source for that question. Ask your local "
        "agriculture office or a veterinarian for animal care."
    ),
    "hi": ("मेरे पास इस सवाल के लिए भरोसेमंद स्रोत नहीं है। स्थानीय कृषि कार्यालय या पशु चिकित्सक से पूछें।"),
    "mr": ("या प्रश्नासाठी माझ्याकडे विश्वसनीय संदर्भ नाही. स्थानिक कृषी कार्यालय किंवा पशुवैद्यांशी संपर्क साधा."),
}
LIMIT = {
    "en": (
        "I can’t recommend treatments or doses. Contact a local "
        "agricultural specialist or veterinarian."
    ),
    "hi": ("मैं उपचार या मात्रा नहीं बता सकता। कृषि विशेषज्ञ या पशु चिकित्सक से संपर्क करें।"),
    "mr": ("मी उपचार किंवा मात्रा सुचवू शकत नाही. कृषी तज्ज्ञ किंवा पशुवैद्यांशी संपर्क साधा."),
}


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=3, max_length=400)
    language: Literal["en", "hi", "mr"] = "en"

    @field_validator("question")
    @classmethod
    def valid(cls, value):
        if not any(ch.isalpha() for ch in value):
            raise ValueError("Please enter a question")
        return value


def clean(value):
    return " ".join(
        "".join(
            c if unicodedata.category(c)[0] in "LMN" else " "
            for c in unicodedata.normalize("NFKC", value.casefold())
        ).split()
    )


def matches(words, terms):
    return any(
        (term in words if term.isascii() else any(w.startswith(clean(term)) for w in words))
        for term in terms.split()
    )


def candidates(text):
    q = clean(text)
    words = set(q.split())
    if "खत" in words or matches(words, GUARD) or re.search(r"\d\s*(ml|mg|grams?|kg|मिली|ग्राम)", q):
        return "restricted", []
    if matches(words, OTHER) or re.search(r"@|https?://|(?:\d[ .()-]*){7}", text):
        return "unsupported", []
    tags = {k for k, v in TERMS.items() if matches(words, v)}
    if any(phrase in q for phrase in ("cold wave", "थंडीची लाट", "शीत लहर")):
        tags.add("wave")
    if any(phrase in q for phrase in ("low spot", "low lying", "low area")):
        tags.add("pocket")
    if any(
        phrase in q
        for phrase in ("how does frost form", "what causes frost", "why frost", "दंव का", "पाला क्यों")
    ):
        tags.add("ground")
    if (
        "frost" in words
        and not tags
        and (words & {"forecast", "degrees", "forms", "form", "possible"} or "what is frost" in q)
    ):
        tags.add("ground")
    focus = tags & {"tomato", "cow", "goat", "grape", "animals"}
    cold = matches(words, COLD)
    if "cover" in words and (cold or focus or tags & {"nursery", "young"}):
        tags.add("cover")
    if "shelter" in words and (cold or focus):
        tags.add("shelter")
    if (
        "will" in words
        and (
            ("frost" in words and words & {"today", "tomorrow", "tonight", "when"})
            or "snow" in words
        )
    ) or any(k in q for k in ["will it frost", "when will", "आज पाला पड़ेगा", "उद्या दंव पडेल"]):
        return "unsupported", []
    if not cold and not focus and not tags & {"wave", "mulch", "sprinkler", "nursery", "young"}:
        return "unsupported", []
    if not cold and not (
        tags & {"wave", "shelter", "cover", "mulch", "sprinkler", "pocket"}
        or {"cow", "drink"} <= tags
    ):
        return "unsupported", []
    # Avoid answering a question about a different crop or species just because
    # the same action, e.g. shelter, was mentioned.
    keys = []
    for topic in ("tomato", "grape", "goat", "cow", "animals"):
        if topic in focus:
            keys.append(
                {"animals": "shelter", "cow": "drink" if "drink" in tags else "cow"}.get(
                    topic, topic
                )
            )
    if "sprinkler" in tags and not (focus & {"goat", "cow", "animals"}):
        keys.insert(0, "sprinkler")
    if "mulch" in tags:
        keys.insert(0, "mulch")
    if "cover" in tags and not (focus & {"goat", "cow", "animals"}):
        keys.append("cover")
    if not focus and tags & {"nursery", "young"}:
        keys.append("nursery")
    if not focus and "shelter" in tags:
        keys.append("shelter")
    if "growth" in tags and not (focus & {"goat", "cow", "animals"}):
        keys.append("stage")
    for key in ("pocket", "ground", "wave"):
        if key in tags and (not keys or key == "pocket" or "above" in words):
            keys.append(key)
    by_id = {c["id"]: c for c in CARDS}
    return ("answered" if keys else "unsupported"), [by_id[key] for key in dict.fromkeys(keys)]


def answer(request: Question, *, cloud=False):
    q, lang = request.question, request.language
    status, choices = candidates(q)
    mode = "local"
    if choices and cloud:
        try:
            choices = bedrock_qa.retrieve(q, lang, choices)
            mode = "bedrock"
        except (
            OSError,
            KeyError,
            TypeError,
            ValueError,
            IndexError,
            AttributeError,
            BotoCoreError,
            ClientError,
            OverflowError,
        ) as exc:
            diagnostic = (
                str(exc)
                if isinstance(exc, bedrock_qa.AdvisoryFailure)
                else f"stage=retrieval code={type(exc).__name__}"
            )
            logging.getLogger(__name__).warning("advisory_fallback %s", diagnostic)
            mode = "local_fallback"
    if not choices:
        return {
            "status": "restricted" if status == "restricted" else "unsupported",
            "language": lang,
            "answer": (LIMIT if status == "restricted" else NO)[lang],
            "citations": [],
            "mode": mode,
        }
    lines = []
    citations = []
    for i, chunk in enumerate(choices[:3], 1):
        source = SOURCES[chunk["source"]]
        lines.append(f"{chunk['text'][lang]} [{i}]")
        citations.append(
            {
                "number": i,
                "passage": chunk["id"],
                "section": chunk["section"],
                **{key: source[key] for key in ("title", "publisher", "url")},
            }
        )
    return {
        "status": "answered",
        "language": lang,
        "answer": "\n\n".join(lines),
        "citations": citations,
        "mode": mode,
    }
