from pathlib import Path
from typing import Dict, List, Tuple
import re
import yaml
from unidecode import unidecode


TECHNICAL_ABBREVIATION_BLOCKLIST = {
    "SM",
    "BSM",
    "QFT",
    "QED",
    "QCD",
    "CKM",
    "PMNS",
    "BDT",
    "DNN",
    "NN",
    "ML",
    "AI",
    "FEI",
    "FSP",
    "MC",
    "PDF",
    "CL",
    "CLS",
    "UL",
    "BR",
    "EFT",
    "WET",
    "LEFT",
    "HEP",
    "LHC",
    "ATLAS",
    "CMS",
    "KEK",
    "LMU",
}


def normalize_key(text: str) -> str:
    """
    Normalization used for matching aliases.

    Examples:
    Enßlin -> ensslin
    Prof. Kuhr -> prof kuhr
    """
    text = unidecode(text)
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


class ProfessorNormalizer:
    def __init__(self, config_path: Path):
        self.config_path = config_path
        self.professors = self._load_professors(config_path)
        self.alias_to_canonical = self._build_alias_map()
        self.canonical_names = {
            p["canonical_name"] for p in self.professors
        }

    def _load_professors(self, path: Path) -> List[dict]:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
        return data.get("professors", [])

    def _build_alias_map(self) -> Dict[str, str]:
        alias_map = {}

        for prof in self.professors:
            canonical = prof["canonical_name"]
            aliases = prof.get("aliases", [])

            alias_map[normalize_key(canonical)] = canonical

            for alias in aliases:
                alias_map[normalize_key(alias)] = canonical

        return alias_map

    def extract_inline_abbreviations(self, text: str) -> Dict[str, str]:
        """
        Extract definitions like:

        Thomas Kuhr (TK)
        Lukas Heinrich (LH)
        Torsten Enßlin (TE)

        Returns:
            {"TK": "Thomas Kuhr", "LH": "Lukas Heinrich"}
        """

        pattern = re.compile(
            r"\b([A-ZÄÖÜ][A-Za-zÄÖÜäöüßéèàç\-]+"
            r"(?:\s+[A-ZÄÖÜ][A-Za-zÄÖÜäöüßéèàç\-]+){1,3})"
            r"\s*\(([A-ZÄÖÜ]{2,5})\)"
        )

        abbr_map = {}

        for full_name, abbr in pattern.findall(text):
            abbr = abbr.strip()

            if abbr in TECHNICAL_ABBREVIATION_BLOCKLIST:
                continue

            canonical = self.resolve_name(full_name)

            if canonical:
                abbr_map[abbr] = canonical
            else:
                abbr_map[abbr] = full_name.strip()

        return abbr_map

    def resolve_name(self, raw_name: str) -> str | None:
        key = normalize_key(raw_name)
        return self.alias_to_canonical.get(key)

    def replace_abbreviations(self, text: str, abbr_map: Dict[str, str]) -> str:
        """
        Replace only abbreviation tokens that were explicitly introduced.
        """

        for abbr, canonical in sorted(
            abbr_map.items(),
            key=lambda item: len(item[0]),
            reverse=True,
        ):
            text = re.sub(
                rf"\b{re.escape(abbr)}\b",
                canonical,
                text,
            )

        return text

    def normalize_known_aliases(self, text: str) -> Tuple[str, List[dict]]:
        """
        Replace known aliases like "Prof. Kuhr" or "Ensslin" with canonical names.

        Returns:
            normalized_text, professor_mentions
        """

        mentions = []

        # Sort longer aliases first to avoid "Kuhr" replacing inside "Prof. Kuhr".
        alias_items = sorted(
            self.alias_to_canonical.items(),
            key=lambda item: len(item[0]),
            reverse=True,
        )

        normalized_text = text

        for alias_key, canonical in alias_items:
            if len(alias_key) <= 1:
                continue

            # Convert normalized alias key back to a flexible regex.
            # Example:
            # "prof kuhr" -> r"\bprof\.?\s+kuhr\b"
            parts = alias_key.split()
            pattern = r"\b" + r"\.?\s+".join(map(re.escape, parts)) + r"\b"

            def repl(match):
                raw = match.group(0)
                mentions.append(
                    {
                        "raw": raw,
                        "canonical_name": canonical,
                        "method": "alias",
                        "confidence": 0.95,
                    }
                )
                return canonical

            normalized_text = re.sub(
                pattern,
                repl,
                normalized_text,
                flags=re.IGNORECASE,
            )

        return normalized_text, mentions

    def normalize_professors(self, text: str) -> Tuple[str, Dict[str, str], List[dict]]:
        """
        Full professor normalization pipeline.

        1. Extract inline abbreviation definitions.
        2. Replace introduced abbreviations.
        3. Replace configured aliases.
        """

        abbr_map = self.extract_inline_abbreviations(text)
        text = self.replace_abbreviations(text, abbr_map)
        text, mentions = self.normalize_known_aliases(text)

        for abbr, canonical in abbr_map.items():
            mentions.append(
                {
                    "raw": abbr,
                    "canonical_name": canonical,
                    "method": "inline_abbreviation",
                    "confidence": 0.98,
                }
            )

        return text, abbr_map, mentions