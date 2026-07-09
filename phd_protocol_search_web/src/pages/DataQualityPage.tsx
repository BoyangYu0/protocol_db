import type { DataBundle } from "../types/schemas";
import { downloadJson } from "../data/loadBundle";

export function DataQualityPage({ bundle }: { bundle: DataBundle }) {
  const grouped = bundle.quality_issues.reduce<Record<string, typeof bundle.quality_issues>>((acc, issue) => {
    (acc[issue.category] ??= []).push(issue);
    return acc;
  }, {});
  const lowFollowups = bundle.quality_issues.filter((issue) => issue.category === "low_confidence_followup_links");
  const reviewQueue = bundle.quality_issues.filter((issue) => ["unknown_professors", "ambiguous_aliases", "duplicate_canonical_names", "low_confidence_registry_corrections"].includes(issue.category));
  return (
    <main className="page">
      <div className="stats-grid">{Object.entries(bundle.stats).map(([key, value]) => <div className="stat" key={key}><span>{key.replace(/_/g, " ")}</span><strong>{value}</strong></div>)}</div>
      <div className="toolbar">
        <button onClick={() => downloadJson("data_quality_report.json", { stats: bundle.stats, issues: bundle.quality_issues })}>Export quality report</button>
        <button onClick={() => downloadJson("professor_review_queue.json", reviewQueue)}>Export professor review queue</button>
        <button onClick={() => downloadJson("low_confidence_followups.json", lowFollowups)}>Export low-confidence follow-ups</button>
      </div>
      {Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b)).map(([category, issues]) => (
        <section className="section" key={category}>
          <h2>{category.replace(/_/g, " ")} <span className="muted">({issues.length})</span></h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Severity</th><th>Protocol</th><th>Question</th><th>Professor</th><th>Message</th><th>Evidence</th></tr></thead>
              <tbody>{issues.map((issue) => <tr key={issue.id}><td>{issue.severity}</td><td>{issue.protocol_id ?? ""}</td><td>{issue.question_id ?? ""}</td><td>{issue.professor ?? ""}</td><td>{issue.message}</td><td>{issue.evidence.join(" | ")}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      ))}
    </main>
  );
}
