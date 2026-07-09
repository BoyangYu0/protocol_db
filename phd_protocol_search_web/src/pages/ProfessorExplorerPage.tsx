import { useMemo, useState } from "react";
import type { DataBundle } from "../types/schemas";

export function ProfessorExplorerPage({ bundle }: { bundle: DataBundle }) {
  const [label, setLabel] = useState("");
  const [field, setField] = useState("");
  const questions = bundle.protocols.flatMap((protocol) => protocol.questions.map((question) => ({ protocol, question })));
  const fields = [...new Set(bundle.professors.flatMap((professor) => professor.fields))].sort();
  const professorStats = useMemo(() => bundle.professors.map((professor) => {
    const matches = questions.filter(({ question }) => question.professor_canonical === professor.canonical_name);
    const tags = new Map<string, number>();
    for (const { question } of matches) {
      for (const tag of [...question.tags, ...question.topics]) tags.set(tag, (tags.get(tag) ?? 0) + 1);
    }
    return {
      professor,
      matches,
      commonTerms: [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([term]) => term)
    };
  }), [bundle, questions]);
  const visible = professorStats.filter(({ professor }) =>
    (!label || professor.label === label) &&
    (!field || professor.fields.some((item) => item === field || item.includes(field)))
  );

  return (
    <main className="page">
      <div className="toolbar">
        <select value={label} onChange={(event) => setLabel(event.target.value)}><option value="">All labels</option>{["theory", "experiment", "mixed", "unknown"].map((item) => <option key={item}>{item}</option>)}</select>
        <select value={field} onChange={(event) => setField(event.target.value)}><option value="">All fields</option>{fields.map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      <div className="professor-grid">
        {visible.map(({ professor, matches, commonTerms }) => (
          <article className="panel" key={professor.canonical_name}>
            <div className="result-header"><h3>{professor.canonical_name}</h3><span className={`label ${professor.label}`}>{professor.label}</span></div>
            <p><strong>Aliases:</strong> {professor.aliases.join(", ") || "none"}</p>
            <p><strong>Extracted variants:</strong> {professor.extracted_variants.join(", ") || "none"}</p>
            <p><strong>Institute:</strong> {professor.institute ?? "Needs review"} <span className="muted">({(professor.institute_confidence ?? 0).toFixed(2)})</span></p>
            <p><strong>Fields:</strong> {professor.fields.join(", ") || "unknown"}</p>
            <p><strong>Counts:</strong> {matches.length} questions in {new Set(matches.map(({ protocol }) => protocol.protocol_id)).size} protocols</p>
            <p><strong>Common terms:</strong> {commonTerms.join(", ") || "none"}</p>
            {professor.warnings.length ? <p className="warning-text">{professor.warnings.join(" ")}</p> : null}
            {professor.institute_sources.length ? (
              <details>
                <summary>Institute evidence</summary>
                <ul>{professor.institute_sources.map((source) => <li key={source}>{source}</li>)}</ul>
              </details>
            ) : null}
            <details>
              <summary>Protocols</summary>
              <ul>{matches.map(({ protocol, question }) => <li key={`${protocol.protocol_id}:${question.id}`}>{protocol.protocol_id}: {question.question}</li>)}</ul>
            </details>
          </article>
        ))}
      </div>
    </main>
  );
}
