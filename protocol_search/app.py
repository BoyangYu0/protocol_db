from __future__ import annotations

import streamlit as st

from protocol_search.index_sqlite import rebuild_index
from protocol_search.search import protocol_counts, search
from protocol_search.source_files import source_button


st.set_page_config(page_title="PhD Protocol Search", layout="wide")
st.title("PhD Protocol Search")

col_a, col_b = st.columns([1, 3])
with col_a:
    if st.button("Rebuild index", use_container_width=True):
        count, issues = rebuild_index()
        st.success(f"Indexed {count} protocols. Schema issues: {len(issues)}")
    try:
        counts = protocol_counts()
        st.metric("Protocols", counts["protocols"])
        st.metric("Questions", counts["questions"])
        st.metric("Recommendations", counts["recommendations"])
    except Exception as exc:
        st.warning(f"Index unavailable: {exc}")

with col_b:
    q = st.text_input("Search", placeholder="Try Buchalla, CKM, coverage, BDT, atmosphere...")
    results = search(q, limit=25) if q else search(limit=10)
    st.caption(f"{len(results)} results")
    for result in results:
        with st.container(border=True):
            st.subheader(result["main_question"] or result["protocol_title"])
            st.caption(f'{result["protocol_id"]} | {result["source_file"]} | {result["canonical_professor"]}')
            source_button(result["source_file"], f'app_{result["result_key"]}')
            st.caption(result["source_path"])
            cols = st.columns(3)
            cols[0].write(f'Field: {result["professor_field"] or "unknown"}')
            cols[1].write(f'Type: {result["theory_experiment"]}')
            cols[2].write(f'Confidence: {result["confidence"] or "n/a"}')
            if result["followups"]:
                st.markdown("**Follow-ups**")
                for item in result["followups"]:
                    st.write(f"- {item}")
            if result["linkage_confidence"] and result["linkage_confidence"] != "high":
                st.warning(f'Follow-up linkage: {result["linkage_confidence"]}. {result["linkage_note"] or ""}')
            if result["tags"]:
                st.write("Tags/topics:", ", ".join([*result["tags"], *result["topics"]][:12]))
            with st.expander("Original sentences"):
                for sentence in result["original_sentences"]:
                    st.write(sentence)
            if result["recommendations"]:
                with st.expander("Related recommendations"):
                    for item in result["recommendations"]:
                        st.write(f"- {item}")
            if result["comments"]:
                with st.expander("Related comments"):
                    for item in result["comments"]:
                        st.write(f"- {item}")
