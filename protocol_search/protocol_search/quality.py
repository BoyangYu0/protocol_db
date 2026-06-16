from __future__ import annotations

import csv
import json
import sqlite3
from pathlib import Path
from typing import Any

from .paths import PROFESSOR_REVIEW_QUEUE, QUALITY_REPORT_CSV, QUALITY_REPORT_JSON, SCHEMA_ISSUES, SQLITE_PATH
from .search import connect


def build_quality_report(db_path: Path = SQLITE_PATH) -> dict[str, list[dict[str, Any]]]:
    con = connect(db_path)
    unknown_professors = [dict(r) for r in con.execute("SELECT * FROM questions WHERE canonical_professor='unknown' OR professor='unknown' ORDER BY protocol_id, question_id")]
    low_followups = [dict(r) for r in con.execute("SELECT * FROM followups WHERE linkage_confidence!='high' ORDER BY protocol_id, followup_pk")]
    missing_sources = [dict(r) for r in con.execute("SELECT protocol_id, source_file, source_path FROM protocols WHERE missing_source=1 ORDER BY protocol_id")]
    con.close()
    ambiguous = json.loads(PROFESSOR_REVIEW_QUEUE.read_text(encoding="utf-8")) if PROFESSOR_REVIEW_QUEUE.exists() else []
    schema = json.loads(SCHEMA_ISSUES.read_text(encoding="utf-8")) if SCHEMA_ISSUES.exists() else []
    report = {
        "unknown_professors": unknown_professors,
        "ambiguous_aliases": ambiguous,
        "low_confidence_followups": low_followups,
        "schema_validation_failures": schema,
        "missing_source_files": missing_sources,
    }
    QUALITY_REPORT_JSON.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    with QUALITY_REPORT_CSV.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=["category", "protocol_id", "record_id", "message"])
        writer.writeheader()
        for category, rows in report.items():
            for row in rows:
                writer.writerow(
                    {
                        "category": category,
                        "protocol_id": row.get("protocol_id", ""),
                        "record_id": row.get("question_pk") or row.get("followup_pk") or row.get("file") or row.get("raw_name") or row.get("alias_key") or "",
                        "message": row.get("reason") or row.get("error") or row.get("source_file") or row.get("text") or str(row)[:300],
                    }
                )
    return report

