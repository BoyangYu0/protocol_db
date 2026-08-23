from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[1]
PYTHON_APP_ROOT = REPO_ROOT / "protocol_search"


def _inside(path: Path, root: Path) -> bool:
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def validate(source_data_dir: Path, registry_dir: Path, work_dir: Path, queries: list[str]) -> dict[str, object]:
    if _inside(source_data_dir, REPO_ROOT):
        raise ValueError("Private source data must remain outside the Git repository.")
    if _inside(work_dir, REPO_ROOT):
        raise ValueError("Generated validation data must remain outside the Git repository.")

    os.environ["PROTOCOL_SEARCH_SOURCE_DATA_DIR"] = str(source_data_dir.resolve())
    os.environ["PROTOCOL_SEARCH_REGISTRY_DIR"] = str(registry_dir.resolve())
    os.environ["PROTOCOL_SEARCH_APP_DATA_DIR"] = str(work_dir.resolve())
    sys.path.insert(0, str(PYTHON_APP_ROOT))

    from protocol_search.index_sqlite import rebuild_index
    from protocol_search.paths import PROFESSOR_REVIEW_QUEUE, SQLITE_PATH
    from protocol_search.search import connect, protocol_counts, search

    protocol_count, schema_issues = rebuild_index(SQLITE_PATH)
    counts = protocol_counts(SQLITE_PATH)
    con = connect(SQLITE_PATH)
    missing_sources = con.execute("SELECT COUNT(*) FROM protocols WHERE missing_source=1").fetchone()[0]
    indexed_sources = [Path(row[0]) for row in con.execute("SELECT source_path FROM protocols").fetchall()]
    con.close()

    query_checks: dict[str, dict[str, int]] = {}
    broken_result_sources = 0
    for query in queries:
        results = search(query=query, limit=20, db_path=SQLITE_PATH)
        broken_result_sources += sum(not Path(result["source_path"]).is_file() for result in results)
        query_checks[query] = {"results": len(results), "traceable_sources": sum(Path(result["source_path"]).is_file() for result in results)}

    review = json.loads(PROFESSOR_REVIEW_QUEUE.read_text(encoding="utf-8")) if PROFESSOR_REVIEW_QUEUE.exists() else []
    report: dict[str, object] = {
        "protocols_indexed": protocol_count,
        "questions_indexed": counts["questions"],
        "raw_files_available": len([path for path in (source_data_dir / "raw").iterdir() if path.is_file()]),
        "normalized_files_available": len(list((source_data_dir / "normalized").glob("*.json"))),
        "schema_issues": len(schema_issues),
        "missing_protocol_sources": missing_sources,
        "broken_indexed_source_paths": sum(not path.is_file() for path in indexed_sources),
        "broken_result_source_paths": broken_result_sources,
        "registry_review_items": len(review),
        "queries": query_checks,
    }
    report["passed"] = bool(
        protocol_count
        and not schema_issues
        and not missing_sources
        and not report["broken_indexed_source_paths"]
        and not broken_result_sources
        and all(check["results"] > 0 and check["results"] == check["traceable_sources"] for check in query_checks.values())
    )
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate the Python search against private protocol files without copying them into Git.")
    parser.add_argument("--source-data-dir", type=Path, required=True, help="Private directory containing raw/ and normalized/.")
    parser.add_argument("--registry-dir", type=Path, help="Private directory containing label_registry.json and label_corrections.json.")
    parser.add_argument("--query", action="append", dest="queries", help="Smoke-test query; repeat as needed.")
    args = parser.parse_args()
    registry_dir = args.registry_dir or args.source_data_dir
    queries = args.queries or ["CKM", "detector", "cosmology"]
    with tempfile.TemporaryDirectory(prefix="protocol_search_validation_") as temporary:
        report = validate(args.source_data_dir, registry_dir, Path(temporary), queries)
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
