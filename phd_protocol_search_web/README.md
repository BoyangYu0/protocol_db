# PhD Protocol Search Web

Static offline-first browser app for searching the private PhD protocol corpus. Source code is kept in this repository; normalized JSON, source documents, generated browser bundles, and private distributions remain outside Git.

## If You Only Have the Distribution Zip

1. Extract the zip.
2. Open `START_HERE_Run_PhD_Protocol_Search.html` in a modern browser.
3. Keep the HTML file beside `generated/` and `original_protocols/`; no internet connection or database server is needed.

The private distribution includes the searchable app, generated search data, normalized protocol JSON, and unchanged original source files under `original_protocols/`. These files are not part of the Git repository.

## Requirements

- Node.js 22 or recent LTS
- npm
- WSL2 is preferred when this repository already lives in WSL2

End users of the built app do not need Python, Conda, Streamlit, FastAPI, Flask, pandas, native SQLite drivers, or a database server.

## Setup

Set `PROTOCOL_SEARCH_SOURCE_DATA_DIR` to the external private directory containing `raw/` and `normalized/`, and set `PROTOCOL_SEARCH_REGISTRY_DIR` to its registry directory before running data-dependent commands.

WSL2:

```bash
cd /home/boyang/protocol_db/phd_protocol_search_web
npm install
npm run inspect-data
npm run build-data
npm run dev
```

Windows 11 PowerShell:

```powershell
cd C:\path\to\protocol_db\phd_protocol_search_web
npm install
npm run inspect-data
npm run build-data
npm run dev
```

## Scripts

- `npm run inspect-data`: summarizes the configured private corpus and writes only the ignored local file `generated_inspection.json`.
- `npm run build-data`: reads the configured external `normalized/` directory, applies registry/follow-up/recommendation normalization, and writes ignored generated static artifacts.
- `npm run dev`: starts the Vite development server.
- `npm run build`: runs `build-data` and builds static files into `dist/`.
- `npm run test`: runs Vitest coverage for schemas, registry correction, follow-up repair, recommendation extraction, traceability search, and patches.

## Generated Files

The build script writes generated artifacts to:

- `generated/protocol_bundle.json`
- `generated/minisearch_index.json`
- `generated/label_registry_corrected.json`
- `generated/professor_review_queue.json`
- `generated/data_quality_report.json`
- `generated/low_confidence_followups.json`
- `generated/taxonomy_registry.json` (controlled fields, subfields, topics, tags, and their aliases)
- matching files under `public/generated/` for the browser app

Original data files are not overwritten.

The generated bundle also regularises metadata into a controlled physics taxonomy, separates clear compound prompts into main questions and follow-ups, and merges only exact nearby duplicates that are already explicitly linked as follow-ups. Every changed question keeps inspectable repair notes with old and new values, reason, confidence, and evidence.

## Distribution

Private offline build:

```bash
npm run build
npm run build:single-file
```

Do not deploy protocol data to a public or unlisted URL. Package the reviewed build as a local ZIP for authorized private users.

Local zip:

```bash
npm run build
npm run build:single-file
```

Zip the `dist/` directory plus this README if desired. When source protocols are included, place them under `dist/original_protocols/` so the built app remains separate from the source pipeline. Confirm redistribution is allowed before sharing raw PDFs or sensitive exam protocols.

## Add Protocol Workflow

The Add Protocol page can import a plain text or Markdown protocol, auto-draft structured protocol JSON, validate it with Zod, store the reviewed draft in the current browser/local storage, make it searchable locally after reload, and export `protocol_patch_YYYYMMDD_HHMM.json`.

The automation recognizes professor headings such as `Professor Name:`, extracts lines that end in question marks as questions, attaches cue phrases such as `also`, `then`, or `follow-up` as medium-confidence follow-ups, extracts advice-like sentences as recommendations, and reuses the current professor registry for canonical names, fields, labels, and institute information.

A maintainer must review accepted patches, import them into source JSON, commit the change, and rebuild the app. The static browser app cannot update the central repository by itself.

## Review Page

The Review page is for checking and updating basic professor metadata before a new generation is published. It sorts uncertain entries first and clear or reviewed entries later. Use the search box to find names, aliases, institutes, fields, warnings, or evidence.

Review edits are local to the browser until exported. Use `Export review patch` to create `manual_name_corrections_review_patch.json`, then merge the reviewed `professors` and `professor_metadata` sections into `$PROTOCOL_SEARCH_APP_DATA_DIR/registry/manual_name_corrections.json` in private storage.

## Self-Maintained Generation Workflow

Use this loop for each new generation of the database:

1. Collect new raw protocols in the external private `raw/` directory. If redistribution is not allowed, keep only source references in the normalized record.
2. Open the app and use Add Protocol to import/paste each new protocol.
3. Review the auto-drafted JSON in the page. Fix professor names, follow-up links, source locations, tags, topics, and recommendations before accepting it.
4. Export a patch file and keep it with the source submission record.
5. For accepted patches, copy each reviewed protocol object into the external private `normalized/{protocol_id}.json` directory.
6. Add professor aliases, institute evidence, fields, subfields, and theory/experiment/mixed labels to `$PROTOCOL_SEARCH_APP_DATA_DIR/registry/manual_name_corrections.json` when the Data Quality page flags uncertainty.
7. Use the Review page to search and check uncertain professor metadata. Export and merge accepted review patches.
8. Run:

```bash
npm run inspect-data
npm run build
npm run build:single-file
npm run test
```

9. Inspect the Data Quality page in the rebuilt app. Resolve or document unknown professors, ambiguous aliases, low-confidence follow-ups, missing source files, and unlinked recommendations.
10. Copy original protocols into `dist/original_protocols/` only when redistribution is allowed.
11. Zip `dist/` and distribute the new generation. Users should open `START_HERE_Run_PhD_Protocol_Search.html`.

## Registry Corrections

Manual corrections are read from the configured external registry and ignored local app-data directory, especially:

- `$PROTOCOL_SEARCH_REGISTRY_DIR/label_registry.json`
- `$PROTOCOL_SEARCH_REGISTRY_DIR/label_corrections.json`
- `$PROTOCOL_SEARCH_APP_DATA_DIR/registry/manual_name_corrections.json`
- `../config/professors.yaml`

Low-confidence or ambiguous identities are emitted to `generated/professor_review_queue.json`.

## Privacy

Hidden or unlisted public URLs are not access control. Do not publish sensitive exam protocols on a public host unless the data has been reviewed and sanitized. The default build includes source file names, ids, extracted original sentences, and traceability metadata, but not raw PDFs.

The repository `.gitignore` intentionally excludes root `data/`, built distributions, generated browser bundles, raw document formats, local zips, and review exports. Keep it that way for GitHub sync unless the data has been explicitly approved for publication.

## Future Desktop Wrapper

A Tauri wrapper can be added later around the same frontend after the browser app stabilizes. App logic should remain shared with the static frontend.
