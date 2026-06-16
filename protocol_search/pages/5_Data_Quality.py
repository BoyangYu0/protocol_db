from __future__ import annotations

import pandas as pd
import streamlit as st

from protocol_search.index_sqlite import rebuild_index
from protocol_search.paths import QUALITY_REPORT_CSV, QUALITY_REPORT_JSON
from protocol_search.quality import build_quality_report


st.set_page_config(page_title="Data Quality", layout="wide")
st.title("Data Quality")

col1, col2 = st.columns(2)
if col1.button("Rebuild index"):
    count, issues = rebuild_index()
    st.success(f"Indexed {count}; schema issues {len(issues)}")
if col2.button("Export review report"):
    build_quality_report()
    st.success("Review report exported")

report = build_quality_report()
for name, rows in report.items():
    st.header(name.replace("_", " ").title())
    st.caption(f"{len(rows)} rows")
    if rows:
        st.dataframe(pd.DataFrame(rows), use_container_width=True)

st.download_button("Download JSON report", QUALITY_REPORT_JSON.read_text(encoding="utf-8"), file_name="data_quality_report.json")
st.download_button("Download CSV report", QUALITY_REPORT_CSV.read_text(encoding="utf-8"), file_name="data_quality_report.csv")

