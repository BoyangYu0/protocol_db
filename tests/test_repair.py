from __future__ import annotations

from protocol_search.repair import repair_followups
from protocol_search.schema import FollowUp, ProtocolRecord, QuestionRecord


def test_repair_marks_unknown_professor_followup_low_confidence() -> None:
    protocol = ProtocolRecord(
        protocol_id="p",
        source_file="s.txt",
        questions=[QuestionRecord(question_id="Q1", question_text="What next?", professor="unknown", followups=[FollowUp(text="He also asked about QCD.")])],
    )
    repaired = repair_followups(protocol)
    assert repaired.questions[0].followups[0].linkage_confidence == "low"

