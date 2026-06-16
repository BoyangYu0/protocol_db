from pathlib import Path
import json
import re
import subprocess
import tempfile
import sys
import fitz  # PyMuPDF
from langdetect import detect

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = PROJECT_ROOT / "src"
sys.path.insert(0, str(SRC_DIR))

from protocol_db.text_io import read_raw_file, normalize_whitespace
from protocol_db.professor_normalizer import ProfessorNormalizer
from protocol_db.schema import ProtocolRecord, ProfessorMention, QuestionRecord, to_professor_mentions, StudyRecommendation, ProfessorComment

from openai_protocol_processing import process_openai

RAW_DIR = PROJECT_ROOT / "data" / "raw"
OUT_DIR = PROJECT_ROOT / "data" / "normalized"
CONFIG_PATH = PROJECT_ROOT / "config" / "professors.yaml"
CORRECTION_PATH = PROJECT_ROOT / "data" / "label_corrections.json"

OUT_DIR.mkdir(parents=True, exist_ok=True)

def infer_year(filename: str):
    match = re.search(r"(19|20)\d{2}", filename)
    return int(match.group(0)) if match else None


def infer_candidate(filename: str):
    stem = Path(filename).stem
    stem = re.sub(r"(19|20)\d{2}", "", stem)
    stem = stem.replace("_", " ").replace("-", " ")
    stem = re.sub(r"\bprotocol\b|\bprotokoll\b", "", stem, flags=re.I)
    stem = re.sub(r"\s+", " ", stem).strip()
    return stem.title() if stem else None

def make_protocol_id(path: Path) -> str:
    protocol_id = path.stem.lower()
    protocol_id = re.sub(r"[^a-zA-Z0-9]+", "_", protocol_id)
    protocol_id = protocol_id.strip("_")
    return protocol_id

def detect_language(text: str) -> str:
    sample = text[:3000]
    try:
        lang = detect(sample)
    except Exception:
        lang = "unknown"

    if lang.startswith("de"):
        return "de"
    if lang.startswith("en"):
        return "en"
    return lang

def compute_metadata_confidence(
    language_detected: bool,
    questions,
    mentions,
    candidate,
    year,
):
    score = 0.0
    max_score = 0.0

    # language
    max_score += 0.1
    if language_detected:
        score += 0.1

    # candidate/year inferred
    max_score += 0.1
    if candidate:
        score += 0.05
    if year:
        score += 0.05

    # professor normalization
    max_score += 0.2
    if mentions:
        score += 0.2 * (
            sum(m.confidence for m in mentions)
            / len(mentions)
        )

    # question extraction
    max_score += 0.6
    if questions:
        score += 0.6 * (
            sum(q.confidence for q in questions)
            / len(questions)
        )

    return round(score / max_score, 3)

def normalize_professor_mention_dict(m: dict) -> dict:
    return {
        "raw_text": m.get("raw_text") or m.get("raw") or "",
        "canonical_name": m.get("canonical_name", "unknown"),
        "confidence": m.get("confidence", 0.5),
        "method": m.get("method"),
        "start_char": m.get("start_char"),
        "end_char": m.get("end_char"),
    }


def load_label_corrections(path: Path = CORRECTION_PATH) -> dict:
    if not path.exists():
        return {
            "professors": {},
            "fields": {},
            "experiments": {},
            "tags": {},
        }

    return json.loads(path.read_text(encoding="utf-8"))


def correct_one_label(label: str, mapping: dict[str, str]) -> str:
    return mapping.get(label, label)


def correct_label_list(labels: list[str], mapping: dict[str, str]) -> list[str]:
    corrected = [correct_one_label(label, mapping) for label in labels]
    return list(dict.fromkeys(corrected))


