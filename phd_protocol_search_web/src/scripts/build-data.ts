import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import MiniSearch from "minisearch";
import { buildRegistry, ProfessorResolver, type ManualCorrections, type RawRegistry } from "../lib/registry";
import { documentsForBundle, type SearchDocument } from "../lib/search";
import { normalizeRawProtocol } from "../lib/normalize";
import { regularizeBundle } from "../lib/refine";
import { canonicalTaxonomyValues, TAXONOMY_REGISTRY } from "../lib/taxonomy";
import { dataBundleSchema, type DataBundle, type DataQualityIssue, type ProtocolRecord } from "../types/schemas";
import { appRoot, generatedDir, legacyCorrectionsPath, listJsonFiles, manualCorrectionsPath, normalizedDir, publicGeneratedDir, readConfigProfessors, readJson, repoRoot, sourceRawDir, sourceRegistryPath, writeJson } from "./fs-utils";

function mergeManualCorrections(...sources: ManualCorrections[]): ManualCorrections {
  const merged: ManualCorrections = { professors: {}, professor_metadata: {} };
  for (const source of sources) {
    merged.professors = { ...(merged.professors ?? {}), ...(source.professors ?? {}) };
    merged.professor_metadata = { ...(merged.professor_metadata ?? {}), ...(source.professor_metadata ?? {}) };
  }
  return merged;
}

function issueCounts(issues: DataQualityIssue[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const issue of issues) counts[issue.category] = (counts[issue.category] ?? 0) + 1;
  return counts;
}

function sourceMissingIssue(protocol: ProtocolRecord): DataQualityIssue | null {
  const sourcePath = path.join(sourceRawDir, protocol.source_file);
  if (existsSync(sourcePath)) return null;
  return {
    id: `${protocol.protocol_id}-missing-source-file`,
    category: "missing_source_files",
    severity: "warning",
    protocol_id: protocol.protocol_id,
    message: `Source file '${protocol.source_file}' was not found at expected path.`,
    evidence: [path.posix.join("original_protocols", "raw", protocol.source_file.replace(/\\/g, "/"))]
  };
}

