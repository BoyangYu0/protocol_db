from __future__ import annotations

import json
from datetime import date

import streamlit as st

from protocol_search.index_sqlite import rebuild_index
from protocol_search.load_data import normalize_record, write_protocol
from protocol_search.normalize import slugify
from protocol_search.professor_registry import ProfessorRegistry


st.set_page_config(page_title="Add Protocol", layout="wide")
st.title("Add Protocol")

with st.form("protocol_form"):
    source_file = st.text_input("Source file")
    title = st.text_input("Protocol title")
    exam_date = st.date_input("Date", value=None)
    candidate_field = st.text_input("Candidate field")
    defense_topic = st.text_input("Defense topic")
    professors = st.text_area("Professors", placeholder="One professor per line")
    questions = st.text_area("Questions", placeholder="Professor | main question | follow-up 1 ; follow-up 2 | tags comma-separated")
    recommendations = st.text_area("Recommendations", placeholder="One recommendation per line")
    comments = st.text_area("Comments", placeholder="Professor | comment")
    narrative = st.text_area("Free narrative text", height=220)
    submitted = st.form_submit_button("Save protocol and rebuild index")

if submitted:
    protocol_id = slugify(title or source_file or f"manual_{date.today().isoformat()}")
    question_records = []
    for idx, line in enumerate([l.strip() for l in questions.splitlines() if l.strip()], start=1):
        parts = [p.strip() for p in line.split("|")]
        professor = parts[0] if len(parts) > 1 else "unknown"
        text = parts[1] if len(parts) > 1 else parts[0]
        followups = [{"text": f.strip()} for f in (parts[2].split(";") if len(parts) > 2 else []) if f.strip()]
        tags = [t.strip() for t in (parts[3].split(",") if len(parts) > 3 else []) if t.strip()]
        question_records.append({"question_id": f"Q{idx:03d}", "professor": professor, "question_text": text, "followups": followups, "tags": tags, "fields": [candidate_field] if candidate_field else []})
    raw = {
        "protocol_id": protocol_id,
        "source_file": source_file or f"{protocol_id}.manual.txt",
        "title": title or protocol_id,
        "date": exam_date.isoformat() if exam_date else None,
        "candidate_field": candidate_field,
        "defense_topic": defense_topic,
        "original_language": "unknown",
        "original_text": narrative,
        "english_text": narrative,
        "short_summary": title,
        "detected_professors": [p.strip() for p in professors.splitlines() if p.strip()],
        "detected_fields": [candidate_field] if candidate_field else [],
        "detected_tags": [],
        "questions": question_records,
        "study_recommendations": [{"recommendation_text": r.strip()} for r in recommendations.splitlines() if r.strip()],
        "professor_comments": [],
    }
    for c in comments.splitlines():
        if not c.strip():
            continue
        parts = [p.strip() for p in c.split("|", 1)]
        raw["professor_comments"].append({"professor": parts[0], "comment_text": parts[1] if len(parts) > 1 else parts[0]})
    protocol = normalize_record(raw, ProfessorRegistry())
    path = write_protocol(protocol)
    count, issues = rebuild_index()
    st.success(f"Saved {path}. Indexed {count} protocols; schema issues {len(issues)}.")
    st.json(json.loads(protocol.model_dump_json()))
