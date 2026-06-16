from __future__ import annotations

import re

from .normalize import compact_text, infer_recommendation_category, split_sentences, unique_clean
from .paths import source_path
from .schema import ProtocolRecord, StudyRecommendation


ADVICE_PATTERNS = re.compile(
    r"\b(prepare|study|read|look up|look at|review|skim|bring|check|practice|use|browse|reread|refresh|inspect|attend|talk to|know|have some idea|think about)\b",
    re.IGNORECASE,
)

LOW_INFORMATION_PATTERNS = re.compile(
    r"\b("
    r"good luck|best regards|i can recommend (the )?(panel|committee|examiner combination|members|all my examiners)|"
    r"recommend (the )?(panel|committee|examiner combination) without reservation|"
    r"was very satisfied with the exam|everyone was very nice|very pleasant atmosphere|"
    r"not complete|no guarantee|i do not remember|i don't remember|"
    r"i had read|i read it|i think i|i was stuck|i was expecting|"
    r"chair:|first round|second round|question round|"
    r"prepare it|practice giving it"
    r"|use a few books in addition"
    r")\b",
    re.IGNORECASE,
)

QUESTION_FRAGMENT_PATTERNS = re.compile(
    r"^\s*([A-ZÄÖÜ][\wÄÖÜäöüß.-]+:|[-*]+|\d+\)|\*{2,}|={2,}|->)\s*",
    re.IGNORECASE,
)

ACTION_START_PATTERNS = re.compile(
    r"^\s*(prepare|study|read|review|look up|look at|check|practice|use|browse|skim|bring|reread|refresh|inspect|attend|talk to|know|have some idea|think about)\b",
    re.IGNORECASE,
)

CATEGORY_LABELS = {
    "physics topic": "Physics Topics",
    "analysis/statistics topic": "Analysis and Statistics",
    "defense strategy": "Defense Strategy",
    "professor-specific preparation": "Professor-Specific Preparation",
    "general exam atmosphere": "General Exam Atmosphere",
}

TERM_REPLACEMENTS = {
    "pdg": "PDG",
    "qcd": "QCD",
    "ckm": "CKM",
    "cmb": "CMB",
    "bsm": "BSM",
    "bdt": "BDT",
    "atlas": "ATLAS",
    "cms": "CMS",
    "lhcb": "LHCb",
    "belle ii": "Belle II",
    "duennweber": "Dünnweber",
    "faessler": "Fässler",
    "ensslin": "Enßlin",
}