async function main(): Promise<void> {
  const rawRegistry = await readJson<RawRegistry>(sourceRegistryPath, { professors: [], fields: [], experiments: [], tags: [] });
  const legacyCorrections = await readJson<ManualCorrections>(legacyCorrectionsPath, {});
  const manualCorrections = await readJson<ManualCorrections>(manualCorrectionsPath, {});
  const configProfessors = await readConfigProfessors();
  const registryResult = buildRegistry(rawRegistry, mergeManualCorrections(legacyCorrections, manualCorrections), configProfessors);
  const resolver = new ProfessorResolver(registryResult.professors, registryResult.aliasMap);
  const files = await listJsonFiles(normalizedDir);

  const protocols: ProtocolRecord[] = [];
  const issues: DataQualityIssue[] = [...registryResult.reviewQueue];
  for (const filePath of files) {
    try {
      const raw = JSON.parse(await readFile(filePath, "utf8"));
      const result = normalizeRawProtocol(raw, resolver, path.posix.join("original_protocols", "normalized", path.basename(filePath)));
      issues.push(...result.issues);
      if (result.protocol) {
        protocols.push(result.protocol);
        const missing = sourceMissingIssue(result.protocol);
        if (missing) issues.push(missing);
      }
    } catch (error) {
      issues.push({
        id: `schema-${path.basename(filePath)}`,
        category: "records_failing_schema_validation",
        severity: "error",
        message: error instanceof Error ? error.message : String(error),
        evidence: [path.posix.join("original_protocols", "normalized", path.basename(filePath))]
      });
    }
  }

  const recommendations = protocols.flatMap((protocol) => protocol.study_recommendations);
  const comments = protocols.flatMap((protocol) => protocol.professor_comments);
  const stats = {
    protocols: protocols.length,
    questions: protocols.reduce((total, protocol) => total + protocol.questions.length, 0),
    professors: registryResult.professors.length,
    recommendations: recommendations.length,
    comments: comments.length,
    quality_issues: issues.length,
    ...Object.fromEntries(Object.entries(issueCounts(issues)).map(([key, value]) => [`issues_${key}`, value]))
  };
  const baseBundle: DataBundle = dataBundleSchema.parse({
    generated_at: new Date().toISOString(),
    source_root: path.relative(appRoot, repoRoot),
    protocols,
    professors: registryResult.professors,
    recommendations,
    comments,
    quality_issues: issues,
    stats
  });
  const bundle = regularizeBundle(baseBundle);

  const documents = documentsForBundle(bundle);
  const miniSearch = new MiniSearch<SearchDocument>({
    fields: [
      "question",
      "followups",
      "original_sentences",
      "recommendations",
      "comments",
      "metadata",
      "professor_extracted",
      "professor_canonical",
      "aliases",
      "fields",
      "subfields",
      "tags",
      "topics"
    ],
    storeFields: ["id", "protocol_id", "question_id"],
    searchOptions: { boost: { question: 3, followups: 2, professor_canonical: 2, tags: 1.5, topics: 1.5 }, fuzzy: 0.2, prefix: true }
  });
  miniSearch.addAll(documents);

  const correctedRegistry = {
    generated_at: bundle.generated_at,
    professors: registryResult.professors,
    alias_map: registryResult.aliasMap,
    fields: canonicalTaxonomyValues("fields"),
    subfields: canonicalTaxonomyValues("subfields"),
    experiments: registryResult.experiments,
    topics: canonicalTaxonomyValues("topics"),
    tags: canonicalTaxonomyValues("tags"),
    taxonomy: TAXONOMY_REGISTRY,
    notes: "Generated from source registries plus a controlled physics and experiment taxonomy. Low-confidence identities are listed in professor_review_queue.json."
  };
  const qualityReport = {
    generated_at: bundle.generated_at,
    stats: bundle.stats,
    issues: bundle.quality_issues,
    grouped: bundle.quality_issues.reduce<Record<string, DataQualityIssue[]>>((acc, issue) => {
      (acc[issue.category] ??= []).push(issue);
      return acc;
    }, {})
  };
  const lowConfidenceFollowups = bundle.quality_issues.filter((issue) => issue.category === "low_confidence_followup_links");

  await writeJson(path.join(generatedDir, "protocol_bundle.json"), bundle);
  await writeJson(path.join(appRoot, "src", "data", "generatedBundle.json"), bundle);
  await writeJson(path.join(generatedDir, "search_documents.json"), documents);
  await writeJson(path.join(generatedDir, "minisearch_index.json"), miniSearch.toJSON());
  await writeJson(path.join(generatedDir, "label_registry_corrected.json"), correctedRegistry);
  await writeJson(path.join(generatedDir, "professor_review_queue.json"), registryResult.reviewQueue);
  await writeJson(path.join(generatedDir, "data_quality_report.json"), qualityReport);
  await writeJson(path.join(generatedDir, "low_confidence_followups.json"), lowConfidenceFollowups);
  await writeJson(path.join(generatedDir, "taxonomy_registry.json"), TAXONOMY_REGISTRY);

  await writeJson(path.join(publicGeneratedDir, "protocol_bundle.json"), bundle);
  await writeJson(path.join(publicGeneratedDir, "search_documents.json"), documents);
  await writeJson(path.join(publicGeneratedDir, "minisearch_index.json"), miniSearch.toJSON());
  await writeJson(path.join(publicGeneratedDir, "label_registry_corrected.json"), correctedRegistry);
  await writeJson(path.join(publicGeneratedDir, "professor_review_queue.json"), registryResult.reviewQueue);
  await writeJson(path.join(publicGeneratedDir, "data_quality_report.json"), qualityReport);
  await writeJson(path.join(publicGeneratedDir, "low_confidence_followups.json"), lowConfidenceFollowups);
  await writeJson(path.join(publicGeneratedDir, "taxonomy_registry.json"), TAXONOMY_REGISTRY);

  console.log(`Built ${bundle.stats.protocols} protocols, ${bundle.stats.questions} questions, ${bundle.stats.recommendations} recommendations.`);
  console.log(`Quality issues: ${bundle.stats.quality_issues}`);
  console.log(`Wrote ${path.relative(repoRoot, path.join(publicGeneratedDir, "protocol_bundle.json"))}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
