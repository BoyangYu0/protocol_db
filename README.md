# PhD Protocol Search — Source Repository

Source code for two local search implementations:

- `phd_protocol_search_web/` — preferred static React/TypeScript application and private offline deliverable builder.
- `protocol_search/` — Python/Streamlit maintainer application with a generated local SQLite full-text index.

This Git repository intentionally contains **no raw protocols, normalized protocol records, generated search database, browser data bundle, or private distribution ZIP**.

## Private data layout

Keep the private corpus outside this repository:

```text
private_protocol_data/
├── raw/                 # unchanged source documents
├── normalized/          # reviewed structured JSON
└── registry/
    ├── label_registry.json
    └── label_corrections.json
```

Generated Python indexes and web bundles must also remain outside Git or in ignored build directories. Never edit raw files to repair search behavior.

## Configure an external corpus

Both stacks understand these environment variables:

- `PROTOCOL_SEARCH_SOURCE_DATA_DIR` — directory containing `raw/` and `normalized/`.
- `PROTOCOL_SEARCH_REGISTRY_DIR` — directory containing the two registry JSON files.
- `PROTOCOL_SEARCH_APP_DATA_DIR` — private generated registry/index directory.
- `PROTOCOL_SEARCH_PROFESSOR_CONFIG` — optional override for `config/professors.yaml`.

If the variables are not set, developer commands look for the legacy ignored paths `data/` and `protocol_search/data/`.

## Python maintainer search

```bash
python -m pip install -r protocol_search/requirements.txt
PYTHONPATH=protocol_search python -m protocol_search.index_sqlite
PYTHONPATH=protocol_search python -m streamlit run protocol_search/app.py
```

The Python engine uses normalized exact alias keys, refuses ambiguous aliases unless an explicit manual correction resolves them, separates clear compound questions, merges only exact nearby follow-up duplicates, and maps search facets to a controlled physics taxonomy.

## Static web source

```bash
cd phd_protocol_search_web
npm install
npm run test
npm run build
npm run build:single-file
```

The generated bundle, database-derived JSON, `dist/`, original protocols, and private ZIP are deliberately ignored and must not be pushed to GitHub. Private users receive a local ZIP containing `START_HERE_Run_PhD_Protocol_Search.html` and the separately maintained private data folders.

## Validate against private raw files

Run the validator with paths outside the repository:

```bash
python scripts/validate_private_search.py \
  --source-data-dir /private/path/private_protocol_data \
  --registry-dir /private/path/private_protocol_data/registry
```

It builds a temporary index outside Git, checks schema loading, verifies that indexed protocols and smoke-test results resolve to existing raw files, runs representative searches, prints aggregate results, and removes the temporary index.

## Tests and privacy audit

```bash
PYTHONPATH=protocol_search python -m pytest
cd phd_protocol_search_web && npm run test
git ls-files
```

Python tests use a synthetic temporary corpus; they do not require or reproduce private protocols. Before sharing or pushing, confirm that tracked files contain no `data/`, raw document formats, SQLite files, generated bundles, or distributions. Removing a sensitive file from the current tree does not remove it from existing Git history; history remediation must be handled deliberately before public redistribution.

## Contact

Boyang Yu — [karl_ychen@outlook.com](mailto:karl_ychen@outlook.com)
Git: [https://github.com/BoyangYu0/protocol_db](https://github.com/BoyangYu0/protocol_db)
