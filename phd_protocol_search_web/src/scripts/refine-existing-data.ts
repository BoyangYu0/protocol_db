import { readFile } from "node:fs/promises";
import path from "node:path";
import MiniSearch from "minisearch";
import { regularizeBundle } from "../lib/refine";
import { documentsForBundle, type SearchDocument } from "../lib/search";
import { canonicalTaxonomyValues, TAXONOMY_REGISTRY } from "../lib/taxonomy";
import { dataBundleSchema, type DataQualityIssue } from "../types/schemas";
import { appRoot, generatedDir, publicGeneratedDir, writeJson } from "./fs-utils";

async function main(): Promise<void> {
  const sourcePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
  if (!sourcePath) throw new Error("Usage: npm run refine-existing-data -- <path-to-protocol_bundle.json>");
  const sourceBundle = dataBundleSchema.parse(JSON.parse(await readFile(sourcePath, "utf8")));
  const bundle = regularizeBundle(sourceBundle);
  bundle.generated_at = new Date().toISOString();

  const documents = documentsForBundle(bundle);
  const miniSearch = new MiniSearch<SearchDocument>({
    fields: ["question", "followups", "original_sentences", "recommendations", "comments", "metadata", "professor_extracted", "professor_canonical", "aliases", "fields", "subfields", "tags", "topics"],
    storeFields: ["id", "protocol_id", "question_id"],
    searchOptions: { boost: { question: 3, followups: 2, professor_canonical: 2, tags: 1.5, topics: 1.5 }, fuzzy: 0.2, prefix: true }
  });
  miniSearch.addAll(documents);

  const sourceGeneratedDir = path.dirname(sourcePath);
  const readExisting = async <T>(name: string, fallback: T): Promise<T> => {
    try { return JSON.parse(await readFile(path.join(sourceGeneratedDir, name), "utf8")) as T; }
    catch { return fallback; }
  };
  const priorRegistry = await readExisting<Record<string, unknown>>("label_registry_corrected.json", {});
  const correctedRegistry = {
    ...priorRegistry,
    generated_at: bundle.generated_at,
    professors: bundle.professors,
    fields: canonicalTaxonomyValues("fields"),
    subfields: canonicalTaxonomyValues("subfields"),
    topics: canonicalTaxonomyValues("topics"),
    tags: canonicalTaxonomyValues("tags"),
    taxonomy: TAXONOMY_REGISTRY,
    notes: "Controlled physics and experiment taxonomy with inspectable aliases; original source files were not modified."
  };
  const grouped = bundle.quality_issues.reduce<Record<string, DataQualityIssue[]>>((acc, issue) => {
    (acc[issue.category] ??= []).push(issue);
    return acc;
  }, {});
  const qualityReport = { generated_at: bundle.generated_at, stats: bundle.stats, issues: bundle.quality_issues, grouped };
  const lowConfidenceFollowups = bundle.quality_issues.filter((issue) => issue.category === "low_confidence_followup_links");
  const reviewQueue = await readExisting<unknown[]>("professor_review_queue.json", []);

  for (const targetDir of [generatedDir, publicGeneratedDir]) {
    await writeJson(path.join(targetDir, "protocol_bundle.json"), bundle);
    await writeJson(path.join(targetDir, "search_documents.json"), documents);
    await writeJson(path.join(targetDir, "minisearch_index.json"), miniSearch.toJSON());
    await writeJson(path.join(targetDir, "label_registry_corrected.json"), correctedRegistry);
    await writeJson(path.join(targetDir, "professor_review_queue.json"), reviewQueue);
    await writeJson(path.join(targetDir, "data_quality_report.json"), qualityReport);
    await writeJson(path.join(targetDir, "low_confidence_followups.json"), lowConfidenceFollowups);
    await writeJson(path.join(targetDir, "taxonomy_registry.json"), TAXONOMY_REGISTRY);
  }
  await writeJson(path.join(appRoot, "src", "data", "generatedBundle.json"), bundle);
  console.log(`Refined ${bundle.stats.protocols} protocols and ${bundle.stats.questions} questions from ${sourcePath}.`);
  console.log(`Created ${bundle.stats.compound_followups_created} compound follow-ups and merged ${bundle.stats.duplicate_followup_questions_merged} duplicate questions.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
