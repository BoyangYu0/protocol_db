import { inferLabel } from "./categories";
import { compactText, nameKey, uniqueClean } from "./text";
import type { DataQualityIssue, ProfessorRegistryEntry, RepairNote } from "../types/schemas";

export type RawRegistry = {
  professors?: unknown[];
  fields?: unknown[];
  experiments?: unknown[];
  tags?: unknown[];
};

export type ManualCorrections = {
  professors?: Record<string, string>;
  professor_metadata?: Record<string, Partial<ProfessorRegistryEntry> & {
    theory_experiment?: string;
    institute?: string;
    lookup_sources?: Array<{
      url?: string;
      label?: string;
      source_title?: string;
      note?: string;
      lookup_note?: string;
      confidence?: number;
      date_checked?: string;
    }>;
  }>;
};

export type RegistryBuildResult = {
  professors: ProfessorRegistryEntry[];
  aliasMap: Record<string, string>;
  reviewQueue: DataQualityIssue[];
  fields: string[];
  experiments: string[];
  tags: string[];
};

function numberConfidence(value: unknown, fallback: number): number {
  if (typeof value !== "number" || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function inferInstitute(entry: ProfessorRegistryEntry): { institute: string; confidence: number; sources: string[] } {
  if (entry.institute) {
    return { institute: entry.institute, confidence: entry.institute_confidence ?? entry.confidence, sources: entry.institute_sources };
  }
  const evidence = [
    entry.lookup_note ?? "",
    ...entry.lookup_sources.flatMap((source) => [source.url, source.source_title ?? "", source.lookup_note ?? ""])
  ].join(" ").toLocaleLowerCase();
  const sourceUrls = entry.lookup_sources.map((source) => source.url);
  const checks: Array<[RegExp, string, number]> = [
    [/physik\.lmu|theorie\.physik\.lmu|lmu munich|ludwig-maximilians|lmu\b/, "LMU Munich", 0.85],
    [/tum\.de|technical university of munich|\btum\b/, "Technical University of Munich", 0.82],
    [/mpp\.mpg|max planck institute for physics|mpi fuer physik|mpi für physik/, "Max Planck Institute for Physics", 0.82],
    [/mpa-garching|max planck institute for astrophysics/, "Max Planck Institute for Astrophysics", 0.82],
    [/ipp\.mpg|max planck institute for plasma physics/, "Max Planck Institute for Plasma Physics", 0.82],
    [/cern\.ch|\bcern\b|compass/, "CERN / collaboration page", 0.7],
    [/orcid\.org/, "ORCID profile", 0.65]
  ];
  for (const [pattern, institute, confidence] of checks) {
    if (pattern.test(evidence)) return { institute, confidence, sources: sourceUrls };
  }
  return { institute: "Needs review", confidence: 0.25, sources: sourceUrls };
}

export function buildRegistry(
  rawRegistry: RawRegistry,
  manual: ManualCorrections = {},
  configProfessors: Array<{ canonical_name: string; aliases: string[]; fields: string[] }> = [],
  dateChecked = new Date().toISOString().slice(0, 10)
): RegistryBuildResult {
  const entries = new Map<string, ProfessorRegistryEntry>();
  const aliasMap: Record<string, string> = {};
  const reviewQueue: DataQualityIssue[] = [];

  const ensure = (canonical: string, confidence = 0.55): ProfessorRegistryEntry => {
    const cleanCanonical = compactText(canonical) || "unknown";
    const existing = entries.get(cleanCanonical);
    if (existing) return existing;
    const entry: ProfessorRegistryEntry = {
      canonical_name: cleanCanonical,
      aliases: cleanCanonical === "unknown" ? [] : [cleanCanonical],
      extracted_variants: [],
      institute: undefined,
      institute_confidence: undefined,
      institute_sources: [],
      fields: [],
      subfields: [],
      label: "unknown",
      confidence,
      lookup_sources: [],
      repair_notes: [],
      warnings: []
    };
    entries.set(cleanCanonical, entry);
    return entry;
  };

  for (const prof of configProfessors) {
    const entry = ensure(prof.canonical_name, 0.85);
    entry.aliases = uniqueClean([...entry.aliases, ...prof.aliases, prof.canonical_name]);
    entry.fields = uniqueClean([...entry.fields, ...prof.fields]);
    entry.subfields = uniqueClean([...entry.subfields, ...prof.fields]);
    entry.label = inferLabel(entry.fields, []);
    entry.confidence = Math.max(entry.confidence, 0.85);
  }

  const manualProfessors = manual.professors ?? {};
  for (const [raw, canonical] of Object.entries(manualProfessors)) {
    const entry = ensure(canonical, canonical === "unknown" ? 0.2 : 0.75);
    entry.aliases = uniqueClean([...entry.aliases, raw, canonical]);
    entry.extracted_variants = uniqueClean([...entry.extracted_variants, raw]);
    const note: RepairNote = {
      field: "canonical_name",
      old_value: raw,
      new_value: canonical,
      reason: "Manual professor name correction",
      confidence: canonical === "unknown" ? 0.2 : 0.85,
      evidence: ["manual_name_corrections.json"]
    };
    entry.repair_notes.push(note);
    aliasMap[nameKey(raw)] = entry.canonical_name;
  }

  for (const rawValue of rawRegistry.professors ?? []) {
    const rawName = compactText(rawValue);
    if (!rawName) continue;
    const canonical = manualProfessors[rawName] ?? rawName;
    const entry = ensure(canonical, canonical === rawName ? 0.55 : 0.75);
    entry.aliases = uniqueClean([...entry.aliases, rawName, canonical]);
    entry.extracted_variants = uniqueClean([...entry.extracted_variants, rawName]);
    aliasMap[nameKey(rawName)] = entry.canonical_name;
    if (canonical === "unknown") {
      entry.warnings.push(`Unknown professor label from ${rawName}`);
      reviewQueue.push({
        id: `unknown-professor-${nameKey(rawName)}`,
        category: "unknown_professors",
        severity: "warning",
        professor: rawName,
        message: `Professor label '${rawName}' resolves to unknown.`,
        evidence: [rawName]
      });
    } else if (canonical.split(/\s+/).length < 2) {
      entry.warnings.push("Canonical name appears incomplete.");
      reviewQueue.push({
        id: `incomplete-professor-${nameKey(rawName)}`,
        category: "low_confidence_registry_corrections",
        severity: "warning",
        professor: rawName,
        message: `Canonical professor '${canonical}' appears incomplete.`,
        evidence: [rawName, canonical]
      });
    }
  }

  for (const [canonical, metadata] of Object.entries(manual.professor_metadata ?? {})) {
    const entry = ensure(canonical, numberConfidence(metadata.confidence, 0.75));
    entry.aliases = uniqueClean([...entry.aliases, ...(metadata.aliases ?? []), canonical]);
    entry.fields = uniqueClean([...entry.fields, ...(metadata.fields ?? [])]);
    entry.subfields = uniqueClean([...entry.subfields, ...(metadata.subfields ?? metadata.fields ?? [])]);
    entry.label = inferLabel(entry.fields, [], metadata.label ?? metadata.theory_experiment);
    entry.confidence = Math.max(entry.confidence, numberConfidence(metadata.confidence, entry.confidence));
    entry.lookup_note = metadata.lookup_note ?? entry.lookup_note;
    entry.institute = metadata.institute ?? entry.institute;
    entry.institute_confidence = metadata.institute_confidence ?? entry.institute_confidence;
    entry.institute_sources = uniqueClean([...entry.institute_sources, ...(metadata.institute_sources ?? [])]);
    entry.lookup_sources = [
      ...entry.lookup_sources,
      ...(metadata.lookup_sources ?? []).flatMap((source) => {
        const legacySource = source as typeof source & { label?: string; note?: string };
        const url = compactText(legacySource.url);
        if (!url) return [];
        return [{
          url,
          source_title: compactText(legacySource.source_title ?? legacySource.label) || undefined,
          date_checked: source.date_checked ?? dateChecked,
          lookup_note: compactText(legacySource.lookup_note ?? legacySource.note) || undefined,
          confidence: numberConfidence(source.confidence, entry.confidence)
        }];
      })
    ];
  }

  for (const entry of entries.values()) {
    for (const alias of entry.aliases) aliasMap[nameKey(alias)] = entry.canonical_name;
    entry.label = inferLabel(entry.fields, [], entry.label);
    const institute = inferInstitute(entry);
    entry.institute = institute.institute;
    entry.institute_confidence = institute.confidence;
    entry.institute_sources = uniqueClean([...entry.institute_sources, ...institute.sources]);
    if (entry.label === "unknown" || entry.fields.length === 0) {
      entry.warnings.push("Unknown field or theory/experiment label.");
      reviewQueue.push({
        id: `unknown-meta-${nameKey(entry.canonical_name)}`,
        category: "low_confidence_registry_corrections",
        severity: "warning",
        professor: entry.canonical_name,
        message: `Professor '${entry.canonical_name}' has unknown field or label.`,
        evidence: entry.aliases
      });
    }
  }

  const aliasToCanonicals = new Map<string, Set<string>>();
  for (const entry of entries.values()) {
    for (const alias of entry.aliases) {
      const key = nameKey(alias);
      if (!key) continue;
      const set = aliasToCanonicals.get(key) ?? new Set<string>();
      set.add(entry.canonical_name);
      aliasToCanonicals.set(key, set);
    }
  }
  for (const [key, canonicals] of aliasToCanonicals) {
    if (canonicals.size > 1) {
      reviewQueue.push({
        id: `ambiguous-alias-${key}`,
        category: "ambiguous_aliases",
        severity: "warning",
        message: `Alias '${key}' maps to multiple canonical professors.`,
        evidence: [...canonicals].sort()
      });
    }
  }

  const duplicateCanonicalKeys = new Map<string, string[]>();
  for (const entry of entries.values()) {
    const key = nameKey(entry.canonical_name);
    duplicateCanonicalKeys.set(key, [...(duplicateCanonicalKeys.get(key) ?? []), entry.canonical_name]);
  }
  for (const [key, names] of duplicateCanonicalKeys) {
    const unique = uniqueClean(names);
    if (unique.length > 1) {
      reviewQueue.push({
        id: `duplicate-canonical-${key}`,
        category: "duplicate_canonical_names",
        severity: "warning",
        message: `Duplicate canonical name key '${key}' exists.`,
        evidence: unique
      });
    }
  }

  return {
    professors: [...entries.values()].sort((a, b) => a.canonical_name.localeCompare(b.canonical_name)),
    aliasMap,
    reviewQueue,
    fields: uniqueClean(rawRegistry.fields ?? []),
    experiments: uniqueClean(rawRegistry.experiments ?? []),
    tags: uniqueClean(rawRegistry.tags ?? [])
  };
}

export class ProfessorResolver {
  private readonly aliasMap: Map<string, string>;
  private readonly entries: Map<string, ProfessorRegistryEntry>;

  constructor(professors: ProfessorRegistryEntry[], aliasMap: Record<string, string>) {
    this.aliasMap = new Map(Object.entries(aliasMap));
    this.entries = new Map(professors.map((entry) => [entry.canonical_name, entry]));
    for (const entry of professors) {
      this.aliasMap.set(nameKey(entry.canonical_name), entry.canonical_name);
      for (const alias of entry.aliases) this.aliasMap.set(nameKey(alias), entry.canonical_name);
    }
  }

  resolve(raw: unknown): string {
    const text = compactText(raw);
    if (!text) return "unknown";
    return this.aliasMap.get(nameKey(text)) ?? text;
  }

  meta(raw: unknown): ProfessorRegistryEntry {
    const canonical = this.resolve(raw);
    return this.entries.get(canonical) ?? {
      canonical_name: canonical,
      aliases: canonical === "unknown" ? [] : [canonical],
      extracted_variants: [],
      institute: "Needs review",
      institute_confidence: 0.25,
      institute_sources: [],
      fields: [],
      subfields: [],
      label: "unknown",
      confidence: 0.5,
      lookup_sources: [],
      repair_notes: [],
      warnings: canonical === "unknown" ? ["Professor identity is unknown."] : []
    };
  }
}
