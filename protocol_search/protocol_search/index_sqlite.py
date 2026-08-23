from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Optional

from .load_data import load_protocols
from .paths import SQLITE_PATH, ensure_dirs, source_path
from .professor_registry import ProfessorRegistry
from .schema import ProtocolRecord


SCHEMA_SQL = """
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS followups;
DROP TABLE IF EXISTS recommendations;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS source_sentences;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS protocol_professors;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS professors;
DROP TABLE IF EXISTS protocols;
DROP TABLE IF EXISTS fts_index;

PRAGMA foreign_keys = ON;

CREATE TABLE protocols (
  protocol_id TEXT PRIMARY KEY,
  title TEXT,
  source_file TEXT NOT NULL,
  source_path TEXT,
  candidate TEXT,
  year INTEGER,
  date TEXT,
  candidate_field TEXT,
  defense_topic TEXT,
  summary TEXT,
  detected_fields TEXT,
  detected_experiments TEXT,
  detected_tags TEXT,
  metadata_confidence REAL,
  missing_source INTEGER DEFAULT 0
);

CREATE TABLE professors (
  canonical_name TEXT PRIMARY KEY,
  aliases TEXT,
  fields TEXT,
  theory_experiment TEXT,
  confidence REAL
);

CREATE TABLE protocol_professors (
  protocol_id TEXT NOT NULL,
  canonical_name TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  PRIMARY KEY(protocol_id, canonical_name, source_kind),
  FOREIGN KEY(protocol_id) REFERENCES protocols(protocol_id)
);

CREATE TABLE questions (
  question_pk TEXT PRIMARY KEY,
  protocol_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  professor TEXT,
  canonical_professor TEXT,
  question_text TEXT,
  original_question_text TEXT,
  fields TEXT,
  subfields TEXT,
  experiments TEXT,
  theory_or_experiment TEXT,
  question_type TEXT,
  tags TEXT,
  topics TEXT,
  keywords TEXT,
  answer_hint TEXT,
  confidence REAL,
  extraction_notes TEXT,
  linkage_confidence TEXT,
  linkage_note TEXT,
  FOREIGN KEY(protocol_id) REFERENCES protocols(protocol_id)
);

CREATE TABLE followups (
  followup_pk TEXT PRIMARY KEY,
  question_pk TEXT NOT NULL,
  protocol_id TEXT NOT NULL,
  text TEXT,
  relation TEXT,
  linkage_confidence TEXT,
  linkage_note TEXT,
  FOREIGN KEY(question_pk) REFERENCES questions(question_pk)
);

CREATE TABLE recommendations (
  recommendation_pk TEXT PRIMARY KEY,
  protocol_id TEXT NOT NULL,
  related_question_id TEXT,
  related_professor TEXT,
  category TEXT,
  text TEXT,
  source_or_topic TEXT,
  related_fields TEXT,
  related_tags TEXT,
  source_context TEXT,
  confidence REAL,
  FOREIGN KEY(protocol_id) REFERENCES protocols(protocol_id)
);

CREATE TABLE comments (
  comment_pk TEXT PRIMARY KEY,
  protocol_id TEXT NOT NULL,
  professor TEXT,
  canonical_professor TEXT,
  text TEXT,
  sentiment TEXT,
  comment_type TEXT,
  source_context TEXT,
  confidence REAL,
  FOREIGN KEY(protocol_id) REFERENCES protocols(protocol_id)
);

CREATE TABLE source_sentences (
  sentence_pk TEXT PRIMARY KEY,
  protocol_id TEXT NOT NULL,
  question_pk TEXT,
  text TEXT,
  FOREIGN KEY(protocol_id) REFERENCES protocols(protocol_id)
);

CREATE TABLE tags (
  tag_pk TEXT PRIMARY KEY,
  protocol_id TEXT NOT NULL,
  question_pk TEXT,
  tag TEXT,
  kind TEXT,
  FOREIGN KEY(protocol_id) REFERENCES protocols(protocol_id)
);

CREATE VIRTUAL TABLE fts_index USING fts5(
  kind,
  record_id UNINDEXED,
  protocol_id UNINDEXED,
  professor,
  canonical_professor,
  fields,
  theory_experiment,
  tags,
  topic,
  body,
  tokenize='unicode61'
);
"""


