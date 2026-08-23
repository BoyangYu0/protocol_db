import { useMemo, useState } from "react";
import { downloadJson } from "../data/loadBundle";
import type { DataBundle, ProfessorLabel, ProfessorRegistryEntry } from "../types/schemas";

type ReviewEdit = {
  canonical_name: string;
  aliases: string;
  institute: string;
  fields: string;
  subfields: string;
  label: ProfessorLabel;
  confidence: number;
  lookup_note: string;
  reviewed: boolean;
};

const storageKey = "phd-protocol-search-professor-review-edits";

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function editFromProfessor(professor: ProfessorRegistryEntry): ReviewEdit {
  return {
    canonical_name: professor.canonical_name,
    aliases: professor.aliases.join(", "),
    institute: professor.institute ?? "Needs review",
    fields: professor.fields.join(", "),
    subfields: professor.subfields.join(", "),
    label: professor.label,
    confidence: professor.confidence,
    lookup_note: professor.lookup_note ?? "",
    reviewed: false
  };
}

function uncertaintyScore(professor: ProfessorRegistryEntry, edit?: ReviewEdit): number {
  const active = edit ?? editFromProfessor(professor);
  let score = 0;
  if (active.reviewed) score -= 50;
  if (professor.warnings.length) score += 20;
  if (active.institute === "Needs review" || !active.institute) score += 18;
  if (professor.institute_confidence == null || professor.institute_confidence < 0.7) score += 12;
  if (active.label === "unknown") score += 14;
  if (splitList(active.fields).length === 0) score += 14;
  if (active.confidence < 0.7) score += 10;
  if (professor.extracted_variants.some((variant) => variant.split(/\s+/).length < 2)) score += 5;
  return score;
}

function makePatch(edits: Record<string, ReviewEdit>, professors: ProfessorRegistryEntry[]) {
  const byName = new Map(professors.map((professor) => [professor.canonical_name, professor]));
  const professorMetadata: Record<string, unknown> = {};
  const professorsMap: Record<string, string> = {};

  for (const [name, edit] of Object.entries(edits)) {
    const original = byName.get(name);
    if (!original) continue;
    const aliases = splitList(edit.aliases);
    for (const alias of aliases) professorsMap[alias] = edit.canonical_name;
    professorMetadata[edit.canonical_name] = {
      aliases,
      institute: edit.institute,
      institute_confidence: edit.reviewed ? Math.max(0.8, original.institute_confidence ?? 0.8) : original.institute_confidence ?? 0.5,
      fields: splitList(edit.fields),
      subfields: splitList(edit.subfields),
      label: edit.label,
      theory_experiment: edit.label,
      confidence: edit.confidence,
      lookup_note: edit.lookup_note || original.lookup_note,
      lookup_sources: original.lookup_sources,
      review_note: edit.reviewed ? `Reviewed in static app on ${new Date().toISOString()}` : "Edited in static app; still needs review."
    };
  }

  return {
    generated_at: new Date().toISOString(),
    instructions: [
      "Review this file before applying it.",
      "Merge `professors` and `professor_metadata` into protocol_search/data/registry/manual_name_corrections.json.",
      "Run npm run build-data, npm run build, npm run build:single-file, and npm run test.",
      "Inspect Review and Data Quality pages before distributing the next generation."
    ],
    professors: professorsMap,
    professor_metadata: professorMetadata
  };
}

function loadEdits(): Record<string, ReviewEdit> {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Record<string, ReviewEdit>;
  } catch {
    return {};
  }
}

