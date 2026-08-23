from __future__ import annotations

from protocol_search.professor_registry import ProfessorRegistry, build_corrected_registry


def test_registry_applies_manual_corrections() -> None:
    registry, review = build_corrected_registry()
    resolver = ProfessorRegistry(registry)
    assert resolver.resolve("A. Example") == "Ada Example"
    assert resolver.resolve("Prof. Example") == "Ada Example"
    assert resolver.resolve("Shared Alias") == "Shared Alias"
    assert any(item.get("reason") == "ambiguous alias" for item in review)
