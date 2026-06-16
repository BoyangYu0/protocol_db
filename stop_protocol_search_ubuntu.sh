#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
if [ -x ".venv_protocol_search/bin/python" ]; then
  .venv_protocol_search/bin/python protocol_search/stop_app.py
elif command -v python3 >/dev/null 2>&1; then
  python3 protocol_search/stop_app.py
else
  python protocol_search/stop_app.py
fi
