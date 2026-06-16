from __future__ import annotations

import streamlit as st

from protocol_search.index_sqlite import rebuild_index
from protocol_search.search import search
from protocol_search.source_files import source_button


st.set_page_config(page_title="Search", layout="wide")
st.title("Search")

with st.sidebar:
    if st.button("Rebuild index"):
        count, issues = rebuild_index()
        st.success(f"Indexed {count}; issues {len(issues)}")
    query = st.text_input("Free keywords")
    professor = st.text_input("Professor or alias")
    canonical = st.text_input("Canonical professor")
    field = st.text_input("Field")
    tag = st.text_input("Tag or topic")
    theory = st.selectbox("Theory/experiment", ["any", "theory", "experiment", "mixed", "analysis", "software", "unknown"])
    limit = st.slider("Limit", 10, 200, 50)

results = search(query=query, professor=professor, canonical_professor=canonical, field=field, tag=tag, theory_experiment=theory, limit=limit)
st.caption(f"{len(results)} results")

for result in results:
    with st.container(border=True):
        st.subheader(result["main_question"] or result["protocol_title"])
        st.caption(f'{result["kind"]} | {result["source_file"]} | {result["protocol_id"]}')
        source_button(result["source_file"], f'search_{result["result_key"]}')
        st.caption(result["source_path"])
        c1, c2, c3 = st.columns(3)
        c1.write(f'Professor: {result["professor"]}')
        c2.write(f'Canonical: {result["canonical_professor"]}')
        c3.write(f'Type: {result["theory_experiment"]}')
        st.write(f'Field: {result["professor_field"] or "unknown"}')
        if result["followups"]:
            st.markdown("**Follow-up questions**")
            for followup in result["followups"]:
                st.write(f"- {followup}")
        if result["linkage_confidence"] and result["linkage_confidence"] != "high":
            st.warning(f'Follow-up linkage: {result["linkage_confidence"]}. {result["linkage_note"] or ""}')
        st.write("Tags/topics:", ", ".join([*result["tags"], *result["topics"]][:20]) or "none")
        with st.expander("Original sentences", expanded=False):
            for sentence in result["original_sentences"]:
                st.write(sentence)
        with st.expander("Recommendations/comments", expanded=False):
            for recommendation in result["recommendations"]:
                st.write(f"- Recommendation: {recommendation}")
            for comment in result["comments"]:
                st.write(f"- Comment: {comment}")
        if result["extraction_notes"]:
            st.info(result["extraction_notes"])
