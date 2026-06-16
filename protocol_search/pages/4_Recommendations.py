from __future__ import annotations

import re

import streamlit as st

from protocol_search.load_data import load_protocols
from protocol_search.recommendations import CATEGORY_LABELS, aggregate_recommendations
from protocol_search.source_files import source_button


st.set_page_config(page_title="Recommendations", layout="wide")
st.title("Recommendation Collection")

protocols, issues = load_protocols()
grouped = aggregate_recommendations(protocols)

with st.sidebar:
    query = st.text_input("Search recommendations", placeholder="PDG, talk, detector, Buchalla...")
    category_filter = st.multiselect(
        "Categories",
        options=list(CATEGORY_LABELS.keys()),
        format_func=lambda key: CATEGORY_LABELS[key],
        default=list(CATEGORY_LABELS.keys()),
    )
    source_filter = st.text_input("Source/protocol")
    min_confidence = st.slider("Minimum confidence", 0.0, 1.0, 0.0, 0.05)


def matches(item: dict[str, str], category: str) -> bool:
    if category not in category_filter:
        return False
    try:
        if float(item["confidence"]) < min_confidence:
            return False
    except ValueError:
        pass
    source_blob = f'{item["protocol_id"]} {item["source_file"]}'.casefold()
    if source_filter and source_filter.casefold() not in source_blob:
        return False
    if query:
        haystack = " ".join(
            [
                item.get("recommendation", ""),
                item.get("original_text", ""),
                item.get("topic", ""),
                item.get("protocol_id", ""),
                item.get("source_file", ""),
                CATEGORY_LABELS.get(category, category),
            ]
        )
        terms = [term for term in re.split(r"\s+", query.casefold().strip()) if term]
        return all(term in haystack.casefold() for term in terms)
    return True


filtered_grouped = {
    category: [item for item in items if matches(item, category)]
    for category, items in grouped.items()
}
total = sum(len(items) for items in filtered_grouped.values())
st.caption(f"{total} recommendations")

for category in ["physics topic", "analysis/statistics topic", "defense strategy", "professor-specific preparation", "general exam atmosphere"]:
    st.header(CATEGORY_LABELS[category])
    items = filtered_grouped.get(category, [])
    if not items:
        st.caption("No matching recommendations.")
    for item in items:
        with st.container(border=True):
            st.markdown(f'**{item["recommendation"]}**')
            st.caption(f'{item["protocol_id"]} | {item["source_file"]} | {item["topic"] or "No topic label"} | confidence {item["confidence"]}')
            source_button(item["source_file"], f'rec_{item["protocol_id"]}_{item["recommendation"][:30]}')
            st.caption(item["source_path"])
            with st.expander("Original text", expanded=False):
                st.write(item["original_text"])
