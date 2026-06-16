from __future__ import annotations

from protocol_search.schema import FollowUp, ProtocolRecord, QuestionRecord


def test_protocol_schema_accepts_minimal_record() -> None:
    record = ProtocolRecord(
        protocol_id="p1",
        source_file="source.txt",
        questions=[QuestionRecord(question_id="Q001", question_text="What is CKM?", followups=[FollowUp(text="How many parameters?")])],
    )
    assert record.questions[0].followups[0].text == "How many parameters?"

