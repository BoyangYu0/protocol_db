from __future__ import annotations

from pathlib import Path

import streamlit as st

from protocol_search.source_files import (
    PDF_SUFFIXES,
    PS_SUFFIXES,
    TEXT_SUFFIXES,
    all_source_files,
    data_uri,
    read_text_preview,
    safe_source_path,
)


st.set_page_config(page_title="Source Files", layout="wide")
st.title("Source Files")

files = all_source_files()
file_names = [p.name for p in files]
requested = st.session_state.pop("selected_source_file", None) or st.query_params.get("file")
default_index = file_names.index(requested) if requested in file_names else 0
selected = st.selectbox("Source file", file_names, index=default_index)
path = safe_source_path(selected)

if not path or not path.exists():
    st.error("Source file not found or outside the raw data directory.")
    st.stop()

st.caption(str(path))
st.download_button("Download file", data=path.read_bytes(), file_name=path.name)

suffix = path.suffix.lower()
if suffix in TEXT_SUFFIXES:
    text = read_text_preview(path)
    if suffix in {".md", ".markdown"}:
        st.markdown(text)
    else:
        st.text_area("File content", text, height=700)
elif suffix in PDF_SUFFIXES:
    st.markdown(
        f'<iframe src="{data_uri(path)}" width="100%" height="850" style="border: 1px solid #ddd;"></iframe>',
        unsafe_allow_html=True,
    )
elif suffix in PS_SUFFIXES:
    st.info("PostScript files are shown as source text here. Download the file to view it in a PostScript/PDF viewer.")
    st.text_area("PostScript source", read_text_preview(path), height=700)
else:
    st.warning(f"No inline viewer is configured for `{suffix or 'no extension'}` files. Use the download button or local path.")
