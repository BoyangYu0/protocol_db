# Private Data Layout

Protocol data is not part of this repository. Both search stacks read the same externally maintained corpus:

```text
private_protocol_data/
├── raw/
├── normalized/
└── registry/
    ├── label_registry.json
    └── label_corrections.json
```

Set `PROTOCOL_SEARCH_SOURCE_DATA_DIR` to `private_protocol_data`, set `PROTOCOL_SEARCH_REGISTRY_DIR` to its `registry` directory, and set `PROTOCOL_SEARCH_APP_DATA_DIR` to a private writable location for generated indexes and review reports.

`npm run inspect-data` writes only the ignored local file `phd_protocol_search_web/generated_inspection.json`; it does not update tracked documentation with private filenames, identifiers, counts, or sample records.