export function ReviewPage({ bundle }: { bundle: DataBundle }) {
  const [query, setQuery] = useState("");
  const [edits, setEdits] = useState<Record<string, ReviewEdit>>(() => loadEdits());
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const reviewableProfessors = useMemo(
    () => bundle.professors.filter((professor) => professor.canonical_name.trim().toLocaleLowerCase() !== "unknown"),
    [bundle.professors]
  );

  const setEdit = (name: string, patch: Partial<ReviewEdit>) => {
    setEdits((current) => {
      const next = { ...current, [name]: { ...(current[name] ?? editFromProfessor(bundle.professors.find((professor) => professor.canonical_name === name)!)), ...patch } };
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  };

  const visible = useMemo(() => {
    const lower = query.trim().toLocaleLowerCase();
    return reviewableProfessors
      .map((professor) => ({ professor, edit: edits[professor.canonical_name], score: uncertaintyScore(professor, edits[professor.canonical_name]) }))
      .filter(({ professor, edit, score }) => {
        if (onlyChanged && !edit) return false;
        if (onlyUncertain && score <= 0) return false;
        if (!lower) return true;
        const searchable = [
          professor.canonical_name,
          professor.institute,
          professor.label,
          professor.lookup_note,
          professor.aliases.join(" "),
          professor.extracted_variants.join(" "),
          professor.fields.join(" "),
          professor.subfields.join(" "),
          professor.warnings.join(" "),
          edit?.aliases,
          edit?.institute,
          edit?.fields,
          edit?.subfields,
          edit?.lookup_note
        ].join(" ").toLocaleLowerCase();
        return searchable.includes(lower);
      })
      .sort((a, b) => b.score - a.score || a.professor.canonical_name.localeCompare(b.professor.canonical_name));
  }, [edits, onlyChanged, onlyUncertain, query, reviewableProfessors]);

  const reviewableNames = new Set(reviewableProfessors.map((professor) => professor.canonical_name));
  const changedCount = Object.keys(edits).filter((name) => reviewableNames.has(name)).length;
  const uncertainCount = reviewableProfessors.filter((professor) => uncertaintyScore(professor, edits[professor.canonical_name]) > 0).length;

  return (
    <main className="page">
      <p className="notice">Review basic professor information here. The combined unidentified-professor bucket is excluded because it represents several different people. Edits are local to this browser until exported and merged into `manual_name_corrections.json` by a maintainer.</p>
      <div className="toolbar">
        <input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search names, aliases, institutes, fields, warnings, evidence" />
        <label className="check-label"><input type="checkbox" checked={onlyUncertain} onChange={(event) => setOnlyUncertain(event.target.checked)} /> Uncertain</label>
        <label className="check-label"><input type="checkbox" checked={onlyChanged} onChange={(event) => setOnlyChanged(event.target.checked)} /> Changed</label>
        <button onClick={() => downloadJson("manual_name_corrections_review_patch.json", makePatch(edits, reviewableProfessors))} disabled={changedCount === 0}>Export review patch</button>
        <button onClick={() => {
          localStorage.removeItem(storageKey);
          setEdits({});
        }}>Clear local edits</button>
      </div>
      <p className="muted">{visible.length} visible records. {uncertainCount} need review. {changedCount} locally changed. Uncertain records are sorted first; clear reviewed records settle at the bottom.</p>

      <div className="review-list">
        {visible.map(({ professor, edit, score }) => {
          const active = edit ?? editFromProfessor(professor);
          const protocols = bundle.protocols.filter((protocol) => protocol.questions.some((question) => question.professor_canonical === professor.canonical_name));
          return (
            <article className={`panel review-card ${score > 0 ? "needs-review" : ""}`} key={professor.canonical_name}>
              <div className="result-header">
                <div>
                  <h3>{professor.canonical_name}</h3>
                  <p className="muted">Review score {score}. {protocols.length} protocol(s). Registry confidence {professor.confidence.toFixed(2)}.</p>
                </div>
                <label className="check-label"><input type="checkbox" checked={active.reviewed} onChange={(event) => setEdit(professor.canonical_name, { reviewed: event.target.checked })} /> Reviewed</label>
              </div>
              <div className="review-grid">
                <label>Canonical name<input value={active.canonical_name} onChange={(event) => setEdit(professor.canonical_name, { canonical_name: event.target.value })} /></label>
                <label>Institute<input value={active.institute} onChange={(event) => setEdit(professor.canonical_name, { institute: event.target.value })} /></label>
                <label>Label<select value={active.label} onChange={(event) => setEdit(professor.canonical_name, { label: event.target.value as ProfessorLabel })}><option value="unknown">not classified</option><option>theory</option><option>experiment</option><option>mixed</option></select></label>
                <label>Confidence<input type="number" min="0" max="1" step="0.01" value={active.confidence} onChange={(event) => setEdit(professor.canonical_name, { confidence: Number(event.target.value) })} /></label>
                <label className="wide">Aliases<input value={active.aliases} onChange={(event) => setEdit(professor.canonical_name, { aliases: event.target.value })} /></label>
                <label className="wide">Fields<input value={active.fields} onChange={(event) => setEdit(professor.canonical_name, { fields: event.target.value })} /></label>
                <label className="wide">Subfields<input value={active.subfields} onChange={(event) => setEdit(professor.canonical_name, { subfields: event.target.value })} /></label>
                <label className="wide">Lookup note<textarea rows={3} value={active.lookup_note} onChange={(event) => setEdit(professor.canonical_name, { lookup_note: event.target.value })} /></label>
              </div>
              {professor.warnings.length ? <p className="warning-text">{professor.warnings.join(" ")}</p> : null}
              <details>
                <summary>Evidence and appearances</summary>
                <p><strong>Extracted variants:</strong> {professor.extracted_variants.join(", ") || "none"}</p>
                <p><strong>Institute sources:</strong> {professor.institute_sources.join(", ") || "none"}</p>
                <p><strong>Lookup sources:</strong> {professor.lookup_sources.map((source) => source.url).join(", ") || "none"}</p>
                <p><strong>Protocols:</strong> {protocols.map((protocol) => protocol.protocol_id).join(", ") || "none"}</p>
              </details>
            </article>
          );
        })}
      </div>
    </main>
  );
}