def _j(value: object) -> str:
    return json.dumps(value or [], ensure_ascii=False)


def rebuild_index(db_path: Path = SQLITE_PATH) -> tuple[int, list[dict]]:
    ensure_dirs()
    protocols, issues = load_protocols()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(db_path)
    con.executescript(SCHEMA_SQL)
    registry = ProfessorRegistry()
    observed_professors = _observed_professors(protocols)
    with con:
        for name in sorted(observed_professors, key=str.casefold):
            meta = registry.professor_meta(name)
            con.execute(
                "INSERT OR REPLACE INTO professors VALUES (?, ?, ?, ?, ?)",
                (
                    meta.get("canonical_name"),
                    _j(meta.get("aliases", [])),
                    _j(meta.get("fields", [])),
                    meta.get("theory_experiment", "unknown"),
                    meta.get("confidence", 0.5),
                ),
            )
        for protocol in protocols:
            _insert_protocol(con, protocol, registry)
    con.close()
    return len(protocols), issues


def _observed_professors(protocols: list[ProtocolRecord]) -> set[str]:
    names: set[str] = set()
    for protocol in protocols:
        for name in protocol.detected_professors:
            if _valid_professor_name(name):
                names.add(name)
        for question in protocol.questions:
            if _valid_professor_name(question.canonical_professor):
                names.add(question.canonical_professor)
        for comment in protocol.professor_comments:
            if _valid_professor_name(comment.canonical_professor):
                names.add(comment.canonical_professor)
    return names


def _valid_professor_name(name: Optional[str]) -> bool:
    if not name or name == "unknown":
        return False
    if "/" in name:
        return False
    if name.lower() in {"all examiners", "committee", "all professors"}:
        return False
    return len(name.split()) >= 2


