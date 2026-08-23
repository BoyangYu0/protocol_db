from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path
from typing import Any, Optional

from .index_sqlite import rebuild_index
from .paths import SQLITE_PATH


def connect(db_path: Path = SQLITE_PATH) -> sqlite3.Connection:
    if not db_path.exists():
        rebuild_index(db_path)
    con = sqlite3.connect(db_path)
    con.row_factory = sqlite3.Row
    return con


def _json_list(value: Optional[str]) -> list[str]:
    if not value:
        return []
    try:
        data = json.loads(value)
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def search(
    query: str = "",
    professor: str = "",
    canonical_professor: str = "",
    field: str = "",
    subfield: str = "",
    theory_experiment: str = "",
    tag: str = "",
    topic: str = "",
    source_protocol: str = "",
    limit: int = 100,
    db_path: Path = SQLITE_PATH,
) -> list[dict[str, Any]]:
    con = connect(db_path)
    where: list[str] = []
    params: list[Any] = []
    rank_expr = "NULL AS rank"
    if query.strip():
        where.append("fts_index MATCH ?")
        params.append(query.strip())
        rank_expr = "bm25(fts_index) AS rank"
    if professor.strip():
        where.append("(professor LIKE ? OR canonical_professor LIKE ?)")
        params.extend([f"%{professor.strip()}%", f"%{professor.strip()}%"])
    if canonical_professor.strip():
        where.append("canonical_professor LIKE ?")
        params.append(f"%{canonical_professor.strip()}%")
    if field.strip():
        where.append("fields LIKE ?")
        params.append(f"%{field.strip()}%")
    if subfield.strip():
        where.append("fields LIKE ?")
        params.append(f"%{subfield.strip()}%")
    if theory_experiment.strip() and theory_experiment != "any":
        where.append("theory_experiment = ?")
        params.append(theory_experiment)
    if tag.strip():
        where.append("tags LIKE ?")
        params.append(f"%{tag.strip()}%")
    if topic.strip():
        where.append("topic LIKE ?")
        params.append(f"%{topic.strip()}%")
    if source_protocol.strip():
        where.append("fts_index.protocol_id = ?")
        params.append(source_protocol.strip())
    fetch_limit = max(limit * 8, limit + 50)
    sql = f"""
      SELECT {rank_expr}, fts_index.*, p.title, p.source_file, p.source_path
      FROM fts_index
      JOIN protocols p ON p.protocol_id = fts_index.protocol_id
      {('WHERE ' + ' AND '.join(where)) if where else ''}
      ORDER BY rank IS NULL, rank, protocol_id
      LIMIT ?
    """
    params.append(fetch_limit)
    rows = [dict(r) for r in con.execute(sql, params).fetchall()]
    con.close()
    return _dedupe_results([hydrate_result(row, db_path) for row in rows], limit)


def _dedupe_results(results: list[dict[str, Any]], limit: int) -> list[dict[str, Any]]:
    """Collapse child FTS hits onto the displayed search card.

    A follow-up/source-sentence match should show the parent question card once,
    with all traceability details attached, rather than producing duplicate cards.
    """
    deduped: dict[str, dict[str, Any]] = {}
    for result in results:
        key = _display_dedupe_key(result)
        existing = deduped.get(key)
        if existing is None:
            result["matched_kinds"] = [result["kind"]]
            deduped[key] = result
            continue
        if result["kind"] not in existing["matched_kinds"]:
            existing["matched_kinds"].append(result["kind"])
        existing_rank = existing.get("rank")
        result_rank = result.get("rank")
        if result_rank is not None and (existing_rank is None or result_rank < existing_rank):
            result["matched_kinds"] = existing["matched_kinds"]
            deduped[key] = result
    return list(deduped.values())[:limit]


def _display_dedupe_key(result: dict[str, Any]) -> str:
    question = re.sub(r"\s+", " ", result.get("main_question") or "").strip().casefold()
    if question:
        return "|".join(
            [
                "question_card",
                result.get("protocol_id") or "",
                result.get("canonical_professor") or "",
                question,
            ]
        )
    return result.get("result_key") or f'{result["kind"]}:{result["record_id"]}'


