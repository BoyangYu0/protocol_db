from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from openai import OpenAI
from pydantic import BaseModel, Field, ConfigDict
from rapidfuzz import fuzz, process

from protocol_db.schema import StudyRecommendation, ProfessorComment

# ---------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------

load_dotenv()
client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])

MODEL = "gpt-5.4-mini"

REGISTRY_PATH = Path("data/label_registry.json")


# ---------------------------------------------------------------------
# Structured output classes
# ---------------------------------------------------------------------

class FollowUp(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(description="A follow-up question or clarification.")
    relation: str = Field(
        description="How this follow-up relates to the main question, e.g. clarification, challenge, extension."
    )


class ExtractedQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question_id: str = Field(description="Sequential ID such as Q001, Q002.")
    question_text: str = Field(description="Question translated into English.")
    original_question_text: str = Field(
        description="Original wording if available. If original is English, same as question_text."
    )

    followups: list[FollowUp] = Field(default_factory=list)

    professor: str = Field(
        description="Professor or examiner asking the question. Use 'unknown' if unclear."
    )

    fields: list[str] = Field(
        default_factory=list,
        description="Broad scientific or technical fields, e.g. flavor physics, detector physics, statistics."
    )

    experiments: list[str] = Field(
        default_factory=list,
        description="Relevant experiments or collaborations, e.g. Belle II, ATLAS, LHCb. Can be empty."
    )

    theory_or_experiment: Literal[
        "theory",
        "experiment",
        "analysis",
        "software",
        "statistics",
        "machine learning",
        "general physics",
        "career / subjective",
        "unknown",
    ]

    question_type: Literal[
        "conceptual",
        "technical",
        "derivation",
        "interpretation",
        "strategy",
        "critique",
        "subjective",
        "administrative",
        "unknown",
    ]

    tags: list[str] = Field(
        default_factory=list,
        description="Specific searchable tags. Prefer short lowercase kebab-case tags."
    )

    keywords: list[str] = Field(
        default_factory=list,
        description="Free search keywords, usually 3-10 items."
    )

    answer_hint: str = Field(
        description="Short hint for how a future candidate could answer. Do not over-elaborate."
    )

    confidence: float = Field(ge=0.0, le=1.0)


class ProtocolProcessingResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    original_language: str = Field(description="ISO-like language code: en, de, zh, etc.")
    english_text: str = Field(description="Full protocol translated into English.")

    short_summary: str = Field(description="Short English summary of the protocol.")
    questions: list[ExtractedQuestion]
    
    study_recommendations: list[StudyRecommendation] = Field(default_factory=list)
    professor_comments: list[ProfessorComment] = Field(default_factory=list)

    detected_professors: list[str] = Field(default_factory=list)
    detected_fields: list[str] = Field(default_factory=list)
    detected_experiments: list[str] = Field(default_factory=list)
    detected_tags: list[str] = Field(default_factory=list)


class LabelRegistry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    professors: list[str] = Field(default_factory=list)
    fields: list[str] = Field(default_factory=list)
    experiments: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------
# Label registry
# ---------------------------------------------------------------------

def load_registry(path: Path = REGISTRY_PATH) -> LabelRegistry:
    if not path.exists():
        registry = LabelRegistry(
            professors=[
                "Thomas Kuhr",
                "Christian Kiesling",
                "Lukas Heinrich",
                "Torsten Enßlin",
                "unknown",
            ],
            fields=[
                "flavor physics",
                "detector physics",
                "statistics",
                "machine learning",
                "quantum field theory",
                "cosmology",
                "software",
                "analysis strategy",
                "general physics",
            ],
            experiments=[
                "Belle II",
                "Belle",
                "CMS",
                "LHCb",
                "ATLAS",
                "LHC",
                "SuperKEKB",
                "general HEP",
                "unknown",
            ],
            tags=[
                "upper-limit",
                "CLs",
                "BDT",
                "FEI",
                "CKM",
                "FCNC",
                "systematics",
                "sideband",
                "likelihood-fit",
                "new-physics",
                "standard-model",
                "cosmology",
                "detector",
                "statistics",
                "machine-learning",
                "analysis-strategy",
                "subjective-question",
            ],
        )
        save_registry(registry, path)
        return registry

    return LabelRegistry.model_validate_json(path.read_text(encoding="utf-8"))


def save_registry(registry: LabelRegistry, path: Path = REGISTRY_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        registry.model_dump_json(indent=2),
        encoding="utf-8",
    )


# ---------------------------------------------------------------------
# Label normalization
# ---------------------------------------------------------------------

def canonicalize_tag(text: str) -> str:
    text = text.strip()
    text = text.replace("_", "-")
    text = re.sub(r"\s+", "-", text)
    text = re.sub(r"[^A-Za-z0-9+\-.]", "", text)
    return text.lower()


def normalize_human_label(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip())


def find_similar_label(
    label: str,
    existing: list[str],
    threshold: int = 88,
) -> str | None:
    """
    Return the closest existing label if similarity is high enough.
    Otherwise return None.
    """
    if not label or not existing:
        return None

    match = process.extractOne(
        label,
        existing,
        scorer=fuzz.WRatio,
    )

    if match is None:
        return None

    matched_label, score, _ = match
    if score >= threshold:
        return matched_label

    return None


def update_label_list(
    proposed: list[str],
    existing: list[str],
    *,
    is_tag: bool = False,
    threshold: int = 88,
) -> tuple[list[str], list[str]]:
    """
    Returns:
      normalized_labels_for_current_protocol,
      updated_global_label_list
    """
    updated = list(existing)
    normalized_for_protocol: list[str] = []

    for raw_label in proposed:
        if raw_label is None:
            continue

        label = canonicalize_tag(raw_label) if is_tag else normalize_human_label(raw_label)

        if not label:
            continue

        similar = find_similar_label(label, updated, threshold=threshold)

        if similar is not None:
            normalized_for_protocol.append(similar)
        else:
            updated.append(label)
            normalized_for_protocol.append(label)

    # Preserve order but remove duplicates
    normalized_for_protocol = list(dict.fromkeys(normalized_for_protocol))
    updated = list(dict.fromkeys(updated))

    return normalized_for_protocol, updated


def normalize_result_with_registry(
    result: ProtocolProcessingResult,
    registry: LabelRegistry,
) -> tuple[ProtocolProcessingResult, LabelRegistry]:
    """
    Dynamically reuse existing labels when similar, otherwise append new ones.
    """

    # Top-level detected labels
    result.detected_professors, registry.professors = update_label_list(
        result.detected_professors,
        registry.professors,
        threshold=90,
    )
    result.detected_fields, registry.fields = update_label_list(
        result.detected_fields,
        registry.fields,
        threshold=88,
    )
    result.detected_experiments, registry.experiments = update_label_list(
        result.detected_experiments,
        registry.experiments,
        threshold=88,
    )
    result.detected_tags, registry.tags = update_label_list(
        result.detected_tags,
        registry.tags,
        is_tag=True,
        threshold=88,
    )

    # Per-question labels
    for q in result.questions:
        profs, registry.professors = update_label_list(
            [q.professor],
            registry.professors,
            threshold=90,
        )
        q.professor = profs[0] if profs else "unknown"

        q.fields, registry.fields = update_label_list(
            q.fields,
            registry.fields,
            threshold=88,
        )
        q.experiments, registry.experiments = update_label_list(
            q.experiments,
            registry.experiments,
            threshold=88,
        )
        q.tags, registry.tags = update_label_list(
            q.tags,
            registry.tags,
            is_tag=True,
            threshold=88,
        )

        q.keywords = [canonicalize_tag(k) for k in q.keywords if k.strip()]
        q.keywords = list(dict.fromkeys(q.keywords))

    return result, registry


# ---------------------------------------------------------------------
# Prompt construction
# ---------------------------------------------------------------------

def build_protocol_processing_prompt(
    *,
    protocol_id: str,
    source_file: str,
    original_text: str,
    registry: LabelRegistry,
) -> list[dict[str, str]]:
    system_prompt = """
You process PhD defense protocols from high-energy physics chairs.

You must produce a structured English representation of the protocol.

Main tasks:
1. Detect the original language.
2. Translate the complete protocol into English if needed.
3. Preserve scientific meaning, names, equations, acronyms, and experiment names.
4. Extract all examiner/professor questions.
5. Split multi-part questions into discrete question entries when they test distinct concepts.
6. Attach follow-up questions to the relevant main question.
7. Generate labels for professors, fields, experiments, tags, and keywords.

Important rules:
- Do not invent facts that are not supported by the protocol.
- If the examiner/professor is unclear, use "unknown".
- If a question is only implied narratively, extract it only if the meaning is clear.
- Preserve original question wording in original_question_text when available.
- question_text must always be English.
- english_text must contain the full protocol in English, not only extracted questions.
- Tags should be concise and searchable, preferably lowercase kebab-case.
- Fields and experiments are allowed to grow beyond the known lists.
- However, when a semantically similar existing label exists, prefer the existing label.
- Use "confidence" to represent confidence in extraction and attribution.
- Return only the requested structured object.

Also extract two additional types of information:

A. Study recommendations
Extract any recommended books, papers, lecture notes, review topics, courses, web pages, exercises, or preparation advice.
These should go into study_recommendations.
Do not invent sources. If a source is only vaguely described, preserve the vague wording.

B. Professor comments
Extract subjective comments about professors or examiners, including question style, personality, strictness, friendliness, typical topics, interaction style, or exam strategy.
These should go into professor_comments.
Mark them as subjective. Do not treat them as objective facts.
If the professor is unclear, use "unknown".

Keep questions, study recommendations, and professor comments separate.
""".strip()

    user_prompt = f"""
Protocol metadata:
- protocol_id: {protocol_id}
- source_file: {source_file}

Existing professor labels:
{json.dumps(registry.professors, ensure_ascii=False, indent=2)}

Existing field labels:
{json.dumps(registry.fields, ensure_ascii=False, indent=2)}

Existing experiment labels:
{json.dumps(registry.experiments, ensure_ascii=False, indent=2)}

Existing tag labels:
{json.dumps(registry.tags, ensure_ascii=False, indent=2)}

Protocol text:
<<<BEGIN_PROTOCOL_TEXT
{original_text}
END_PROTOCOL_TEXT>>>
""".strip()

    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]


