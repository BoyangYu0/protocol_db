from __future__ import annotations

import base64
import mimetypes
import re
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from .paths import SOURCE_RAW_DIR, source_path


TEXT_SUFFIXES = {".txt", ".md", ".markdown", ".json", ".log"}
PDF_SUFFIXES = {".pdf"}
PS_SUFFIXES = {".ps", ".eps"}


def all_source_files() -> list[Path]:
    return sorted([p for p in SOURCE_RAW_DIR.glob("*") if p.is_file()], key=lambda p: p.name.casefold())


def safe_source_path(source_file: Optional[str]) -> Optional[Path]:
    path = source_path(source_file)
    if not path:
        return None
    try:
        path.resolve().relative_to(SOURCE_RAW_DIR.resolve())
    except ValueError:
        return None
    return path


def viewer_url(source_file: Optional[str]) -> str:
    if not source_file:
        return "./Source_Files"
    return f"./Source_Files?file={quote(Path(source_file).name)}"


def source_link_markdown(source_file: Optional[str], label: str = "Open source") -> str:
    path = safe_source_path(source_file)
    if not path:
        return "Source unavailable"
    return f"[{label}]({viewer_url(path.name)})"


def source_button(source_file: Optional[str], key_prefix: str) -> bool:
    import streamlit as st

    path = safe_source_path(source_file)
    key_source = re.sub(r"[^a-zA-Z0-9_]+", "_", f"{key_prefix}_{source_file or 'missing'}")
    if not path:
        st.button("Open source", key=key_source, disabled=True)
        return False
    if st.button("Open source", key=key_source):
        st.session_state["selected_source_file"] = path.name
        st.switch_page("pages/6_Source_Files.py")
        return True
    return False


def read_text_preview(path: Path, max_chars: int = 200_000) -> str:
    for encoding in ("utf-8", "latin-1", "cp1252"):
        try:
            text = path.read_text(encoding=encoding, errors="replace")
            return text[:max_chars]
        except UnicodeDecodeError:
            continue
    return path.read_bytes()[:max_chars].decode("utf-8", errors="replace")


def data_uri(path: Path) -> str:
    mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"