def apply_label_corrections(record: ProtocolRecord, corrections: dict) -> ProtocolRecord:
    record.detected_professors = correct_label_list(
        record.detected_professors,
        corrections["professors"],
    )
    record.detected_fields = correct_label_list(
        record.detected_fields,
        corrections["fields"],
    )
    record.detected_experiments = correct_label_list(
        record.detected_experiments,
        corrections["experiments"],
    )
    record.detected_tags = correct_label_list(
        record.detected_tags,
        corrections["tags"],
    )

    for q in record.questions:
        q.professor = correct_one_label(q.professor, corrections["professors"])
        q.fields = correct_label_list(q.fields, corrections["fields"])
        q.experiments = correct_label_list(q.experiments, corrections["experiments"])
        q.tags = correct_label_list(q.tags, corrections["tags"])

    for c in record.professor_comments:
        c.professor = correct_one_label(c.professor, corrections["professors"])

    for r in record.study_recommendations:
        r.related_fields = correct_label_list(r.related_fields, corrections["fields"])
        r.related_experiments = correct_label_list(r.related_experiments, corrections["experiments"])
        r.related_tags = correct_label_list(r.related_tags, corrections["tags"])

    return record

def process_file(path: Path, normalizer: ProfessorNormalizer):
    protocol_id = make_protocol_id(path)

    raw_text = read_raw_file(path)
    original_text = normalize_whitespace(raw_text)

    language = detect_language(original_text)

    # Normalize professor aliases only for extraction.
    # Keep original_text as the canonical source text.
    extraction_text, abbr_map, mentions = normalizer.normalize_professors(original_text)

    processed = process_openai(
        extraction_text,
        language,
        protocol_id=protocol_id,
        source_file=path.name,
    )
    
    professor_mentions = to_professor_mentions(mentions)

    record = ProtocolRecord(
        protocol_id=protocol_id,
        candidate=infer_candidate(path.name),
        year=infer_year(path.name),
        source_file=path.name,

        original_language=processed.original_language,
        original_text=original_text,
        english_text=processed.english_text,
        short_summary=processed.short_summary,

        abbreviation_map=abbr_map,
        professor_mentions = professor_mentions,

        detected_professors=processed.detected_professors,
        detected_fields=processed.detected_fields,
        detected_experiments=processed.detected_experiments,
        detected_tags=processed.detected_tags,

        questions=[
            QuestionRecord.model_validate(q.model_dump())
            for q in processed.questions
        ],
        
        study_recommendations=[
            StudyRecommendation.model_validate(r.model_dump())
            for r in processed.study_recommendations
        ],

        professor_comments=[
            ProfessorComment.model_validate(c.model_dump())
            for c in processed.professor_comments
        ],

        metadata_confidence = compute_metadata_confidence(
            language_detected=(language != "unknown"),
            questions=[
                QuestionRecord.model_validate(q.model_dump())
                for q in processed.questions
            ],
            mentions=[
                ProfessorMention(**normalize_professor_mention_dict(mention))
                for mention in mentions
            ],
            candidate=infer_candidate(path.name),
            year=infer_year(path.name),
        ),
        extraction_model=getattr(processed, "extraction_model", None),
        extraction_version=getattr(processed, "extraction_version", "v2"),
    )
    
    corrections = load_label_corrections()
    record = apply_label_corrections(record, corrections)

    out_path = OUT_DIR / f"{record.protocol_id}.json"
    out_path.write_text(
        record.model_dump_json(indent=2),
        encoding="utf-8",
    )

    print(f"Processed {path.name} -> {out_path.relative_to(PROJECT_ROOT)}")

def main():
    normalizer = ProfessorNormalizer(CONFIG_PATH)

    supported_suffixes = {
        ".txt",
        ".md",
        ".pdf",
    }

    files = sorted(
        path for path in RAW_DIR.iterdir()
        if path.is_file() and path.suffix.lower() in supported_suffixes
    )

    if not files:
        print(f"No supported files found in {RAW_DIR}")
        return

    failures = []

    for path in files:
        try:
            process_file(path, normalizer)
        except Exception as exc:
            print(f"FAILED {path.name}: {exc}")
            failures.append((path.name, str(exc)))

    if failures:
        print("\nSome files failed:")
        for filename, error in failures:
            print(f"- {filename}: {error}")

if __name__ == "__main__":
    main()
