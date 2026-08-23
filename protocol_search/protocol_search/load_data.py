from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Optional

from pydantic import ValidationError

from .cleanup import merge_nearby_followup_duplicates, regularize_question_structure
from .normalize import compact_text, infer_theory_experiment, unique_clean
from .paths import MANUAL_QUESTION_PROFESSOR_CORRECTIONS, SCHEMA_ISSUES, SOURCE_NORMALIZED_DIR, ensure_dirs
from .professor_registry import ProfessorRegistry, build_corrected_registry
from .recommendations import enrich_recommendations
from .repair import repair_followups
from .schema import FollowUp, ProfessorComment, ProfessorMention, ProtocolRecord, QuestionRecord, StudyRecommendation
from .taxonomy import regularize_question_taxonomy


def _listify(value: Any) -> list[Any]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _coerce_followup(item: Any) -> Optional[FollowUp]:
    if isinstance(item, str):
        text = compact_text(item)
        return FollowUp(text=text) if text else None
    if isinstance(item, dict):
        text = compact_text(item.get("text") or item.get("question_text") or item.get("followup_text"))
        if not text:
            return None
        return FollowUp(**{**item, "text": text, "relation": item.get("relation", "clarification")})
    return None


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def load_question_professor_corrections() -> dict[str, dict[str, dict[str, Any]]]:
    data = _read_json(MANUAL_QUESTION_PROFESSOR_CORRECTIONS, {"corrections": {}})
    return data.get("corrections", {})


