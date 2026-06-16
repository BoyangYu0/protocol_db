from __future__ import annotations

from protocol_search.index_sqlite import rebuild_index
from protocol_search.search import professor_overview, search


def test_search_result_traceability() -> None:
    count, issues = rebuild_index()
    assert count > 0
    results = search("CKM", limit=10)
    assert results
    assert results[0]["protocol_id"]
    assert results[0]["source_file"]
    assert "main_question" in results[0]


def test_search_collapses_child_hits_to_one_card() -> None:
    rebuild_index()
    results = search("thomas kuhr", limit=100)
    keys = [
        (
            result["protocol_id"],
            result["canonical_professor"],
            (result["main_question"] or "").strip().casefold(),
        )
        for result in results
    ]
    assert len(keys) == len(set(keys))
    assert sum(key[2] == "what are b-factories?" for key in keys) == 1


def test_professor_overview_hides_seed_only_zero_count_professors() -> None:
    rebuild_index()
    overview = professor_overview()
    assert not [row for row in overview if row["protocol_count"] == 0]
    assert not [row for row in overview if row["theory_experiment"] == "unknown"]
    assert not [row for row in overview if row["canonical_name"] == "Georgi Dvali"]
    assert [row for row in overview if row["canonical_name"] == "Christian Römelsberger" and row["question_count"] == 5]
