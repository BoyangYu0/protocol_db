import { useEffect, useMemo, useState } from "react";
import type { DataBundle } from "../types/schemas";
import { readableCategory } from "../lib/categories";
import { sourceProtocolHref } from "../lib/source";

function categoryId(category: string): string {
  return `recommendations-${category.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLocaleLowerCase()}`;
}

export function RecommendationsPage({ bundle }: { bundle: DataBundle }) {
  const [selectedCategory, setSelectedCategory] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const categories = useMemo(() => {
    const byCategory = bundle.recommendations.reduce<Map<string, typeof bundle.recommendations>>((acc, rec) => {
      acc.set(rec.category, [...(acc.get(rec.category) ?? []), rec]);
      return acc;
    }, new Map());
    return [...byCategory.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [bundle]);
  useEffect(() => {
    const update = () => setShowBackToTop(window.scrollY > 520);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const protocolById = new Map(bundle.protocols.map((protocol) => [protocol.protocol_id, protocol]));
  const jumpToCategory = (category: string) => {
    setSelectedCategory(category);
    if (category) document.getElementById(categoryId(category))?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <main className="page">
      <section className="recommendation-toolbar panel">
        <div>
          <h2>Study recommendations</h2>
          <p className="muted">Browse advice by category or jump directly to the section you need.</p>
        </div>
        <label>
          <span>Jump to category</span>
          <select value={selectedCategory} onChange={(event) => jumpToCategory(event.target.value)}>
            <option value="">Choose a category</option>
            {categories.map(([category, recommendations]) => <option key={category} value={category}>{readableCategory(category)} ({recommendations.length})</option>)}
          </select>
        </label>
      </section>
      {categories.map(([category, recommendations]) => (
        <section className="section recommendation-section" id={categoryId(category)} key={category}>
          <h2>{readableCategory(category)} <span className="muted">({recommendations.length})</span></h2>
          <div className="result-list">
            {recommendations.map((rec) => {
              const protocol = protocolById.get(rec.protocol_id);
              const sourceFile = protocol?.source_file;
              return (
                <article className="panel" key={rec.id}>
                  <p>{rec.text}</p>
                  <dl className="trace-grid">
                    <div><dt>Protocol</dt><dd>{rec.protocol_id}</dd></div>
                    <div><dt>Question</dt><dd>{rec.question_id ?? "not linked"}</dd></div>
                    <div><dt>Professor</dt><dd>{rec.professor_canonical ?? "not linked"}</dd></div>
                    <div><dt>Source</dt><dd>{sourceFile ? <a href={sourceProtocolHref(sourceFile)} target="_blank" rel="noreferrer">{sourceFile}</a> : "unknown"}</dd></div>
                  </dl>
                  <div className="pill-row">{[...rec.topics, ...rec.tags].slice(0, 10).map((tag) => <span className="pill" key={tag}>{tag}</span>)}</div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {showBackToTop ? <button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top">↑ Back to top</button> : null}
    </main>
  );
}