def hydrate_result(row: dict[str, Any], db_path: Path = SQLITE_PATH) -> dict[str, Any]:
    con = connect(db_path)
    q = None
    followups: list[str] = []
    source_sentences: list[str] = []
    recommendations: list[str] = []
    comments: list[str] = []
    if row["record_id"]:
        q = con.execute("SELECT * FROM questions WHERE question_pk = ?", (row["record_id"],)).fetchone()
        if q is None and row["kind"] in {"followup", "source_sentence"}:
            linked = con.execute(
                "SELECT q.* FROM questions q LEFT JOIN followups f ON f.question_pk=q.question_pk LEFT JOIN source_sentences s ON s.question_pk=q.question_pk WHERE f.followup_pk=? OR s.sentence_pk=?",
                (row["record_id"], row["record_id"]),
            ).fetchone()
            q = linked
    if q:
        followups = [r["text"] for r in con.execute("SELECT text FROM followups WHERE question_pk=? ORDER BY followup_pk", (q["question_pk"],))]
        source_sentences = [r["text"] for r in con.execute("SELECT text FROM source_sentences WHERE question_pk=? ORDER BY sentence_pk", (q["question_pk"],))]
        recommendations = [r["text"] for r in con.execute("SELECT text FROM recommendations WHERE protocol_id=? AND (related_question_id IS NULL OR related_question_id=?) LIMIT 5", (q["protocol_id"], q["question_id"]))]
        comments = [r["text"] for r in con.execute("SELECT text FROM comments WHERE protocol_id=? AND (canonical_professor=? OR professor=?) LIMIT 5", (q["protocol_id"], q["canonical_professor"], q["professor"]))]
    else:
        recommendations = [r["text"] for r in con.execute("SELECT text FROM recommendations WHERE protocol_id=? LIMIT 5", (row["protocol_id"],))]
        comments = [r["text"] for r in con.execute("SELECT text FROM comments WHERE protocol_id=? LIMIT 5", (row["protocol_id"],))]
    meta = con.execute("SELECT fields, theory_experiment FROM professors WHERE canonical_name=?", (row["canonical_professor"],)).fetchone()
    con.close()
    return {
        "result_key": q["question_pk"] if q else f'{row["kind"]}:{row["record_id"]}',
        "kind": row["kind"],
        "record_id": row["record_id"],
        "rank": row["rank"],
        "protocol_id": row["protocol_id"],
        "protocol_title": row["title"],
        "source_file": row["source_file"],
        "source_path": row["source_path"],
        "professor": (q["professor"] if q else row["professor"]) or "unknown",
        "canonical_professor": (q["canonical_professor"] if q else row["canonical_professor"]) or "unknown",
        "professor_field": ", ".join(_json_list(meta["fields"])) if meta else row["fields"],
        "theory_experiment": (meta["theory_experiment"] if meta else row["theory_experiment"]) or "unknown",
        "main_question": q["question_text"] if q else row["body"],
        "followups": followups,
        "original_sentences": source_sentences,
        "tags": _json_list(q["tags"]) if q else row["tags"].split(),
        "topics": _json_list(q["topics"]) if q else row["topic"].split(),
        "recommendations": recommendations,
        "comments": comments,
        "confidence": q["confidence"] if q else None,
        "extraction_notes": q["extraction_notes"] if q else None,
        "linkage_confidence": q["linkage_confidence"] if q else None,
        "linkage_note": q["linkage_note"] if q else None,
    }


def professor_overview(db_path: Path = SQLITE_PATH) -> list[dict[str, Any]]:
    con = connect(db_path)
    rows = con.execute(
        """
        SELECT pr.canonical_name, pr.aliases, pr.fields, pr.theory_experiment,
               COALESCE(pp.protocol_count, 0) AS protocol_count,
               COALESCE(q.question_count, 0) AS question_count
        FROM professors pr
        LEFT JOIN (
          SELECT canonical_name, COUNT(DISTINCT protocol_id) AS protocol_count
          FROM protocol_professors
          GROUP BY canonical_name
        ) pp ON pp.canonical_name = pr.canonical_name
        LEFT JOIN (
          SELECT canonical_professor, COUNT(question_pk) AS question_count
          FROM questions
          GROUP BY canonical_professor
        ) q ON q.canonical_professor = pr.canonical_name
        WHERE COALESCE(pp.protocol_count, 0) > 0 OR COALESCE(q.question_count, 0) > 0
        ORDER BY pr.canonical_name
        """
    ).fetchall()
    out = []
    for row in rows:
        item = dict(row)
        item["aliases"] = _json_list(item["aliases"])
        item["fields"] = _json_list(item["fields"])
        out.append(item)
    con.close()
    return out


def protocol_counts(db_path: Path = SQLITE_PATH) -> dict[str, int]:
    con = connect(db_path)
    out = {
        "protocols": con.execute("SELECT COUNT(*) FROM protocols").fetchone()[0],
        "questions": con.execute("SELECT COUNT(*) FROM questions").fetchone()[0],
        "recommendations": con.execute("SELECT COUNT(*) FROM recommendations").fetchone()[0],
        "comments": con.execute("SELECT COUNT(*) FROM comments").fetchone()[0],
    }
    con.close()
    return out


def search_filter_options(db_path: Path = SQLITE_PATH) -> dict[str, list[str]]:
    con = connect(db_path)
    rows = con.execute(
        "SELECT protocol_id, canonical_professor, fields, subfields, theory_or_experiment, tags, topics FROM questions"
    ).fetchall()
    con.close()
    values: dict[str, set[str]] = {
        "professors": set(), "fields": set(), "subfields": set(), "labels": set(),
        "tags": set(), "topics": set(), "sources": set(),
    }
    for row in rows:
        if row["canonical_professor"] and row["canonical_professor"] != "unknown":
            values["professors"].add(row["canonical_professor"])
        values["fields"].update(_json_list(row["fields"]))
        values["subfields"].update(_json_list(row["subfields"]))
        values["tags"].update(_json_list(row["tags"]))
        values["topics"].update(_json_list(row["topics"]))
        if row["theory_or_experiment"] and row["theory_or_experiment"] != "unknown":
            values["labels"].add(row["theory_or_experiment"])
        values["sources"].add(row["protocol_id"])
    return {key: sorted(items, key=str.casefold) for key, items in values.items()}