def clean_recommendation_text(text: str) -> str:
    cleaned = compact_text(text)
    cleaned = re.sub(r"^\s*(preparation|summary|study notes)\s*:\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = QUESTION_FRAGMENT_PATTERNS.sub("", cleaned).strip()
    cleaned = re.sub(r"\s*->\s*", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -;")
    for raw, replacement in TERM_REPLACEMENTS.items():
        cleaned = re.sub(rf"\b{re.escape(raw)}\b", replacement, cleaned, flags=re.IGNORECASE)
    if cleaned:
        cleaned = re.sub(r"^The last (\d+)", r"Read the last \1", cleaned, flags=re.IGNORECASE)
        cleaned = cleaned[0].upper() + cleaned[1:]
    return cleaned


def is_informative_recommendation(text: str, confidence: float = 0.5) -> bool:
    cleaned = clean_recommendation_text(text)
    words = re.findall(r"\b\w+\b", cleaned)
    if len(words) < 6:
        return False
    if LOW_INFORMATION_PATTERNS.search(cleaned):
        return False
    if cleaned.count("?") > 0 and not ACTION_START_PATTERNS.search(cleaned):
        return False
    if confidence < 0.6 and not ACTION_START_PATTERNS.search(cleaned):
        return False
    if re.match(r"^[A-ZÄÖÜ][\wÄÖÜäöüß.-]+:\s*-", text or ""):
        return False
    return True


def readable_category(category: str) -> str:
    return CATEGORY_LABELS.get(category, category.replace("_", " ").replace("-", " ").title())


def readable_terms(values: list[str]) -> str:
    terms = []
    for value in unique_clean(values):
        term = value.replace("-", " ").replace("_", " ").strip()
        for raw, replacement in TERM_REPLACEMENTS.items():
            term = re.sub(rf"\b{re.escape(raw)}\b", replacement, term, flags=re.IGNORECASE)
        if term and term.upper() not in {"ATLAS", "CMS", "QCD", "CKM", "CMB", "BSM", "PDG"}:
            term = term[:1].upper() + term[1:]
        terms.append(term)
    return ", ".join(terms)


def recategorize_recommendation(text: str, current_category: str, fields: list[str]) -> str:
    lower = text.lower()
    field_text = " ".join(fields).lower()
    if any(term in lower for term in ("examiner", "professor", "buchalla", "kuhr", "dünnweber", "fässler", "otmar", "zohm", "if choosing")):
        return "professor-specific preparation"
    if re.search(r"\b(coverage|confidence belts?|likelihood|fits?|statistics|bdt|machine learning|pyhf)\b", lower):
        return "analysis/statistics topic"
    if any(
        term in lower or term in field_text
        for term in (
            "qcd",
            "ckm",
            "cmb",
            "higgs",
            "standard model",
            "b physics",
            "cosmology",
            "astrophysics",
            "detector",
            "atlas",
            "cms",
            "lhcb",
            "belle",
            "dark matter",
            "gravitational",
            "particle physics",
            "flavor physics",
            "neutrino",
            "cp violation",
        )
    ):
        return "physics topic"
    if any(
        term in lower
        for term in (
            "talk",
            "blackboard",
            "whiteboard",
            "markers",
            "room",
            "breakfast",
            "drink",
            "laptop",
            "microphone",
            "practice",
            "rehearse",
            "preliminary discussion",
            "take notes",
            "start preparing early",
            "committee",
        )
    ):
        return "defense strategy"
    return current_category or infer_recommendation_category(text, fields)


def extract_advice_like_sentences(protocol: ProtocolRecord) -> list[StudyRecommendation]:
    existing = {compact_text(r.recommendation_text).casefold() for r in protocol.study_recommendations}
    extracted: list[StudyRecommendation] = []
    for sentence in split_sentences(protocol.english_text or protocol.original_text):
        if not ADVICE_PATTERNS.search(sentence):
            continue
        cleaned = clean_recommendation_text(sentence)
        if not is_informative_recommendation(cleaned, confidence=0.45):
            continue
        key = compact_text(sentence).casefold()
        if key in existing:
            continue
        extracted.append(
            StudyRecommendation(
                recommendation_id=f"{protocol.protocol_id}:heuristic:{len(extracted)+1}",
                recommendation_text=cleaned,
                category=infer_recommendation_category(cleaned, protocol.detected_fields),
                related_fields=protocol.detected_fields,
                related_experiments=protocol.detected_experiments,
                related_tags=protocol.detected_tags,
                source_context=sentence,
                confidence=0.45,
            )
        )
    return extracted


def enrich_recommendations(protocol: ProtocolRecord) -> ProtocolRecord:
    enriched: list[StudyRecommendation] = []
    for idx, rec in enumerate(protocol.study_recommendations, start=1):
        original_text = rec.recommendation_text
        cleaned = clean_recommendation_text(original_text)
        if not is_informative_recommendation(cleaned, rec.confidence):
            continue
        if not rec.recommendation_id:
            rec.recommendation_id = f"{protocol.protocol_id}:rec:{idx}"
        rec.category = recategorize_recommendation(
            cleaned,
            rec.category or infer_recommendation_category(cleaned, rec.related_fields or protocol.detected_fields),
            rec.related_fields or protocol.detected_fields,
        )
        rec.recommendation_text = cleaned
        if rec.source_context and rec.source_context != original_text:
            rec.source_context = compact_text(rec.source_context)
        elif original_text != cleaned:
            rec.source_context = original_text
        enriched.append(rec)
    deduped: list[StudyRecommendation] = []
    seen: set[str] = set()
    for rec in [*enriched, *extract_advice_like_sentences(protocol)]:
        key = rec.recommendation_text.casefold()
        if key in seen:
            continue
        seen.add(key)
        deduped.append(rec)
    protocol.study_recommendations = deduped
    return protocol


def aggregate_recommendations(protocols: list[ProtocolRecord]) -> dict[str, list[dict[str, str]]]:
    grouped: dict[str, list[dict[str, str]]] = {}
    for protocol in protocols:
        for rec in protocol.study_recommendations:
            category = rec.category or infer_recommendation_category(rec.recommendation_text, rec.related_fields)
            grouped.setdefault(category, []).append(
                {
                    "protocol_id": protocol.protocol_id,
                    "source_file": protocol.source_file,
                    "source_path": str(source_path(protocol.source_file)) if source_path(protocol.source_file) else protocol.source_file,
                    "recommendation": rec.recommendation_text,
                    "category_label": readable_category(category),
                    "topic": rec.source_or_topic or readable_terms([*rec.related_fields, *rec.related_tags][:4]),
                    "original_text": rec.source_context or rec.recommendation_text,
                    "confidence": str(rec.confidence),
                }
            )
    return grouped
