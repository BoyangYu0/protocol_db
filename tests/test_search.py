from __future__ import annotations

from protocol_search.index_sqlite import rebuild_index
from protocol_search.search import professor_overview, search, search_filter_options


def test_search_result_traceability() -> None:
    count, issues = rebuild_index()
    assert count > 0
    results = search("calibration", limit=10)
    assert results
    assert results[0]["protocol_id"]
    assert results[0]["source_file"]
    assert "main_question" in results[0]


def test_search_collapses_child_hits_to_one_card() -> None:
    rebuild_index()
    results = search("calibration", limit=100)
    keys = [
        (
            result["protocol_id"],
            result["canonical_professor"],
            (result["main_question"] or "").strip().casefold(),
        )
        for result in results
    ]
    assert len(keys) == len(set(keys))
    assert sum(key[2] == "how is detector calibration performed?" for key in keys) == 1


def test_professor_overview_hides_seed_only_zero_count_professors() -> None:
    rebuild_index()
    overview = professor_overview()
    assert not [row for row in overview if row["protocol_count"] == 0]
    assert not [row for row in overview if row["theory_experiment"] == "unknown"]
    assert [row for row in overview if row["canonical_name"] == "Ada Example" and row["question_count"] == 1]


def test_search_uses_controlled_facets() -> None:
    rebuild_index()
    options = search_filter_options()
    assert "Particle Physics" in options["fields"]
    assert "calibration-and-resolution" in options["tags"]
    assert options["professors"] == ["Ada Example"]
