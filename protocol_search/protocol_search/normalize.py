from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable
from typing import Optional


def compact_text(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def slugify(value: str) -> str:
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-zA-Z0-9]+", "_", text.lower()).strip("_")
    return text or "item"


def unique_clean(values: Iterable[object]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for value in values:
        text = compact_text(value)
        if not text:
            continue
        key = text.casefold()
        if key not in seen:
            seen.add(key)
            out.append(text)
    return out


def name_key(value: str) -> str:
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()
    return re.sub(r"\s+", " ", text)


def split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n{2,}", text or "")
    return [compact_text(p) for p in parts if len(compact_text(p)) > 20]


def infer_theory_experiment(fields: Iterable[str], experiments: Iterable[str], existing: Optional[str] = None) -> str:
    value = compact_text(existing).lower()
    if value in {"theory", "experiment", "mixed", "analysis", "software"}:
        return value
    joined = " ".join([*fields, *experiments]).lower()
    theory_terms = ("theory", "qft", "eft", "cosmology", "gravity", "string", "bsm", "higgs mechanism")
    experiment_terms = ("atlas", "cms", "lhcb", "belle", "detector", "reconstruction", "trigger", "calorimetry")
    has_theory = any(term in joined for term in theory_terms)
    has_experiment = any(term in joined for term in experiment_terms)
    if has_theory and has_experiment:
        return "mixed"
    if has_theory:
        return "theory"
    if has_experiment:
        return "experiment"
    if any(term in joined for term in ("statistics", "analysis", "machine learning", "software")):
        return "analysis"
    return "unknown"


def infer_recommendation_category(text: str, fields: Iterable[str] = ()) -> str:
    lower = text.lower()
    field_text = " ".join(fields).lower()
    if any(w in lower for w in ("professor", "examiner", "committee", "christian", "otmar", "buchalla", "kuhr")):
        return "professor-specific preparation"
    if any(w in lower for w in ("atmosphere", "pleasant", "relaxed", "nervous", "drink", "room", "talk", "blackboard")):
        return "defense strategy"
    if any(w in lower for w in ("statistics", "coverage", "fit", "likelihood", "bdt", "machine learning")):
        return "analysis/statistics topic"
    if any(w in lower or w in field_text for w in ("physics", "qcd", "ckm", "higgs", "detector", "cosmology", "astrophysics", "b physics")):
        return "physics topic"
    return "general exam atmosphere"
