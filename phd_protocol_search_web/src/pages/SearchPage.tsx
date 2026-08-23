import { useMemo, useState } from "react";
import { createMiniSearch, documentsForBundle, questionMatchesFilters, searchBundle, type StructuredFilters } from "../lib/search";
import type { DataBundle } from "../types/schemas";
import { ResultCard } from "../components/ResultCard";

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

type SearchOptions = {
  professors: string[];
  fields: string[];
  subfields: string[];
  labels: string[];
  tags: string[];
  topics: string[];
  sources: string[];
};

function withoutFilter(filters: StructuredFilters, key: keyof StructuredFilters): StructuredFilters {
  const next = { ...filters };
  delete next[key];
  return next;
}

export function availableSearchOptions(
  bundle: DataBundle,
  query: string,
  filters: StructuredFilters,
  miniSearch: ReturnType<typeof createMiniSearch>
): SearchOptions {
  const queryMatches = searchBundle(bundle, query, {}, miniSearch).map((result) => result.question);
  const questionsFor = (key: keyof StructuredFilters) => {
    const otherFilters = withoutFilter(filters, key);
    return queryMatches.filter((question) => questionMatchesFilters(question, otherFilters));
  };
  const withSelection = (values: string[], key: keyof StructuredFilters) => unique([...values, filters[key] ?? ""]);

  return {
    professors: withSelection(questionsFor("professorCanonical").map((question) => question.professor_canonical), "professorCanonical"),
    fields: withSelection(questionsFor("field").flatMap((question) => question.professor_fields), "field"),
    subfields: withSelection(questionsFor("subfield").flatMap((question) => question.professor_subfields), "subfield"),
    labels: withSelection(questionsFor("label").map((question) => question.professor_label), "label"),
    tags: withSelection(questionsFor("tag").flatMap((question) => question.tags), "tag"),
    topics: withSelection(questionsFor("topic").flatMap((question) => question.topics), "topic"),
    sources: withSelection(questionsFor("sourceProtocol").map((question) => question.protocol_id), "sourceProtocol")
  };
}

export function SearchPage({ bundle }: { bundle: DataBundle }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<StructuredFilters>({});
  const miniSearch = useMemo(() => createMiniSearch(documentsForBundle(bundle)), [bundle]);
  const options = useMemo(() => availableSearchOptions(bundle, query, filters, miniSearch), [bundle, filters, miniSearch, query]);
  const results = useMemo(() => searchBundle(bundle, query, filters, miniSearch).slice(0, 100), [bundle, filters, miniSearch, query]);
  const setFilter = (key: keyof StructuredFilters, value: string) => setFilters((current) => ({ ...current, [key]: value || undefined }));

  return (
    <main className="page">
      <section className="search-controls">
        <div className="toolbar">
          <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search questions, follow-ups, recommendations, comments, metadata, professors" />
          <button onClick={() => { setQuery(""); setFilters({}); }}>Reset</button>
        </div>
        <div className="filter-grid">
          <select aria-label="Professor" value={filters.professorCanonical ?? ""} onChange={(event) => setFilter("professorCanonical", event.target.value)}><option value="">Professor</option>{options.professors.map((item) => <option key={item}>{item}</option>)}</select>
          <select aria-label="Field" value={filters.field ?? ""} onChange={(event) => setFilter("field", event.target.value)}><option value="">Field</option>{options.fields.map((item) => <option key={item}>{item}</option>)}</select>
          <select aria-label="Subfield" value={filters.subfield ?? ""} onChange={(event) => setFilter("subfield", event.target.value)}><option value="">Subfield</option>{options.subfields.map((item) => <option key={item}>{item}</option>)}</select>
          <select aria-label="Theory or experiment" value={filters.label ?? ""} onChange={(event) => setFilter("label", event.target.value)}><option value="">Theory/experiment</option>{options.labels.map((item) => <option key={item}>{item}</option>)}</select>
          <select aria-label="Tag" value={filters.tag ?? ""} onChange={(event) => setFilter("tag", event.target.value)}><option value="">Tag</option>{options.tags.map((item) => <option key={item}>{item}</option>)}</select>
          <select aria-label="Topic" value={filters.topic ?? ""} onChange={(event) => setFilter("topic", event.target.value)}><option value="">Topic</option>{options.topics.map((item) => <option key={item}>{item}</option>)}</select>
          <select aria-label="Source protocol" value={filters.sourceProtocol ?? ""} onChange={(event) => setFilter("sourceProtocol", event.target.value)}><option value="">Source protocol</option>{options.sources.map((item) => <option key={item}>{item}</option>)}</select>
        </div>
      </section>
      <p className="muted">{results.length} visible results. Ranking combines MiniSearch score and structured filter matches.</p>
      <div className="result-list">{results.map((result) => <ResultCard key={`${result.question.protocol_id}:${result.question.id}`} result={result} query={query} />)}</div>
    </main>
  );
}
