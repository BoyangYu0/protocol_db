from __future__ import annotations

import os
from pathlib import Path
from typing import Optional


PACKAGE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = PACKAGE_ROOT.parent


def _configured_path(variable: str, default: Path) -> Path:
    value = os.environ.get(variable, "").strip()
    return Path(value).expanduser().resolve() if value else default.resolve()


APP_DATA_DIR = _configured_path("PROTOCOL_SEARCH_APP_DATA_DIR", PACKAGE_ROOT / "data")
APP_REGISTRY_DIR = APP_DATA_DIR / "registry"
APP_INDEX_DIR = APP_DATA_DIR / "search_index"

SOURCE_DATA_DIR = _configured_path("PROTOCOL_SEARCH_SOURCE_DATA_DIR", REPO_ROOT / "data")
SOURCE_NORMALIZED_DIR = _configured_path("PROTOCOL_SEARCH_NORMALIZED_DIR", SOURCE_DATA_DIR / "normalized")
SOURCE_RAW_DIR = _configured_path("PROTOCOL_SEARCH_RAW_DIR", SOURCE_DATA_DIR / "raw")
SOURCE_REGISTRY_DIR = _configured_path("PROTOCOL_SEARCH_REGISTRY_DIR", SOURCE_DATA_DIR)
SOURCE_LABEL_REGISTRY = SOURCE_REGISTRY_DIR / "label_registry.json"
SOURCE_LABEL_CORRECTIONS = SOURCE_REGISTRY_DIR / "label_corrections.json"
CONFIG_PROFESSORS = _configured_path("PROTOCOL_SEARCH_PROFESSOR_CONFIG", REPO_ROOT / "config" / "professors.yaml")

MANUAL_NAME_CORRECTIONS = APP_REGISTRY_DIR / "manual_name_corrections.json"
MANUAL_QUESTION_PROFESSOR_CORRECTIONS = APP_REGISTRY_DIR / "manual_question_professor_corrections.json"
LABEL_REGISTRY_CORRECTED = APP_REGISTRY_DIR / "label_registry_corrected.json"
PROFESSOR_REVIEW_QUEUE = APP_REGISTRY_DIR / "professor_review_queue.json"
SCHEMA_ISSUES = APP_REGISTRY_DIR / "schema_issues.json"
QUALITY_REPORT_JSON = APP_REGISTRY_DIR / "data_quality_report.json"
QUALITY_REPORT_CSV = APP_REGISTRY_DIR / "data_quality_report.csv"

SQLITE_PATH = APP_INDEX_DIR / "protocols.sqlite"


def ensure_dirs() -> None:
    APP_REGISTRY_DIR.mkdir(parents=True, exist_ok=True)
    APP_INDEX_DIR.mkdir(parents=True, exist_ok=True)


def source_path(source_file: Optional[str]) -> Optional[Path]:
    if not source_file:
        return None
    path = Path(source_file)
    if path.is_absolute():
        return path
    return SOURCE_RAW_DIR / path
