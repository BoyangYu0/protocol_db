import type { DataBundle } from "../types/schemas";
import { readableCategory } from "../lib/categories";

export function RecommendationsPage({ bundle }: { bundle: DataBundle }) {
  const byCategory = bundle.recommendations.reduce<Map<string, typeof bundle.recommendations>>((acc, rec) => {
    acc.set(rec.category, [...(acc.get(rec.category) ?? []), rec]);
    return acc;
  }, new Map());
  const protocolById = new Map(bundle.protocols.map((protocol) => [protocol.protocol_id, protocol]));
  return (
    <main className="page">
      {[...byCategory.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([category, recommendations]) => (
        <section className="section" key={category}>
          <h2>{readableCategory(category)} <span className="muted">({recommendations.length})</span></h2>
          <div className="result-list">
            {recommendations.map((rec) => {
              const protocol = protocolById.get(rec.protocol_id);
              return (
                <article className="panel" key={rec.id}>
                  <p>{rec.text}</p>
                  <dl className="trace-grid">
                    <div><dt>Protocol</dt><dd>{rec.protocol_id}</dd></div>
                    <div><dt>Question</dt><dd>{rec.question_id ?? "not linked"}</dd></div>
                    <div><dt>Professor</dt><dd>{rec.professor_canonical ?? "not linked"}</dd></div>
                    <div><dt>Source</dt><dd>{protocol?.source_file ?? "unknown"}</dd></div>
                    <div><dt>Confidence</dt><dd>{rec.confidence.toFixed(2)}</dd></div>
                  </dl>
                  <div className="pill-row">{[...rec.topics, ...rec.tags].slice(0, 10).map((tag) => <span className="pill" key={tag}>{tag}</span>)}</div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
