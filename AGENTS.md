# Repository Instructions

This repository contains the original PhD protocol data pipeline plus a static browser rewrite under `phd_protocol_search_web/`.

## Data Safety

- Preserve original source and normalized data in external private storage; protocol data must not be committed to this repository.
- Do not overwrite private `normalized/*.json`, registry JSON, raw source files, or an existing generated database unless explicitly asked.
- Keep repaired/generated web artifacts in ignored build directories or the separate private deliverable; remove temporary artifacts from the Git-backed core after validation.
- Every repair decision must remain inspectable with old value, new value, reason, confidence, and evidence when available.
- Maintain traceability from search results back to protocol id, source file/path, page/location if available, question, follow-ups, original sentences, extraction notes, and repair warnings.

## Static App Direction

- Prefer the static offline-first browser app in `phd_protocol_search_web/`.
- Do not add Python, Conda, Streamlit, Flask, FastAPI, Django, pandas, native sqlite3 bindings, Electron, or a backend requirement for end users.
- Use React, TypeScript, Vite, MiniSearch, Zod, Vitest, and plain CSS unless a stronger reason is documented.
- Use portable path handling through Node/TypeScript `path` utilities in scripts.
- The browser app must not pretend it can write to the central database. Add Protocol changes are local/session patches that a maintainer imports and commits.

## Validation

- Before large refactors, run the focused validation for the area touched.
- For the static app, prefer:
  - Configure `PROTOCOL_SEARCH_SOURCE_DATA_DIR`, `PROTOCOL_SEARCH_REGISTRY_DIR`, and `PROTOCOL_SEARCH_APP_DATA_DIR` to external private locations.
  - `cd phd_protocol_search_web && npm run build-data`
  - `cd phd_protocol_search_web && npm run test`
  - `cd phd_protocol_search_web && npm run build`
- If `tsx` cannot create its IPC pipe in the sandbox, rerun the relevant npm script with approval rather than changing project behavior.
