from pathlib import Path
from typing import List, Tuple
import re
import fitz
import subprocess
import tempfile

def normalize_whitespace(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def read_txt_or_md(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="ignore")

def read_pdf(path: Path) -> str:
    doc = fitz.open(path)
    pages = []
    for i, page in enumerate(doc):
        text = page.get_text()
        pages.append(f"\n\n--- Page {i + 1} ---\n\n{text}")
    return "\n".join(pages)


def clean_ps_text(text: str) -> str:
    # Remove control characters except normal newlines/tabs
    text = re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", "", text)

    # Normalize line endings
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    # Fix excessive whitespace
    text = re.sub(r"[ \t]+", " ", text)

    # Join single-letter line breaks caused by broken PS extraction:
    # W\narum -> Warum
    text = re.sub(r"\b([A-Za-zÄÖÜäöüß])\n(?=[a-zäöüß])", r"\1", text)

    # Join words broken by line wrapping:
    # pro-\nduziert -> produziert
    text = re.sub(r"-\n(?=[a-zäöüß])", "", text)

    # Join suspicious intra-word line breaks:
    # dur \nh -> durch
    text = re.sub(r"(?<=[a-zäöüß])\s*\n\s*(?=[a-zäöüß])", "", text)

    # But keep paragraph-like breaks
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


def read_ps(path: Path) -> str:
    """
    Extract text from PostScript using ps2ascii.
    This is usually better than PS -> PDF -> PyMuPDF for old TeX-generated .ps files.
    Doesn't work very well on Protokoll_Marion.ps.. manually converted and translated its text with ChatGPT.
    """
    try:
        result = subprocess.run(
            ["ps2ascii", str(path)],
            check=True,
            capture_output=True,
        )
    except FileNotFoundError:
        raise RuntimeError(
            "ps2ascii/Ghostscript is not installed. Run: sudo apt install ghostscript"
        )
    except subprocess.CalledProcessError as e:
        raise RuntimeError(
            f"ps2ascii failed for {path.name}:\n{e.stderr.decode(errors='ignore')}"
        )

    # Try common encodings
    raw = result.stdout
    for enc in ["utf-8", "latin1", "cp1252"]:
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode("utf-8", errors="ignore")

    return clean_ps_text(text)

def read_raw_file(path: Path) -> str:
    suffix = path.suffix.lower()

    if suffix in {".txt", ".md"}:
        return read_txt_or_md(path)
    elif suffix == ".pdf":
        return read_pdf(path)
    elif suffix in {".ps", ".eps"}:
        return read_ps(path)
    else:
        raise ValueError(f"Unsupported file type: {path}")

    raise ValueError(f"Unsupported file type: {path}")