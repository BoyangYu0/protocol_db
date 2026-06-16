from __future__ import annotations

from protocol_search.professor_registry import ProfessorRegistry, build_corrected_registry


def test_registry_applies_manual_corrections() -> None:
    registry, review = build_corrected_registry()
    resolver = ProfessorRegistry(registry)
    assert resolver.resolve("Buchalla") == "Gerhard Buchalla"
    assert resolver.resolve("Faessler") == "Martin Faessler"
    assert resolver.resolve("Fäßler") == "Martin Faessler"
    assert resolver.resolve("Römelsberger") == "Christian Römelsberger"
    assert resolver.resolve("Gergerd Buchalla") == "Gerhard Buchalla"
    assert isinstance(review, list)
