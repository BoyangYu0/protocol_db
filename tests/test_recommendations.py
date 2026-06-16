from __future__ import annotations

from protocol_search.load_data import load_protocols
from protocol_search.recommendations import aggregate_recommendations


def test_recommendation_aggregation_has_traceability() -> None:
    protocols, issues = load_protocols()
    grouped = aggregate_recommendations(protocols)
    flattened = [item for rows in grouped.values() for item in rows]
    assert flattened
    assert flattened[0]["protocol_id"]
    assert flattened[0]["source_file"]
    assert "original_text" in flattened[0]


def test_recommendations_filter_low_information_fragments() -> None:
    protocols, issues = load_protocols()
    texts = [rec.recommendation_text.lower() for protocol in protocols for rec in protocol.study_recommendations]
    assert not any("good luck" in text for text in texts)
    assert not any("i can recommend" in text for text in texts)
    assert not any(text.startswith("what is") for text in texts)
