from __future__ import annotations

import atexit
import json
import os
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP_ROOT = ROOT / "protocol_search"
sys.path.insert(0, str(APP_ROOT))

_PRIVATE_TEST_ROOT = tempfile.TemporaryDirectory(prefix="protocol_search_tests_")
atexit.register(_PRIVATE_TEST_ROOT.cleanup)
TEST_ROOT = Path(_PRIVATE_TEST_ROOT.name)
SOURCE_ROOT = TEST_ROOT / "source"
APP_DATA_ROOT = TEST_ROOT / "app_data"
(SOURCE_ROOT / "raw").mkdir(parents=True)
(SOURCE_ROOT / "normalized").mkdir(parents=True)
(APP_DATA_ROOT / "registry").mkdir(parents=True)

os.environ["PROTOCOL_SEARCH_SOURCE_DATA_DIR"] = str(SOURCE_ROOT)
os.environ["PROTOCOL_SEARCH_APP_DATA_DIR"] = str(APP_DATA_ROOT)

(SOURCE_ROOT / "raw" / "synthetic_protocol.txt").write_text(
    "Synthetic test fixture. Detector calibration and the CKM matrix are discussed.",
    encoding="utf-8",
)
(SOURCE_ROOT / "label_registry.json").write_text(
    json.dumps({"professors": ["A. Example", "unknown"], "fields": ["particle physics"], "experiments": ["ATLAS"], "tags": ["CKM"]}),
    encoding="utf-8",
)
(SOURCE_ROOT / "label_corrections.json").write_text(json.dumps({"professors": {"A. Example": "Ada Example"}}), encoding="utf-8")
(APP_DATA_ROOT / "registry" / "manual_name_corrections.json").write_text(
    json.dumps(
        {
            "professors": {"A. Example": "Ada Example", "Prof. Example": "Ada Example"},
            "professor_metadata": {
                "Ada Example": {"aliases": ["A. Example", "Prof. Example", "Shared Alias"], "fields": ["particle physics", "detector"], "theory_experiment": "experiment"},
                "Grace Example": {"aliases": ["G. Example", "Shared Alias"], "fields": ["particle theory"], "theory_experiment": "theory"},
            },
        }
    ),
    encoding="utf-8",
)
(SOURCE_ROOT / "normalized" / "synthetic_protocol.json").write_text(
    json.dumps(
        {
            "protocol_id": "synthetic_protocol",
            "source_file": "synthetic_protocol.txt",
            "detected_professors": ["A. Example"],
            "questions": [
                {
                    "question_id": "Q1",
                    "question_text": "How is detector calibration performed? Why is it important?",
                    "original_question_text": "How is detector calibration performed? Why is it important?",
                    "professor": "A. Example",
                    "fields": ["detector physics"],
                    "experiments": ["ATLAS"],
                    "tags": ["calibration"],
                    "followups": ["How does calibration affect the CKM measurement?"],
                    "confidence": 0.9,
                }
            ],
            "study_recommendations": [
                {"recommendation_id": "R1", "recommendation_text": "Review detector calibration before the defense.", "related_question_id": "Q1", "confidence": 0.9}
            ],
            "professor_comments": [],
        }
    ),
    encoding="utf-8",
)
