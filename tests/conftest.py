from __future__ import annotations

import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP_ROOT = ROOT / "protocol_search"
sys.path.insert(0, str(APP_ROOT))

