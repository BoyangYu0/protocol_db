# PhD Protocol Search

This package is a private, offline copy of the PhD Protocol Search website and its protocol data.

## Open the search website

1. Extract the zip file completely.
2. Open `START_HERE_Run_PhD_Protocol_Search.html` in a current browser.

Keep the HTML file and the `original_protocols` folder together. The website runs locally and does not require Python, Node.js, a database server, or an internet connection.

## Find the source protocols

The unchanged source documents are stored in:

- `original_protocols/raw/` — original PDF, text, Markdown, and PostScript files.
- `original_protocols/normalized/` — structured JSON records derived from the source documents.

In each result, the source filename is the link to the original protocol. Supporting browsers also try to highlight the corresponding sentence when the source opens. Matching search terms are highlighted in the question, follow-ups, original wording, translated/regularised wording, recommendations, and comments.

## Review the data

- Use **Review** to inspect professor names and metadata that may need correction.
- Use **Data Quality** to inspect unidentified professors, uncertain follow-up links, missing information, and other warnings.
- Review changes are saved only in the current browser. Export the review patch when finished so it can be checked and merged by a maintainer.

## Add a new protocol

1. Open **Add Protocol**.
2. Import or paste the protocol text and complete the metadata fields.
3. Review the drafted questions, follow-ups, professor names, topics, tags, recommendations, and source information.
4. Save the accepted draft locally, then export the protocol patch JSON.
5. Send the patch and original source document to the maintainer through an approved private channel. Never submit protocol data to the public source-code repository.

The offline website cannot directly modify the central database.

## Contact and source code

Boyang Yu  
Email: [karl_ychen@outlook.com](mailto:karl_ychen@outlook.com)  
Git: [https://github.com/BoyangYu0/protocol_db](https://github.com/BoyangYu0/protocol_db)
