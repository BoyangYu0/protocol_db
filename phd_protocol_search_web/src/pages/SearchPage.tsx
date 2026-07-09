import { useMemo, useState } from "react";
import { createMiniSearch, documentsForBundle, searchBundle, type StructuredFilters } from "../lib/search";
import type { DataBundle } from "../types/schemas";
import { ResultCard } from "../components/ResultCard";

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function SearchPage({ bundle }: { bundle: DataBundle }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<StructuredFilters>({});
  const miniSearch = useMemo(() => createMiniSearch(documentsForBundle(bundle)), [bundle]);
  const allQuestions = bundle.protocols.flatMap((protocol) => protocol.questions);
  const options = {
    professors: unique(allQuestions.map((q) => q.professor_canonical)),
    extracted: unique(allQuestions.map((q) => q.professor_extracted)),
    aliases: unique(allQuestions.flatMap((q) => q.professor_aliases)),
    fields: unique(allQuestions.flatMap((q) => q.professor_fields)),
    subfields: unique(allQuestions.flatMap((q) => q.professor_subfields)),
    tags: unique(allQuestions.flatMap((q) => q.tags)),
    topics: unique(allQuestions.flatMap((q) => q.topics)),
    sources: unique(bundle.protocols.map((protocol) => protocol.protocol_id))
  };
  const results = searchBundle(bundle, query, filters, miniSearch).slice(0, 100);
  const setFilter = (key: keyof StructuredFilters, value: string) => setFilters((current) => ({ ...current, [key]: value || undefined }));

  return (
    <main className="page">
      <div className="toolbar">
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search questions, follow-ups, recommendations, comments, metadata, professors" />
        <button onClick={() => { setQuery(""); setFilters({}); }}>Reset</button>
      </div>
      <div className="filter-grid">
        <select value={filters.professorCanonical ?? ""} onChange={(event) => setFilter("professorCanonical", event.target.value)}><option value="">Canonical professor</option>{options.professors.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.professorExtracted ?? ""} onChange={(event) => setFilter("professorExtracted", event.target.value)}><option value="">Extracted professor</option>{options.extracted.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.alias ?? ""} onChange={(event) => setFilter("alias", event.target.value)}><option value="">Alias</option>{options.aliases.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.field ?? ""} onChange={(event) => setFilter("field", event.target.value)}><option value="">Field</option>{options.fields.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.subfield ?? ""} onChange={(event) => setFilter("subfield", event.target.value)}><option value="">Subfield</option>{options.subfields.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.label ?? ""} onChange={(event) => setFilter("label", event.target.value)}><option value="">Theory/experiment</option>{["theory", "experiment", "mixed", "unknown"].map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.tag ?? ""} onChange={(event) => setFilter("tag", event.target.value)}><option value="">Tag</option>{options.tags.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.topic ?? ""} onChange={(event) => setFilter("topic", event.target.value)}><option value="">Topic</option>{options.topics.map((item) => <option key={item}>{item}</option>)}</select>
        <select value={filters.sourceProtocol ?? ""} onChange={(event) => setFilter("sourceProtocol", event.target.value)}><option value="">Source protocol</option>{options.sources.map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      <p className="muted">{results.length} visible results. Ranking combines MiniSearch score and structured filter matches.</p>
      <div className="result-list">{results.map((result) => <ResultCard key={`${result.question.protocol_id}:${result.question.id}`} result={result} />)}</div>
    </main>
  );
}
