from __future__ import annotations

import sqlite3

import pandas as pd
import streamlit as st

from protocol_search.search import SQLITE_PATH, connect, professor_overview
from protocol_search.source_files import source_button


st.set_page_config(page_title="Professor Explorer", layout="wide")
st.title("Professor Explorer")

overview = professor_overview()
df = pd.DataFrame(overview)
if not df.empty:
    df["fields"] = df["fields"].apply(lambda values: ", ".join(values))
    df = df.drop(columns=["aliases"], errors="ignore")
st.dataframe(df, use_container_width=True, hide_index=True)

selected = st.selectbox("Professor", [item["canonical_name"] for item in overview])
if selected:
    con = connect()
    rows = con.execute(
        """
        SELECT p.source_file, p.source_path, q.protocol_id, q.question_id, q.question_text, q.tags, q.fields, q.theory_or_experiment
        FROM questions q JOIN protocols p ON p.protocol_id=q.protocol_id
        WHERE q.canonical_professor=?
        ORDER BY q.protocol_id, q.question_id
        """,
        (selected,),
    ).fetchall()
    con.close()
    st.subheader(selected)
    for row in rows:
        with st.container(border=True):
            st.caption(f'{row["protocol_id"]} | {row["source_file"]} | {row["question_id"]}')
            source_button(row["source_file"], f'prof_{selected}_{row["protocol_id"]}_{row["question_id"]}')
            st.caption(row["source_path"])
            st.write(row["question_text"])
            st.caption(row["theory_or_experiment"])
