# Repository Instructions

This repository contains the original PhD protocol data pipeline plus a static browser rewrite under `phd_protocol_search_web/`.

## Data Safety

- Preserve original source and normalized data.
- Do not overwrite `data/normalized/*.json`, `data/label_registry.json`, raw source files, or the existing generated database unless explicitly asked.
- Keep repaired/generated web artifacts separate under `phd_protocol_search_web/generated/` and `phd_protocol_search_web/public/generated/`.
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
  - `cd phd_protocol_search_web && npm run build-data`
  - `cd phd_protocol_search_web && npm run test`
  - `cd phd_protocol_search_web && npm run build`
- If `tsx` cannot create its IPC pipe in the sandbox, rerun the relevant npm script with approval rather than changing project behavior.
