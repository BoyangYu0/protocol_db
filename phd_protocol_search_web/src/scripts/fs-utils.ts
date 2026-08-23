import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export const appRoot = path.resolve(import.meta.dirname, "../..");
export const repoRoot = path.resolve(appRoot, "..");
export const sourceDataDir = path.resolve(process.env.PROTOCOL_SEARCH_SOURCE_DATA_DIR || path.join(repoRoot, "data"));
export const normalizedDir = path.resolve(process.env.PROTOCOL_SEARCH_NORMALIZED_DIR || path.join(sourceDataDir, "normalized"));
export const sourceRawDir = path.resolve(process.env.PROTOCOL_SEARCH_RAW_DIR || path.join(sourceDataDir, "raw"));
export const sourceRegistryDir = path.resolve(process.env.PROTOCOL_SEARCH_REGISTRY_DIR || sourceDataDir);
export const sourceRegistryPath = path.join(sourceRegistryDir, "label_registry.json");
export const legacyCorrectionsPath = path.join(sourceRegistryDir, "label_corrections.json");
export const appDataDir = path.resolve(process.env.PROTOCOL_SEARCH_APP_DATA_DIR || path.join(repoRoot, "protocol_search", "data"));
export const manualCorrectionsPath = path.join(appDataDir, "registry", "manual_name_corrections.json");
export const configProfessorsPath = path.resolve(process.env.PROTOCOL_SEARCH_PROFESSOR_CONFIG || path.join(repoRoot, "config", "professors.yaml"));
export const generatedDir = path.join(appRoot, "generated");
export const publicGeneratedDir = path.join(appRoot, "public", "generated");

export async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  if (!existsSync(filePath)) return fallback;
  return JSON.parse(await readFile(filePath, "utf8")) as T;
}

export async function writeJson(filePath: string, data: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export async function listJsonFiles(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of await readdir(dir)) {
    const full = path.join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) out.push(...await listJsonFiles(full));
    else if (entry.endsWith(".json")) out.push(full);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

export function parseProfessorYaml(text: string): Array<{ canonical_name: string; aliases: string[]; fields: string[] }> {
  const records: Array<{ canonical_name: string; aliases: string[]; fields: string[] }> = [];
  let current: { canonical_name: string; aliases: string[]; fields: string[] } | null = null;
  let section: "aliases" | "fields" | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\t/g, "  ");
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed === "professors:") continue;
    if (trimmed.startsWith("- canonical_name:")) {
      if (current) records.push(current);
      current = { canonical_name: trimmed.replace("- canonical_name:", "").trim(), aliases: [], fields: [] };
      section = null;
      continue;
    }
    if (!current) continue;
    if (trimmed === "aliases:") {
      section = "aliases";
      continue;
    }
    if (trimmed === "fields:") {
      section = "fields";
      continue;
    }
    if (trimmed.startsWith("- ") && section) {
      current[section].push(trimmed.slice(2).trim());
    }
  }
  if (current) records.push(current);
  return records;
}

export async function readConfigProfessors(): Promise<Array<{ canonical_name: string; aliases: string[]; fields: string[] }>> {
  if (!existsSync(configProfessorsPath)) return [];
  return parseProfessorYaml(await readFile(configProfessorsPath, "utf8"));
}

export async function maybeReadRaw(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) return null;
  return readFile(filePath, "utf8");
}