# ---------------------------------------------------------------------
# Main function replacing translate_to_english_placeholder
# ---------------------------------------------------------------------

def process_openai(
    text: str,
    lang: str,
    *,
    protocol_id: str = "unknown_protocol",
    source_file: str = "unknown_source",
    registry_path: Path = REGISTRY_PATH,
) -> ProtocolProcessingResult:
    """
    Replacement for the old placeholder.

    Despite the old name, this does more than translation:
    - translates full protocol to English,
    - extracts questions/followups,
    - generates labels,
    - normalizes labels against a persistent dynamic registry,
    - updates data/label_registry.json.

    Return:
        ProtocolProcessingResult

    In your ingestion script, use:
        result = translate_to_english_placeholder(...)
        english_text = result.english_text
        questions = result.questions
    """

    registry = load_registry(registry_path)

    messages = build_protocol_processing_prompt(
        protocol_id=protocol_id,
        source_file=source_file,
        original_text=text,
        registry=registry,
    )

    response = client.responses.parse(
        model=MODEL,
        input=messages,
        text_format=ProtocolProcessingResult,
    )

    result = response.output_parsed

    # Prefer externally detected language if supplied and credible.
    if lang and lang != "unknown":
        result.original_language = lang

    result, registry = normalize_result_with_registry(result, registry)
    save_registry(registry, registry_path)

    return result