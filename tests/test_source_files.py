from __future__ import annotations

from protocol_search.source_files import all_source_files, safe_source_path, source_link_markdown, viewer_url


def test_source_viewer_links_raw_files() -> None:
    files = all_source_files()
    assert files
    path = safe_source_path(files[0].name)
    assert path is not None
    assert path.exists()
    assert "Source_Files" in viewer_url(files[0].name)
    assert "Open source" in source_link_markdown(files[0].name)


def test_source_viewer_rejects_path_traversal() -> None:
    assert safe_source_path("../README.md") is None
