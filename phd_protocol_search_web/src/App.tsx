import { useEffect, useState } from "react";
import { loadBundle } from "./data/loadBundle";
import { SearchPage } from "./pages/SearchPage";
import { ProfessorExplorerPage } from "./pages/ProfessorExplorerPage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { AddProtocolPage } from "./pages/AddProtocolPage";
import { DataQualityPage } from "./pages/DataQualityPage";
import { ReviewPage } from "./pages/ReviewPage";
import type { DataBundle } from "./types/schemas";
import "./styles.css";

type Page = "search" | "professors" | "recommendations" | "review" | "add" | "quality";

export function App() {
  const [page, setPage] = useState<Page>("search");
  const [bundle, setBundle] = useState<DataBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = () => loadBundle().then(setBundle).catch((err) => setError(err instanceof Error ? err.message : String(err)));
  useEffect(() => { reload(); }, []);

  if (error) return <main className="page"><h1>Data load failed</h1><p>{error}</p><p>Run <code>npm run build-data</code> before starting the app.</p></main>;
  if (!bundle) return <main className="page"><h1>Loading protocol bundle</h1></main>;

  return (
    <>
      <header className="app-header">
        <div>
          <h1>PhD Protocol Search</h1>
          <p>{bundle.stats.protocols} protocols, {bundle.stats.questions} questions, {bundle.stats.recommendations} recommendations</p>
        </div>
        <nav>
          <button className={page === "search" ? "active" : ""} onClick={() => setPage("search")}>Search</button>
          <button className={page === "professors" ? "active" : ""} onClick={() => setPage("professors")}>Professors</button>
          <button className={page === "recommendations" ? "active" : ""} onClick={() => setPage("recommendations")}>Recommendations</button>
          <button className={page === "review" ? "active" : ""} onClick={() => setPage("review")}>Review</button>
          <button className={page === "add" ? "active" : ""} onClick={() => setPage("add")}>Add Protocol</button>
          <button className={page === "quality" ? "active" : ""} onClick={() => setPage("quality")}>Data Quality</button>
        </nav>
      </header>
      {page === "search" ? <SearchPage bundle={bundle} /> : null}
      {page === "professors" ? <ProfessorExplorerPage bundle={bundle} /> : null}
      {page === "recommendations" ? <RecommendationsPage bundle={bundle} /> : null}
      {page === "review" ? <ReviewPage bundle={bundle} /> : null}
      {page === "add" ? <AddProtocolPage professors={bundle.professors} onBundleChanged={reload} /> : null}
      {page === "quality" ? <DataQualityPage bundle={bundle} /> : null}
    </>
  );
}
