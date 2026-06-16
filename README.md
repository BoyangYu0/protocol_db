# PhD Protocol Search

Local Streamlit search app for PhD defense protocol preparation.

## Quick Start

### Windows

Double-click:

```text
run_protocol_search_windows.bat
```

The script installs dependencies with Python/pip, rebuilds the search index, starts the app in the background, and opens:

```text
http://localhost:8501
```

To stop the app, double-click:

```text
stop_protocol_search_windows.bat
```

### Ubuntu, Linux, or WSL2

Run from the extracted project folder:

```bash
./run_protocol_search_ubuntu.sh
```

The script creates a local virtual environment in `.venv_protocol_search`, installs dependencies with Python/pip, rebuilds the search index, starts the app in the background, and tries to open:

```text
http://localhost:8501
```

It also prints `http://127.0.0.1:8501` as a fallback and keeps the terminal open. In WSL2, copy one of the printed URLs into the Windows browser if automatic opening does not work.

To stop the app:

```bash
./stop_protocol_search_ubuntu.sh
```

Use another port if needed:

```bash
./run_protocol_search_ubuntu.sh 8502
```

or on Windows:

```bat
run_protocol_search_windows.bat 8502
```

## Requirements

Python 3.9+ is required. The launchers install package dependencies into a local virtual environment, so users do not need `uv` or global Python packages.

## Data Layout

- Raw protocol files: `data/raw`
- Normalized protocol JSON: `data/normalized`
- Label registry and corrections: `data/label_registry.json`, `data/label_corrections.json`
- App code: `protocol_search`
- Generated corrected registry: `protocol_search/data/registry`
- Generated SQLite FTS index: `protocol_search/data/search_index/protocols.sqlite`

## Manual Commands

Install dependencies:

```bash
python -m pip install -r protocol_search/requirements.txt
```

Rebuild the index:

```bash
PYTHONPATH=protocol_search python -m protocol_search.index_sqlite
```

Run tests:

```bash
PYTHONPATH=protocol_search python -m pytest
```

More detailed notes are in [protocol_search/README.md](protocol_search/README.md).
