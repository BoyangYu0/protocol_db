from __future__ import annotations

from typing import Optional, Dict, List, Literal
from pydantic import BaseModel, Field, ConfigDict


# ------------------------------------------------------------------
# Professor mention in raw text
# ------------------------------------------------------------------

class ProfessorMention(BaseModel):
    model_config = ConfigDict(extra="forbid")

    raw_text: str
    canonical_name: str
    confidence: float = Field(ge=0.0, le=1.0)

    method: Optional[str] = None

    start_char: Optional[int] = None
    end_char: Optional[int] = None


# ------------------------------------------------------------------
# Follow-up question
# ------------------------------------------------------------------

class FollowUp(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str
    relation: str = "clarification"


# ------------------------------------------------------------------
# Question entry
# ------------------------------------------------------------------

class QuestionRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question_id: str

    question_text: str
    original_question_text: Optional[str] = None

    followups: List[FollowUp] = Field(default_factory=list)

    professor: str = "unknown"

    fields: List[str] = Field(default_factory=list)
    experiments: List[str] = Field(default_factory=list)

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
    ] = "unknown"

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
    ] = "unknown"

    tags: List[str] = Field(default_factory=list)
    keywords: List[str] = Field(default_factory=list)

    answer_hint: Optional[str] = None

    confidence: float = Field(
        default=0.5,
        ge=0.0,
        le=1.0,
    )

    source_start: Optional[int] = None
    source_end: Optional[int] = None

class StudyRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recommendation_text: str
    source_or_topic: Optional[str] = None

    related_fields: List[str] = Field(default_factory=list)
    related_experiments: List[str] = Field(default_factory=list)
    related_tags: List[str] = Field(default_factory=list)

    source_context: Optional[str] = None
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)


class ProfessorComment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    professor: str = "unknown"
    comment_text: str

    sentiment: Literal[
        "positive",
        "neutral",
        "negative",
        "mixed",
        "unknown",
    ] = "unknown"

    comment_type: Literal[
        "question_style",
        "personality",
        "accessibility",
        "exam_strategy",
        "expertise",
        "interaction",
        "other",
    ] = "other"

    is_subjective: bool = True
    source_context: Optional[str] = None
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    
def to_professor_mentions(
    mentions: list[dict],
) -> list[ProfessorMention]:
    """
    Convert ProfessorNormalizer output into ProfessorMention objects.

    Expected normalizer input examples:

    {
        "raw": "Buchalla",
        "canonical_name": "Gerhard Buchalla",
        "method": "alias",
        "confidence": 0.95
    }

    or

    {
        "raw_text": "Buchalla",
        "canonical_name": "Gerhard Buchalla",
        "confidence": 0.95
    }
    """

    normalized_mentions = []

    for m in mentions:
        normalized_mentions.append(
            ProfessorMention(
                raw_text=m.get("raw_text")
                or m.get("raw")
                or "",

                canonical_name=m.get(
                    "canonical_name",
                    "unknown"
                ),

                confidence=m.get(
                    "confidence",
                    0.5
                ),

                method=m.get("method"),

                start_char=m.get("start_char"),
                end_char=m.get("end_char"),
            )
        )

    return normalized_mentions
# ------------------------------------------------------------------
# Main protocol object
# ------------------------------------------------------------------

class ProtocolRecord(BaseModel):
    """
    Final canonical protocol object.

    One file -> one ProtocolRecord.
    """

    model_config = ConfigDict(extra="forbid")

    # --------------------------------------------------------------
    # Identity
    # --------------------------------------------------------------

    protocol_id: str
    source_file: str

    candidate: Optional[str] = None
    year: Optional[int] = None

    # --------------------------------------------------------------
    # Text
    # --------------------------------------------------------------

    original_language: str

    original_text: str
    english_text: str

    short_summary: Optional[str] = None

    # --------------------------------------------------------------
    # NLP / extraction metadata
    # --------------------------------------------------------------

    abbreviation_map: Dict[str, str] = Field(default_factory=dict)

    professor_mentions: List[ProfessorMention] = Field(
        default_factory=list
    )

    detected_professors: List[str] = Field(
        default_factory=list
    )

    detected_fields: List[str] = Field(
        default_factory=list
    )

    detected_experiments: List[str] = Field(
        default_factory=list
    )

    detected_tags: List[str] = Field(
        default_factory=list
    )

    # --------------------------------------------------------------
    # Main extracted content
    # --------------------------------------------------------------

    questions: List[QuestionRecord] = Field(
        default_factory=list
    )
    
    study_recommendations: List[StudyRecommendation] = Field(default_factory=list)
    professor_comments: List[ProfessorComment] = Field(default_factory=list)

    # --------------------------------------------------------------
    # Confidence / provenance
    # --------------------------------------------------------------

    metadata_confidence: float = Field(
        default=0.5,
        ge=0.0,
        le=1.0,
    )

    extraction_model: Optional[str] = None
    extraction_version: str = "v1"

    notes: Optional[str] = None
