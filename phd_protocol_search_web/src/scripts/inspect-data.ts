import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { appRoot, configProfessorsPath, legacyCorrectionsPath, listJsonFiles, manualCorrectionsPath, normalizedDir, repoRoot, sourceRegistryPath } from "./fs-utils";

function valueType(value: unknown): string {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  return typeof value;
}

async function main(): Promise<void> {
  const normalizedFiles = await listJsonFiles(normalizedDir);
  const sampleFiles = normalizedFiles.slice(0, 5);
  const samples = [];
  let questionCount = 0;
  let recommendationCount = 0;
  let commentCount = 0;
  const topLevelKeys = new Map<string, number>();
  const questionKeys = new Map<string, number>();

  for (const filePath of normalizedFiles) {
    const raw = JSON.parse(await readFile(filePath, "utf8")) as Record<string, unknown>;
    for (const key of Object.keys(raw)) topLevelKeys.set(key, (topLevelKeys.get(key) ?? 0) + 1);
    const questions = Array.isArray(raw.questions) ? raw.questions : [];
    const recommendations = Array.isArray(raw.study_recommendations) ? raw.study_recommendations : [];
    const comments = Array.isArray(raw.professor_comments) ? raw.professor_comments : [];
    questionCount += questions.length;
    recommendationCount += recommendations.length;
    commentCount += comments.length;
    for (const question of questions) {
      if (question && typeof question === "object" && !Array.isArray(question)) {
        for (const key of Object.keys(question)) questionKeys.set(key, (questionKeys.get(key) ?? 0) + 1);
      }
    }
    if (samples.length < sampleFiles.length) {
      samples.push({
        top_level_shape: Object.fromEntries(Object.entries(raw).slice(0, 18).map(([key, value]) => [key, valueType(value)])),
        first_question_shape: questions[0] && typeof questions[0] === "object" ? Object.fromEntries(Object.entries(questions[0] as Record<string, unknown>).map(([key, value]) => [key, valueType(value)])) : null
      });
    }
  }

  const summary = {
    generated_at: new Date().toISOString(),
    normalized_dir: normalizedDir.startsWith(repoRoot) ? path.relative(repoRoot, normalizedDir) : "external private data",
    normalized_json_files: normalizedFiles.length,
    registry_files: {
      source_label_registry: existsSync(sourceRegistryPath) ? "available" : null,
      legacy_label_corrections: existsSync(legacyCorrectionsPath) ? "available" : null,
      manual_name_corrections: existsSync(manualCorrectionsPath) ? "available" : null,
      config_professors: existsSync(configProfessorsPath) ? path.relative(repoRoot, configProfessorsPath) : null
    },
    counts: {
      protocols: normalizedFiles.length,
      questions: questionCount,
      explicit_recommendations: recommendationCount,
      professor_comments: commentCount
    },
    common_top_level_keys: [...topLevelKeys.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30),
    common_question_keys: [...questionKeys.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30),
    samples
  };

  await writeFile(path.join(appRoot, "generated_inspection.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  console.log(JSON.stringify(summary, null, 2));
  console.log("\nWrote ignored local inspection output only; no private data summary was added to repository documentation.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
