# PhD Protocol Search

Local Streamlit search app for defense protocol preparation. The JSON files in `../data/normalized` remain the source of truth; generated registries and SQLite indexes are written separately under `protocol_search/data`.

## Quick Start

```bash
python -m pip install -r protocol_search/requirements.txt
PYTHONPATH=protocol_search python3 -m protocol_search.index_sqlite
PYTHONPATH=protocol_search python -m streamlit run protocol_search/app.py
```

## Launchers

Ubuntu, Linux, or WSL2:

```bash
./run_protocol_search_ubuntu.sh
```

Stop it:

```bash
./stop_protocol_search_ubuntu.sh
```

Windows:

```bat
run_protocol_search_windows.bat
```

Stop it:

```bat
stop_protocol_search_windows.bat
```

These launchers start the app detached, so `Ctrl+C` in the terminal will not stop the Streamlit process. Open:

```text
http://localhost:8501
```

You can pass a different port:

```bash
./run_protocol_search_ubuntu.sh 8502
```

The Ubuntu/Linux launcher keeps the terminal open and prints both:

```text
http://localhost:<port>
http://127.0.0.1:<port>
```

In WSL2, copy one of those URLs into the Windows browser if automatic opening does not work.

The launchers require Python 3.9+ and create a local virtual environment in `.venv_protocol_search`, so users do not need `uv` or global Python packages.

or on Windows:

```bat
run_protocol_search_windows.bat 8502
```

## Setup in Windows 11

Either run the Windows batch file from an extracted copy of this project, or use WSL2 and the Ubuntu/Linux launcher. From Windows, open the printed local Streamlit URL in a browser.

## Rebuild the Index

```bash
PYTHONPATH=protocol_search python3 -m protocol_search.index_sqlite
```

The app also has a `Rebuild index` button. The SQLite database is generated at `protocol_search/data/search_index/protocols.sqlite`.

## Add a Protocol

Open the `Add Protocol` page, fill the structured fields, optionally paste narrative text, and submit. The page writes a normalized JSON record to `data/normalized` and rebuilds the index.

## Edit Manual Corrections

Professor correction inputs are:

- Existing legacy file: `data/label_corrections.json`
- App-specific file: `protocol_search/data/registry/manual_name_corrections.json`

After editing either file, rebuild the index. The generated corrected registry is written to `protocol_search/data/registry/label_registry_corrected.json`. Low-confidence names and ambiguous aliases are written to `protocol_search/data/registry/professor_review_queue.json`.

## Data Quality

Open the `Data Quality` page to review:

- unknown professors
- ambiguous aliases
- low-confidence follow-up links
- schema validation failures
- missing source files

The page exports JSON and CSV review reports under `protocol_search/data/registry`.

## Tests

```bash
python -m pip install -r protocol_search/requirements.txt
PYTHONPATH=protocol_search python -m pytest
```

## Current Data Layout

- Raw source protocols: `data/raw`
- Existing normalized records: `data/normalized`
- Existing label registry: `data/label_registry.json`
- Existing manual corrections: `data/label_corrections.json`
- Generated corrected registry: `protocol_search/data/registry/label_registry_corrected.json`
- Generated review queue: `protocol_search/data/registry/professor_review_queue.json`
- Generated SQLite FTS index: `protocol_search/data/search_index/protocols.sqlite`