def normalize_record(data: dict[str, Any], registry: ProfessorRegistry) -> ProtocolRecord:
    questions: list[QuestionRecord] = []
    protocol_id = compact_text(data.get("protocol_id")) or Path(data.get("source_file", "protocol")).stem
    question_corrections = load_question_professor_corrections().get(protocol_id, {})
    for idx, raw_q in enumerate(_listify(data.get("questions")), start=1):
        if not isinstance(raw_q, dict):
            continue
        qid = compact_text(raw_q.get("question_id")) or f"Q{idx:03d}"
        professor = compact_text(raw_q.get("professor")) or "unknown"
        correction = question_corrections.get(qid, {})
        if correction.get("confidence") == "high" and correction.get("canonical_professor"):
            professor = correction["canonical_professor"]
        canonical = registry.resolve(professor)
        extraction_notes = raw_q.get("extraction_notes")
        if correction:
            note = correction.get("note") or "Professor repaired from original source text."
            extraction_notes = f"{extraction_notes}; {note}" if extraction_notes else note
        followups = [f for f in (_coerce_followup(item) for item in _listify(raw_q.get("followups"))) if f]
        raw_followup_text = [followup.text for followup in followups]
        taxonomy = regularize_question_taxonomy(
            compact_text(raw_q.get("question_text") or raw_q.get("text") or raw_q.get("original_question_text")),
            raw_followup_text,
            unique_clean(raw_q.get("fields", [])),
            unique_clean(raw_q.get("experiments", [])),
            unique_clean(raw_q.get("tags", [])),
            unique_clean(raw_q.get("keywords", [])),
        )
        question = regularize_question_structure(
            QuestionRecord(**{
                **raw_q,
                "question_id": qid,
                "question_text": compact_text(raw_q.get("question_text") or raw_q.get("text") or raw_q.get("original_question_text")),
                "original_question_text": raw_q.get("original_question_text"),
                "followups": followups,
                "professor": professor,
                "canonical_professor": canonical,
                "extraction_notes": extraction_notes,
                "fields": taxonomy["fields"],
                "subfields": taxonomy["subfields"],
                "experiments": unique_clean(raw_q.get("experiments", [])),
                "theory_or_experiment": infer_theory_experiment(
                    [*taxonomy["fields"], *taxonomy["subfields"]],
                    unique_clean(raw_q.get("experiments", [])),
                    raw_q.get("theory_or_experiment"),
                ),
                "tags": taxonomy["tags"],
                "topics": taxonomy["topics"],
                "keywords": unique_clean(raw_q.get("keywords", [])),
                "source_sentences": unique_clean([raw_q.get("original_question_text"), raw_q.get("question_text")]),
            })
        )
        questions.append(question)

    questions, question_id_remap = merge_nearby_followup_duplicates(questions)

    mentions = []
    for raw in _listify(data.get("professor_mentions")):
        if isinstance(raw, dict):
            raw_text = compact_text(raw.get("raw_text") or raw.get("raw") or raw.get("canonical_name"))
            canonical = registry.resolve(raw.get("canonical_name") or raw_text)
            meta = registry.professor_meta(canonical)
            mentions.append(
                ProfessorMention(
                    **{
                        **raw,
                        "raw_text": raw_text,
                        "canonical_name": canonical,
                        "field": ", ".join(meta.get("fields", [])) or None,
                        "subfields": meta.get("fields", []),
                        "theory_experiment": meta.get("theory_experiment", "unknown"),
                        "aliases": meta.get("aliases", []),
                        "original_value": raw.get("canonical_name"),
                    }
                )
            )

    recommendations = [
        StudyRecommendation(
            **{
                **r,
                "related_question_id": question_id_remap.get(r.get("related_question_id"), r.get("related_question_id")),
            }
        )
        for r in _listify(data.get("study_recommendations"))
        if isinstance(r, dict) and compact_text(r.get("recommendation_text"))
    ]
    comments = []
    for idx, raw in enumerate(_listify(data.get("professor_comments")), start=1):
        if not isinstance(raw, dict) or not compact_text(raw.get("comment_text")):
            continue
        professor = compact_text(raw.get("professor")) or "unknown"
        comments.append(
            ProfessorComment(
                **{
                    **raw,
                    "comment_id": raw.get("comment_id") or f"{data.get('protocol_id', 'protocol')}:comment:{idx}",
                    "professor": professor,
                    "canonical_professor": registry.resolve(professor),
                }
            )
        )

    record = ProtocolRecord(
        **{
            **data,
            "protocol_id": compact_text(data.get("protocol_id")) or Path(data.get("source_file", "protocol")).stem,
            "source_file": compact_text(data.get("source_file")) or "",
            "title": data.get("title") or data.get("short_summary") or data.get("protocol_id"),
            "detected_professors": unique_clean(registry.resolve(p) for p in data.get("detected_professors", [])),
            "detected_fields": unique_clean(field for question in questions for field in question.fields),
            "detected_experiments": unique_clean(data.get("detected_experiments", [])),
            "detected_tags": unique_clean(tag for question in questions for tag in question.tags),
            "professor_mentions": mentions,
            "questions": questions,
            "study_recommendations": recommendations,
            "professor_comments": comments,
            "raw_record": data,
        }
    )
    return enrich_recommendations(repair_followups(record))


def load_protocols(normalized_dir: Path = SOURCE_NORMALIZED_DIR) -> tuple[list[ProtocolRecord], list[dict[str, Any]]]:
    ensure_dirs()
    build_corrected_registry()
    registry = ProfessorRegistry()
    protocols: list[ProtocolRecord] = []
    issues: list[dict[str, Any]] = []
    for path in sorted(normalized_dir.glob("*.json")):
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            protocols.append(normalize_record(raw, registry))
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            issues.append({"file": str(path), "error": str(exc)})
    SCHEMA_ISSUES.write_text(json.dumps(issues, indent=2, ensure_ascii=False), encoding="utf-8")
    return protocols, issues


def write_protocol(protocol: ProtocolRecord, normalized_dir: Path = SOURCE_NORMALIZED_DIR) -> Path:
    normalized_dir.mkdir(parents=True, exist_ok=True)
    path = normalized_dir / f"{protocol.protocol_id}.json"
    path.write_text(protocol.model_dump_json(indent=2), encoding="utf-8")
    return path
