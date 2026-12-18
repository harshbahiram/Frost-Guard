"""Short curated notifications. No user text is interpreted as speech markup."""

from datetime import UTC, datetime, timedelta, timezone

from app.engines.frost import Hour, assess, utc_stamp
from app.schemas.farmer import FarmerProfile

IST = timezone(timedelta(hours=5, minutes=30))
LANGS = ("en", "hi", "mr")
SOURCES = {
    "tomato": "https://extension.usu.edu/yardandgarden/research/tomatoes-in-the-garden",
    "grape": "https://extension.psu.edu/understanding-and-preventing-spring-frost-and-freeze-damage-to-grapes",
    "young": "https://mausam.imd.gov.in/backend/assets/aiwfb_pdf/05cdb2ee6c41415381f0d3e02a8ba9ff.pdf",
    "goat": "https://extension.psu.edu/animals-and-livestock/goats/production-and-management",
    "cattle": "https://extension.umn.edu/agriculture/animals-and-livestock/beef/preparing-your-cattle-for-severe-winter-weather",
}
STEPS = {
    "tomato": (
        "Prepare row covers for young tomatoes.",
        "टमाटर के छोटे पौधों को ढकने की तैयारी करें।",
        "टोमॅटोच्या लहान रोपांसाठी आच्छादन तयार ठेवा.",
    ),
    "grape": (
        "Check temperatures near grape buds in low areas.",
        "निचली जगहों पर अंगूर की कलियों के पास तापमान जाँचें।",
        "सखल भागात द्राक्षांच्या कळ्यांजवळ तापमान तपासा.",
    ),
    "young": (
        "Prepare covers for young plants.",
        "छोटे पौधों को ढकने की तैयारी करें।",
        "लहान रोपांसाठी आच्छादन तयार ठेवा.",
    ),
    "field": (
        "Check the local crop advisory before acting.",
        "स्थानीय कृषि सलाह देखें।",
        "स्थानिक कृषी सल्ला तपासा.",
    ),
    "goat": (
        "Check that goats have dry, ventilated shelter.",
        "बकरियों के लिए सूखा और हवादार आश्रय जाँचें।",
        "शेळ्यांसाठी कोरडा व हवेशीर निवारा तपासा.",
    ),
    "cattle": (
        "Check dry bedding, wind shelter and drinking water for cattle.",
        "मवेशियों के लिए सूखा बिछावन, हवा से बचाव और पीने का पानी जाँचें।",
        "गुरांसाठी कोरडे अंथरूण, वाऱ्यापासून आडोसा व पिण्याचे पाणी तपासा.",
    ),
    "animals": (
        "Check animal shelter and drinking water.",
        "पशुओं का आश्रय और पीने का पानी जाँचें।",
        "जनावरांचा निवारा आणि पिण्याचे पाणी तपासा.",
    ),
}


def advice(profile):
    crops = set(profile.crops)
    animals = set(profile.livestock)
    keys = []
    if crops & {"tomato", "tomatoes", "टमाटर", "टोमॅटो"}:
        keys.append("tomato")
    if crops & {"grape", "grapes", "अंगूर", "द्राक्ष"}:
        keys.append("grape")
    if crops & {
        "banana",
        "papaya",
        "nursery",
        "young plants",
        "केला",
        "केळी",
        "पपीता",
        "पपई",
        "रोपवाटिका",
    }:
        keys.append("young")
    if crops and not keys:
        keys.append("field")
    stock = []
    if animals & {"goat", "goats", "बकरी", "बकरियों", "शेळी", "शेळ्या"}:
        stock.append("goat")
    if animals & {"cattle", "cow", "cows", "गाय", "गुरे"}:
        stock.append("cattle")
    if animals and not stock:
        stock.append("animals")
    return keys, stock


def compose(profile: FarmerProfile, report: dict, *, demo=False) -> dict | None:
    if (
        not profile.consent
        or report.get("stale", True)
        or not report.get("alert_eligible")
        or report.get("risk") not in ("Medium", "High")
    ):
        return None
    window = next((w for w in report["windows"] if w["risk"] == report["risk"]), None)
    if not window:
        return None
    start = datetime.fromisoformat(window["start"]).astimezone(IST)
    end = datetime.fromisoformat(window["end_exclusive"]).astimezone(IST)
    i = LANGS.index(profile.language)
    level = (("High", "अधिक", "जास्त") if window["risk"] == "High" else ("Medium", "मध्यम", "मध्यम"))[
        i
    ]
    title = ("Frost risk", "पाले का खतरा", "दंवाचा धोका")[i] + " · " + level
    if demo:
        title = ("Demo", "डेमो", "नमुना")[i] + " · " + title
    temp = f"{window['min_c']:g}"
    time_range = f"{start:%d/%m %H:%M} – {end:%d/%m %H:%M} IST"
    expected = ("Forecast minimum", "अनुमानित न्यूनतम तापमान", "अंदाजित किमान तापमान")[i]
    crops, animals = advice(profile)
    keys = crops + animals
    actions = [STEPS[k][i] for k in keys]
    brief = " ".join(STEPS[k][i] for k in crops[:1] + animals[:1])
    # Speech stays short and includes the day, local time and a step for each category.
    spoken = (
        f"{title}. On {start:%d %B} at {start:%H:%M} Indian time. "
        f"Forecast minimum {temp} degrees Celsius.",
        f"{title}। {start.day} तारीख को भारतीय समय {start:%H:%M} बजे से। "
        f"अनुमानित न्यूनतम तापमान {temp} डिग्री सेल्सियस।",
        f"{title}. {start.day} तारखेला भारतीय वेळेनुसार {start:%H:%M} पासून. "
        f"अंदाजित किमान तापमान {temp} अंश सेल्सिअस.",
    )[i]
    return {
        "title": title,
        "language": profile.language,
        "risk": window["risk"],
        "message": f"{time_range} · {expected} {temp} °C",
        "actions": actions,
        "speech": spoken + " " + brief,
        "sources": [SOURCES[k] for k in keys if k in SOURCES],
        "start": window["start"],
        "end": window["end_exclusive"],
        "min_c": temp,
        "fetched_at": report["fetched_at"],
        "simulated": demo,
        "rule_version": report["rule_version"],
    }


def simulated_forecast(profile, now: int):
    start = now // 3600 * 3600
    onset = (2 - datetime.fromtimestamp(start, UTC).astimezone(IST).hour) % 24 or 24
    hours = []
    for i in range(48):
        epoch = start + 3600 * i
        local = datetime.fromtimestamp(epoch, UTC).astimezone(IST)
        cold = onset <= i < onset + 4
        hours.append(
            Hour(
                epoch=epoch,
                temperature_c=1 if cold else 12,
                wind_kmh=3,
                cloud_pct=15,
                daylight=6 <= local.hour < 18,
            )
        )
    return {
        **assess(hours, profile.crops),
        "stale": False,
        "alert_eligible": True,
        "fetched_at": utc_stamp(now),
        "data_status": "simulated",
    }
