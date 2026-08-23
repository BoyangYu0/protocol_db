# Python Protocol Search

Maintainer-oriented Streamlit and SQLite implementation. It reads private normalized JSON, resolves professor aliases, cleans search facets, generates a disposable SQLite FTS index, and keeps links back to unchanged raw source files.

## Data is external

Do not add protocol data under Git. Configure:

```text
PROTOCOL_SEARCH_SOURCE_DATA_DIR   private directory with raw/ and normalized/
PROTOCOL_SEARCH_REGISTRY_DIR      private registry directory
PROTOCOL_SEARCH_APP_DATA_DIR      private generated registry/index directory
```

The legacy defaults `../data/` and `protocol_search/data/` remain supported but are ignored by Git.

## Run

```bash
python -m pip install -r protocol_search/requirements.txt
PYTHONPATH=protocol_search python -m protocol_search.index_sqlite
PYTHONPATH=protocol_search python -m streamlit run protocol_search/app.py
```

Windows and Linux launchers at the repository root use the same environment variables.

## Cleanup and alias policy

- Alias matching uses normalized exact keys, including Unicode/ASCII variants.
- Canonical names and all configured metadata aliases are searchable.
- An ambiguous alias is not assigned implicitly; add an explicit correction before it resolves.
- Aggregate labels such as committees or slash-separated names resolve to the unidentified bucket rather than a person.
- Clear compound prompts are separated into a main question and follow-ups.
- A nearby standalone question is merged only when it exactly duplicates an explicit follow-up from the same canonical professor.
- Fields, subfields, topics, and tags use controlled physics terms shared in policy with the static application.
- Raw and normalized input files are read-only; generated registries and indexes are written under `PROTOCOL_SEARCH_APP_DATA_DIR`.

## Manual corrections

Generated/manual correction files live under:

```text
$PROTOCOL_SEARCH_APP_DATA_DIR/registry/
```

The source registry is read from `PROTOCOL_SEARCH_REGISTRY_DIR`. Review ambiguous aliases and unidentified professor labels before accepting a correction.

## Validate and test

Private integration validation:

```bash
python scripts/validate_private_search.py \
  --source-data-dir /private/path/private_protocol_data \
  --registry-dir /private/path/private_protocol_data/registry
```

Synthetic unit tests:

```bash
PYTHONPATH=protocol_search python -m pytest
```

The validation index is temporary and is never written to the repository.