def _insert_protocol(con: sqlite3.Connection, protocol: ProtocolRecord, registry: ProfessorRegistry) -> None:
    src = source_path(protocol.source_file)
    con.execute(
        "INSERT INTO protocols VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            protocol.protocol_id,
            protocol.title or protocol.short_summary or protocol.protocol_id,
            protocol.source_file,
            str(src) if src else protocol.source_file,
            protocol.candidate,
            protocol.year,
            protocol.date,
            protocol.candidate_field,
            protocol.defense_topic,
            protocol.short_summary,
            _j(protocol.detected_fields),
            _j(protocol.detected_experiments),
            _j(protocol.detected_tags),
            protocol.metadata_confidence,
            0 if src and src.exists() else 1,
        ),
    )
    for name in protocol.detected_professors:
        canonical = registry.resolve(name)
        if _valid_professor_name(canonical):
            con.execute("INSERT OR IGNORE INTO protocol_professors VALUES (?, ?, ?)", (protocol.protocol_id, canonical, "detected"))
    for q in protocol.questions:
        qpk = f"{protocol.protocol_id}:{q.question_id}"
        meta = registry.professor_meta(q.canonical_professor or q.professor)
        if _valid_professor_name(q.canonical_professor):
            con.execute("INSERT OR IGNORE INTO protocol_professors VALUES (?, ?, ?)", (protocol.protocol_id, q.canonical_professor, "question"))
        linkage_conf = "high"
        linkage_note = None
        if q.followups:
            confs = [f.linkage_confidence for f in q.followups]
            linkage_conf = "low" if "low" in confs else ("medium" if "medium" in confs else "high")
            linkage_note = "; ".join(filter(None, [f.linkage_note for f in q.followups])) or None
        con.execute(
            "INSERT INTO questions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                qpk,
                protocol.protocol_id,
                q.question_id,
                q.professor,
                q.canonical_professor,
                q.question_text,
                q.original_question_text,
                _j(q.fields),
                _j(q.subfields),
                _j(q.experiments),
                q.theory_or_experiment,
                q.question_type,
                _j(q.tags),
                _j(q.topics),
                _j(q.keywords),
                q.answer_hint,
                q.confidence,
                q.extraction_notes,
                linkage_conf,
                linkage_note,
            ),
        )
        followup_text = []
        for idx, f in enumerate(q.followups, start=1):
            fpk = f"{qpk}:F{idx}"
            followup_text.append(f.text)
            con.execute("INSERT INTO followups VALUES (?, ?, ?, ?, ?, ?, ?)", (fpk, qpk, protocol.protocol_id, f.text, f.relation, f.linkage_confidence, f.linkage_note))
            con.execute("INSERT INTO fts_index VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("followup", fpk, protocol.protocol_id, q.professor, q.canonical_professor, " ".join([*q.fields, *q.subfields]), q.theory_or_experiment, " ".join(q.tags), " ".join([*q.topics, *q.keywords]), f.text))
        body = "\n".join([q.question_text, q.original_question_text or "", q.answer_hint or "", *followup_text, *q.source_sentences])
        con.execute("INSERT INTO fts_index VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("question", qpk, protocol.protocol_id, q.professor, q.canonical_professor, " ".join([*q.fields, *q.subfields]), q.theory_or_experiment, " ".join(q.tags), " ".join([*q.topics, *q.keywords]), body))
        for idx, text in enumerate(q.source_sentences, start=1):
            spk = f"{qpk}:S{idx}"
            con.execute("INSERT INTO source_sentences VALUES (?, ?, ?, ?)", (spk, protocol.protocol_id, qpk, text))
            con.execute("INSERT INTO fts_index VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("source_sentence", spk, protocol.protocol_id, q.professor, q.canonical_professor, " ".join([*q.fields, *q.subfields]), q.theory_or_experiment, " ".join(q.tags), " ".join([*q.topics, *q.keywords]), text))
        for tag in [*q.tags, *q.topics, *q.keywords, *q.fields, *q.subfields, *q.experiments]:
            con.execute("INSERT OR IGNORE INTO tags VALUES (?, ?, ?, ?, ?)", (f"{qpk}:{tag}", protocol.protocol_id, qpk, tag, "question"))
    for idx, rec in enumerate(protocol.study_recommendations, start=1):
        rpk = rec.recommendation_id or f"{protocol.protocol_id}:rec:{idx}"
        con.execute(
            "INSERT OR REPLACE INTO recommendations VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (rpk, protocol.protocol_id, rec.related_question_id, rec.related_professor, rec.category, rec.recommendation_text, rec.source_or_topic, _j(rec.related_fields), _j(rec.related_tags), rec.source_context, rec.confidence),
        )
        con.execute("INSERT INTO fts_index VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("recommendation", rpk, protocol.protocol_id, rec.related_professor or "", registry.resolve(rec.related_professor), " ".join(rec.related_fields), "", " ".join(rec.related_tags), rec.source_or_topic or rec.category, rec.recommendation_text))
    for idx, comment in enumerate(protocol.professor_comments, start=1):
        cpk = comment.comment_id or f"{protocol.protocol_id}:comment:{idx}"
        meta = registry.professor_meta(comment.canonical_professor or comment.professor)
        if _valid_professor_name(comment.canonical_professor):
            con.execute("INSERT OR IGNORE INTO protocol_professors VALUES (?, ?, ?)", (protocol.protocol_id, comment.canonical_professor, "comment"))
        con.execute(
            "INSERT OR REPLACE INTO comments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (cpk, protocol.protocol_id, comment.professor, comment.canonical_professor, comment.comment_text, comment.sentiment, comment.comment_type, comment.source_context, comment.confidence),
        )
        con.execute("INSERT INTO fts_index VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", ("comment", cpk, protocol.protocol_id, comment.professor, comment.canonical_professor, " ".join(meta.get("fields", [])), meta.get("theory_experiment", "unknown"), "", comment.comment_type, comment.comment_text))


if __name__ == "__main__":
    count, issues = rebuild_index()
    print(f"Indexed {count} protocols into {SQLITE_PATH}")
    if issues:
        print(f"Schema issues: {len(issues)}")
