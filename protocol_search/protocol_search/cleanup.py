from __future__ import annotations

import re
from collections.abc import Iterable

from .normalize import compact_text, unique_clean
from .schema import FollowUp, QuestionRecord


QUESTION_START = re.compile(
    r"^(?:(?:in|into|with|for|from|to|at|by)\s+)?(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should|compare|explain|describe|derive|calculate|write|draw|discuss|define|show)\b",
    re.IGNORECASE,
)


def text_key(value: str) -> str:
    return re.sub(r"[^\w]+", " ", compact_text(value).casefold()).strip()


def _punctuate(value: str) -> str:
    text = compact_text(value)
    if not text:
        return ""
    text = text[0].upper() + text[1:]
    if text.endswith(("?", ".", "!")):
        return text
    return f"{text}?" if QUESTION_START.search(text) else f"{text}."


def split_compound_question(value: str) -> list[str]:
    by_question_mark = [compact_text(part) for part in re.findall(r"[^?]+\?(?:\s*|$)|[^?]+$", value or "") if compact_text(part)]
    parts: list[str] = []
    for sentence in by_question_mark:
        clauses = re.split(
            r";\s+(?=(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should|compare|explain|describe|derive|calculate)\b)|,\s+(?=(?:and|but|then)\s+(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should)\b)",
            sentence,
            flags=re.IGNORECASE,
        )
        if len(clauses) > 1 and not QUESTION_START.search(compact_text(clauses[0])):
            clauses = [sentence]
        for clause in clauses:
            cleaned = _punctuate(re.sub(r"^\s*(?:and|but|then)\s+", "", clause, flags=re.IGNORECASE))
            if len(cleaned) >= 8:
                parts.append(cleaned)
    return unique_clean(parts)


def regularize_question_structure(question: QuestionRecord) -> QuestionRecord:
    parts = split_compound_question(question.question_text)
    if len(parts) <= 1:
        return question
    original = question.original_question_text or question.question_text
    question.original_question_text = original
    question.question_text = parts[0]
    known = {text_key(item.text) for item in question.followups}
    created: list[FollowUp] = []
    for text in parts[1:]:
        if text_key(text) in known:
            continue
        created.append(
            FollowUp(
                text=text,
                relation="compound-question follow-up",
                linkage_confidence="high",
                original_text=text,
            )
        )
        known.add(text_key(text))
    question.followups = [*created, *question.followups]
    question.source_sentences = unique_clean([original, *question.source_sentences])
    note = "Separated a compound prompt into one main question and explicit follow-up questions."
    question.extraction_notes = f"{question.extraction_notes}; {note}" if question.extraction_notes else note
    return question


def merge_nearby_followup_duplicates(questions: Iterable[QuestionRecord]) -> tuple[list[QuestionRecord], dict[str, str]]:
    kept: list[QuestionRecord] = []
    remap: dict[str, str] = {}
    for question in questions:
        owner = next(
            (
                candidate
                for candidate in reversed(kept[-3:])
                if candidate.canonical_professor == question.canonical_professor
                and any(text_key(followup.text) == text_key(question.question_text) for followup in candidate.followups)
            ),
            None,
        )
        if owner is None:
            kept.append(question)
            continue
        known = {text_key(followup.text) for followup in owner.followups}
        for followup in question.followups:
            if text_key(followup.text) not in known:
                owner.followups.append(followup)
                known.add(text_key(followup.text))
        owner.source_sentences = unique_clean([*owner.source_sentences, *question.source_sentences])
        note = f"Merged nearby question {question.question_id} because it exactly duplicated an explicit follow-up."
        owner.extraction_notes = f"{owner.extraction_notes}; {note}" if owner.extraction_notes else note
        remap[question.question_id] = owner.question_id
    return kept, remap
