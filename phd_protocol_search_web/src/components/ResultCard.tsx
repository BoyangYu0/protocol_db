import type { RankedQuestion } from "../lib/search";

export function ResultCard({ result }: { result: RankedQuestion }) {
  const { question, protocol, score } = result;
  return (
    <article className="result-card">
      <div className="result-header">
        <div>
          <strong>{protocol.protocol_id}</strong>
          {protocol.title ? <span className="muted"> - {protocol.title}</span> : null}
        </div>
        <span className="score">{score.toFixed(1)}</span>
      </div>
      <dl className="trace-grid">
        <div><dt>Source</dt><dd>{question.source_file}</dd></div>
        <div><dt>Path</dt><dd>{question.source_path ?? protocol.source_path ?? "not available"}</dd></div>
        <div><dt>Location</dt><dd>{question.source_page ?? question.source_location ?? "not available"}</dd></div>
        <div><dt>Professor</dt><dd>{question.professor_extracted} {"->"} {question.professor_canonical}</dd></div>
        <div><dt>Label</dt><dd>{question.professor_label}</dd></div>
        <div><dt>Fields</dt><dd>{question.professor_fields.join(", ") || "unknown"}</dd></div>
      </dl>
      <h3>{question.question}</h3>
      {question.followups.length ? (
        <section>
          <h4>Follow-ups</h4>
          <ul>{question.followups.map((followup) => <li key={followup.id}>{followup.text} <span className="muted">({followup.linkage_confidence})</span></li>)}</ul>
        </section>
      ) : null}
      {question.original_sentences.length ? (
        <section>
          <h4>Original Sentences</h4>
          <ul>{question.original_sentences.map((sentence, index) => <li key={`${sentence.text}-${index}`}>{sentence.text}</li>)}</ul>
        </section>
      ) : null}
      <div className="pill-row">
        {[...question.tags, ...question.topics].slice(0, 18).map((tag) => <span className="pill" key={tag}>{tag}</span>)}
      </div>
      {question.recommendations.length ? (
        <section>
          <h4>Related Recommendations</h4>
          <ul>{question.recommendations.map((rec) => <li key={rec.id}>{rec.text}</li>)}</ul>
        </section>
      ) : null}
      {question.comments.length ? (
        <section>
          <h4>Comments and Advice</h4>
          <ul>{question.comments.map((comment) => <li key={comment.id}>{comment.text}</li>)}</ul>
        </section>
      ) : null}
      <div className="warning-row">
        <span>Extraction confidence: {question.extraction_confidence.toFixed(2)}</span>
        <span>Follow-up linkage: {question.linkage_confidence}</span>
        {question.warnings.map((warning) => <strong key={warning}>{warning}</strong>)}
      </div>
    </article>
  );
}
