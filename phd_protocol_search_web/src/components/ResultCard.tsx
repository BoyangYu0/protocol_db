import type { RankedQuestion } from "../lib/search";
import { sourceProtocolHref } from "../lib/source";
import { HighlightedText } from "./HighlightedText";

export function ResultCard({ result, query }: { result: RankedQuestion; query: string }) {
  const { question, protocol } = result;
  const requiresReview = question.extraction_confidence < 0.45
    || question.linkage_confidence === "low"
    || question.professor_canonical === "unknown"
    || question.warnings.some((warning) => /\b(low|uncertain|unknown|review)\b/i.test(warning));
  const sentenceLabel = (kind: "original" | "translated_regularised") => kind === "original" ? "original" : "translated/regularised";
  const originalSentence = question.original_sentences.find((sentence) => sentence.kind === "original")?.text ?? question.question;
  const sourceHref = sourceProtocolHref(question.source_file, originalSentence);
  const metadataTerms = [...new Set([...question.tags, ...question.topics])].slice(0, 18);
  return (
    <article className="result-card">
      <div className="result-question-block">
        <div className="result-question-topline">
          <span className="question-kicker">Question</span>
          {requiresReview ? <strong className="review-badge">Requires review</strong> : null}
        </div>
        <h3 className="result-question"><HighlightedText text={question.question} query={query} /></h3>
      </div>
      {question.followups.length ? (
        <section className="result-content-section">
          <h4>Follow-ups</h4>
          <ul>{question.followups.map((followup) => {
            const sourceWording = followup.original_text && followup.original_text !== followup.text ? followup.original_text : originalSentence;
            const tooltipId = `followup-source-${question.id}-${followup.id}`;
            return (
              <li key={followup.id}>
                <span className="followup-with-source" tabIndex={0} aria-describedby={tooltipId}>
                  <HighlightedText text={followup.text} query={query} />
                  <span className="followup-source-tooltip" id={tooltipId} role="tooltip">
                    <strong>Original source wording</strong>
                    {sourceWording}
                  </span>
                </span>
              </li>
            );
          })}</ul>
        </section>
      ) : null}
      {question.original_sentences.length ? (
        <section className="source-context result-content-section">
          <h4>Original Sentences</h4>
          <div className="source-sentence-grid">{question.original_sentences.map((sentence, index) => (
            <div className={`source-sentence-card ${sentence.kind}`} key={`${sentence.text}-${index}`}>
              <span className="sentence-label">{sentenceLabel(sentence.kind)}</span>
              <p><HighlightedText text={sentence.text} query={query} /></p>
            </div>
          ))}</div>
        </section>
      ) : null}
      {question.recommendations.length ? (
        <section className="result-content-section">
          <h4>Related Recommendations</h4>
          <ul>{question.recommendations.map((rec) => <li key={rec.id}><HighlightedText text={rec.text} query={query} /></li>)}</ul>
        </section>
      ) : null}
      {question.comments.length ? (
        <section className="result-content-section">
          <h4>Comments and Advice</h4>
          <ul>{question.comments.map((comment) => <li key={comment.id}><HighlightedText text={comment.text} query={query} /></li>)}</ul>
        </section>
      ) : null}
      {requiresReview ? <div className="warning-row">{question.warnings.map((warning) => <strong key={warning}>{warning}</strong>)}</div> : null}
      <footer className="result-metadata">
        <div className="result-metadata-heading">
          <span className="metadata-kicker">Protocol</span>
          <span className="protocol-identity">
            <strong>{protocol.protocol_id}</strong>
            {protocol.title ? <span> · {protocol.title}</span> : null}
          </span>
        </div>
        <dl className="trace-grid">
          <div><dt>Professor</dt><dd>{question.professor_canonical === "unknown" ? "Not identified" : question.professor_canonical}</dd></div>
          <div><dt>Source</dt><dd><a href={sourceHref} target="_blank" rel="noreferrer" title="Open the source and highlight this sentence where the browser supports text fragments">{question.source_file}</a></dd></div>
          <div><dt>Path</dt><dd>{question.source_path ?? protocol.source_path ?? "not available"}</dd></div>
          <div><dt>Label</dt><dd>{question.professor_label}</dd></div>
          <div><dt>Fields</dt><dd>{question.professor_fields.join(", ") || "unknown"}</dd></div>
        </dl>
        {metadataTerms.length ? (
          <div className="metadata-tags">
            <span className="metadata-label">Topics and tags</span>
            <div className="pill-row">
              {metadataTerms.map((tag) => <span className="pill" key={tag}>{tag}</span>)}
            </div>
          </div>
        ) : null}
      </footer>
    </article>
  );
}
