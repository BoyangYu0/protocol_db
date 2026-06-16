from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Optional

from .normalize import infer_theory_experiment, name_key, unique_clean
from .paths import (
    LABEL_REGISTRY_CORRECTED,
    MANUAL_NAME_CORRECTIONS,
    MANUAL_QUESTION_PROFESSOR_CORRECTIONS,
    PROFESSOR_REVIEW_QUEUE,
    SOURCE_LABEL_CORRECTIONS,
    SOURCE_LABEL_REGISTRY,
    ensure_dirs,
)


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def load_manual_corrections() -> dict[str, str]:
    corrections: dict[str, str] = {}
    legacy = _read_json(SOURCE_LABEL_CORRECTIONS, {})
    corrections.update(legacy.get("professors", {}))
    current = _read_json(MANUAL_NAME_CORRECTIONS, {})
    corrections.update(current.get("professors", current))
    return {str(k): str(v) for k, v in corrections.items()}


def load_manual_metadata() -> dict[str, dict[str, Any]]:
    current = _read_json(MANUAL_NAME_CORRECTIONS, {})
    return current.get("professor_metadata", {}) if isinstance(current, dict) else {}


def _base_professor_meta() -> dict[str, dict[str, Any]]:
    meta: dict[str, dict[str, Any]] = {}
    try:
        import yaml

        config = Path("config/professors.yaml")
        if config.exists():
            data = yaml.safe_load(config.read_text(encoding="utf-8")) or {}
            for prof in data.get("professors", []):
                name = prof.get("canonical_name")
                if not name:
                    continue
                fields = unique_clean(prof.get("fields", []))
                meta[name] = {
                    "canonical_name": name,
                    "aliases": unique_clean([name, *prof.get("aliases", [])]),
                    "fields": fields,
                    "theory_experiment": infer_theory_experiment(fields, []),
                    "confidence": 0.85,
                }
    except Exception:
        pass
    return meta


def build_corrected_registry() -> tuple[dict[str, Any], list[dict[str, Any]]]:
    ensure_dirs()
    raw_registry = _read_json(SOURCE_LABEL_REGISTRY, {"professors": [], "fields": [], "experiments": [], "tags": []})
    manual = load_manual_corrections()
    manual_meta = load_manual_metadata()
    meta = _base_professor_meta()
    review: list[dict[str, Any]] = []

    alias_map: dict[str, str] = {}
    for raw, canonical in manual.items():
        alias_map[raw] = canonical
        entry = meta.setdefault(
            canonical,
            {
                "canonical_name": canonical,
                "aliases": [canonical],
                "fields": [],
                "theory_experiment": "unknown",
                "confidence": 0.75,
            },
        )
        entry["aliases"] = unique_clean([*entry.get("aliases", []), raw, canonical])
        if canonical in manual_meta:
            entry.update({k: v for k, v in manual_meta[canonical].items() if k != "aliases"})
            entry["aliases"] = unique_clean([*entry.get("aliases", []), *manual_meta[canonical].get("aliases", [])])

    for raw_name in raw_registry.get("professors", []):
        raw_name = str(raw_name)
        canonical = manual.get(raw_name, raw_name)
        if canonical == "unknown":
            review.append({"raw_name": raw_name, "reason": "unknown professor label", "confidence": "low"})
        elif len(canonical.split()) < 2 and canonical.lower() not in {"unknown"}:
            review.append({"raw_name": raw_name, "suggested_canonical": canonical, "reason": "incomplete name", "confidence": "low"})
        entry = meta.setdefault(
            canonical,
            {
                "canonical_name": canonical,
                "aliases": [canonical],
                "fields": [],
                "theory_experiment": "unknown",
                "confidence": 0.55 if canonical == raw_name else 0.75,
            },
        )
        entry["aliases"] = unique_clean([*entry.get("aliases", []), raw_name, canonical])
        if canonical in manual_meta:
            entry.update({k: v for k, v in manual_meta[canonical].items() if k != "aliases"})
            entry["aliases"] = unique_clean([*entry.get("aliases", []), *manual_meta[canonical].get("aliases", [])])
        alias_map[raw_name] = canonical

    ambiguous: dict[str, set[str]] = {}
    for canonical, entry in meta.items():
        for alias in entry.get("aliases", []):
            ambiguous.setdefault(name_key(alias), set()).add(canonical)
    for alias_key, names in sorted(ambiguous.items()):
        if alias_key and len(names) > 1:
            review.append({"alias_key": alias_key, "candidates": sorted(names), "reason": "ambiguous alias", "confidence": "low"})

    question_corrections = _read_json(MANUAL_QUESTION_PROFESSOR_CORRECTIONS, {}).get("corrections", {})
    for protocol_id, corrections in question_corrections.items():
        for question_id, correction in corrections.items():
            if correction.get("confidence") != "high":
                review.append(
                    {
                        "protocol_id": protocol_id,
                        "question_id": question_id,
                        "candidate": correction.get("canonical_professor"),
                        "reason": correction.get("note", "Low-confidence professor repair."),
                        "confidence": correction.get("confidence", "low"),
                    }
                )

    corrected = {
        "professors": sorted(meta.values(), key=lambda item: item["canonical_name"].casefold()),
        "alias_map": {alias: canonical for alias, canonical in sorted(alias_map.items(), key=lambda item: item[0].casefold())},
        "fields": raw_registry.get("fields", []),
        "experiments": raw_registry.get("experiments", []),
        "tags": raw_registry.get("tags", []),
        "lookup_sources": [
            source
            for entry in meta.values()
            for source in entry.get("lookup_sources", [])
            if isinstance(source, dict)
        ],
        "notes": "Generated from data/label_registry.json plus manual corrections. Low-confidence identities are kept in professor_review_queue.json.",
    }
    LABEL_REGISTRY_CORRECTED.write_text(json.dumps(corrected, indent=2, ensure_ascii=False), encoding="utf-8")
    PROFESSOR_REVIEW_QUEUE.write_text(json.dumps(review, indent=2, ensure_ascii=False), encoding="utf-8")
    if not MANUAL_NAME_CORRECTIONS.exists():
        MANUAL_NAME_CORRECTIONS.write_text(json.dumps({"professors": manual}, indent=2, ensure_ascii=False), encoding="utf-8")
    return corrected, review


class ProfessorRegistry:
    def __init__(self, registry: Optional[dict[str, Any]] = None):
        self.registry = registry or (_read_json(LABEL_REGISTRY_CORRECTED, None) or build_corrected_registry()[0])
        self.alias_map = {name_key(k): v for k, v in self.registry.get("alias_map", {}).items()}
        self.meta = {p["canonical_name"]: p for p in self.registry.get("professors", [])}
        for name in self.meta:
            self.alias_map.setdefault(name_key(name), name)

    def resolve(self, raw_name: Optional[str]) -> str:
        if not raw_name:
            return "unknown"
        return self.alias_map.get(name_key(raw_name), raw_name)

    def professor_meta(self, name: Optional[str]) -> dict[str, Any]:
        canonical = self.resolve(name)
        return self.meta.get(canonical, {"canonical_name": canonical, "aliases": [canonical], "fields": [], "theory_experiment": "unknown", "confidence": 0.5})
