#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${1:-8501}"
ADDRESS="${2:-127.0.0.1}"
export PYTHONPATH="protocol_search:${PYTHONPATH:-}"
URL="http://localhost:${PORT}"
URL_127="http://127.0.0.1:${PORT}"

echo
echo "PhD Protocol Search"
echo "==================="
echo "App URL: ${URL}"
echo "Fallback URL: ${URL_127}"
echo

find_python() {
  for candidate in python3.12 python3.11 python3.10 python3.9 python3 python; do
    if command -v "$candidate" >/dev/null 2>&1; then
      version="$("$candidate" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
      major="${version%%.*}"
      minor="${version#*.}"
      if [ "$major" -gt 3 ] || { [ "$major" -eq 3 ] && [ "$minor" -ge 9 ]; }; then
        echo "$candidate"
        return 0
      fi
    fi
  done
  return 1
}

SYSTEM_PYTHON="$(find_python || true)"
if [ -z "$SYSTEM_PYTHON" ]; then
  echo "Python 3.9+ is required, but no compatible Python was found."
  echo
  echo "Press Enter to close this launcher window."
  read -r _
  exit 1
fi

VENV_DIR=".venv_protocol_search"
if [ ! -x "$VENV_DIR/bin/python" ]; then
  echo "Creating local virtual environment in ${VENV_DIR}"
  "$SYSTEM_PYTHON" -m venv "$VENV_DIR" || {
    echo "Could not create a virtual environment."
    echo "This Python installation may not include the venv module."
    echo
    echo "Press Enter to close this launcher window."
    read -r _
    exit 1
  }
fi

PYTHON_CMD="$VENV_DIR/bin/python"
"$PYTHON_CMD" -m pip install -r protocol_search/requirements.txt || {
  echo
  echo "Warning: dependency installation returned an error."
  echo "The app may not start unless dependencies are already installed in ${VENV_DIR}."
}
"$PYTHON_CMD" -m protocol_search.index_sqlite || {
  echo
  echo "Warning: index rebuild returned an error."
  echo "Continuing anyway in case an existing index is available."
}
set +e
"$PYTHON_CMD" protocol_search/start_app.py --port "$PORT" --address "$ADDRESS"
START_EXIT="$?"
set -e

echo
if [ "$START_EXIT" -ne 0 ]; then
  echo "The app launcher returned code ${START_EXIT}."
  echo "If the app was already running, this is usually harmless."
fi
echo "App URL: ${URL}"
echo "Fallback URL: ${URL_127}"
echo "Opening ${URL}"
if command -v wslview >/dev/null 2>&1; then
  wslview "$URL" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 || true
fi
echo "The app is running in the background."
echo "To stop it, run ./stop_protocol_search_ubuntu.sh"
echo "App URL: ${URL}"
echo "Fallback URL: ${URL_127}"
echo
echo "If the browser cannot connect in WSL2, copy one of the URLs above into your Windows browser."
echo "Press Enter to close this launcher window. The app will keep running."
read -r _
