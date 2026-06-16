from __future__ import annotations

from .schema import FollowUp, ProtocolRecord


FOLLOWUP_HINTS = ("then", "after that", "he also", "she also", "follow", "in this context", "wanted to know", "asked further")


def repair_followups(protocol: ProtocolRecord) -> ProtocolRecord:
    """Mark suspicious follow-up links without discarding text."""
    last_by_professor: dict[str, str] = {}
    for question in protocol.questions:
        prof = question.canonical_professor or question.professor or "unknown"
        if question.followups and not question.question_text.endswith("?") and len(question.question_text) < 20:
            for followup in question.followups:
                followup.linkage_confidence = "low"
                followup.linkage_note = "Main question is short or malformed; retained original linkage for review."
        for followup in question.followups:
            lower = followup.text.lower()
            if question.professor == "unknown":
                followup.linkage_confidence = "low"
                followup.linkage_note = "Question professor is unknown; follow-up linkage needs manual review."
            elif any(hint in lower for hint in FOLLOWUP_HINTS) and len(question.followups) > 2:
                followup.linkage_confidence = "medium"
                followup.linkage_note = "Heuristic linkage: narrative follow-up phrase detected."
            else:
                followup.linkage_confidence = getattr(followup, "linkage_confidence", "high") or "high"
        last_by_professor[prof] = question.question_id
    return protocol


def orphan_followup(text: str, relation: str = "clarification") -> FollowUp:
    return FollowUp(text=text, relation=relation, linkage_confidence="low", linkage_note="Orphan follow-up attached heuristically.")
