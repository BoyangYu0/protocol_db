from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


TheoryExperiment = Literal["theory", "experiment", "mixed", "analysis", "software", "unknown"]


class ProfessorMention(BaseModel):
    model_config = ConfigDict(extra="allow")

    raw_text: str = ""
    canonical_name: str = "unknown"
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    method: Optional[str] = None
    field: Optional[str] = None
    subfields: list[str] = Field(default_factory=list)
    theory_experiment: TheoryExperiment = "unknown"
    aliases: list[str] = Field(default_factory=list)
    original_value: Optional[str] = None


class FollowUp(BaseModel):
    model_config = ConfigDict(extra="allow")

    text: str
    relation: str = "clarification"
    linkage_confidence: Literal["high", "medium", "low"] = "high"
    linkage_note: Optional[str] = None

    @field_validator("text")
    @classmethod
    def text_not_empty(cls, value: str) -> str:
        value = (value or "").strip()
        if not value:
            raise ValueError("follow-up text must not be empty")
        return value


class QuestionRecord(BaseModel):
    model_config = ConfigDict(extra="allow")

    question_id: str
    question_text: str
    original_question_text: Optional[str] = None
    followups: list[FollowUp] = Field(default_factory=list)
    professor: str = "unknown"
    canonical_professor: str = "unknown"
    fields: list[str] = Field(default_factory=list)
    subfields: list[str] = Field(default_factory=list)
    experiments: list[str] = Field(default_factory=list)
    theory_or_experiment: str = "unknown"
    question_type: str = "unknown"
    tags: list[str] = Field(default_factory=list)
    topics: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)
    answer_hint: Optional[str] = None
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    extraction_notes: Optional[str] = None
    source_start: Optional[int] = None
    source_end: Optional[int] = None
    source_sentences: list[str] = Field(default_factory=list)

    @field_validator("question_text")
    @classmethod
    def question_not_empty(cls, value: str) -> str:
        value = (value or "").strip()
        if not value:
            raise ValueError("question text must not be empty")
        return value


class StudyRecommendation(BaseModel):
    model_config = ConfigDict(extra="allow")

    recommendation_id: Optional[str] = None
    recommendation_text: str
    category: str = "general exam atmosphere"
    source_or_topic: Optional[str] = None
    related_question_id: Optional[str] = None
    related_professor: Optional[str] = None
    related_fields: list[str] = Field(default_factory=list)
    related_experiments: list[str] = Field(default_factory=list)
    related_tags: list[str] = Field(default_factory=list)
    source_context: Optional[str] = None
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)


class ProfessorComment(BaseModel):
    model_config = ConfigDict(extra="allow")

    comment_id: Optional[str] = None
    professor: str = "unknown"
    canonical_professor: str = "unknown"
    comment_text: str
    sentiment: str = "unknown"
    comment_type: str = "other"
    is_subjective: bool = True
    source_context: Optional[str] = None
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)


class ProtocolRecord(BaseModel):
    model_config = ConfigDict(extra="allow")

    protocol_id: str
    source_file: str
    candidate: Optional[str] = None
    title: Optional[str] = None
    date: Optional[str] = None
    year: Optional[int] = None
    candidate_field: Optional[str] = None
    defense_topic: Optional[str] = None
    original_language: str = "unknown"
    original_text: str = ""
    english_text: str = ""
    short_summary: Optional[str] = None
    professor_mentions: list[ProfessorMention] = Field(default_factory=list)
    detected_professors: list[str] = Field(default_factory=list)
    detected_fields: list[str] = Field(default_factory=list)
    detected_experiments: list[str] = Field(default_factory=list)
    detected_tags: list[str] = Field(default_factory=list)
    questions: list[QuestionRecord] = Field(default_factory=list)
    study_recommendations: list[StudyRecommendation] = Field(default_factory=list)
    professor_comments: list[ProfessorComment] = Field(default_factory=list)
    metadata_confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    extraction_model: Optional[str] = None
    extraction_version: str = "v1"
    notes: Optional[str] = None
    raw_record: dict[str, Any] = Field(default_factory=dict)


class SearchResult(BaseModel):
    kind: str
    record_id: str
    rank: Optional[float] = None
    protocol_id: str
    protocol_title: Optional[str] = None
    source_file: str
    professor: str = "unknown"
    canonical_professor: str = "unknown"
    professor_field: Optional[str] = None
    theory_experiment: str = "unknown"
    main_question: Optional[str] = None
    followups: list[str] = Field(default_factory=list)
    original_sentences: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    topics: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)
    comments: list[str] = Field(default_factory=list)
    confidence: Optional[float] = None
    extraction_notes: Optional[str] = None
    linkage_confidence: Optional[str] = None
    linkage_note: Optional[str] = None
