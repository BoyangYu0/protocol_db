import { dataBundleSchema, protocolPatchSchema, type DataBundle, type ProtocolPatch, type ProtocolRecord } from "../types/schemas";
import bundledData from "./generatedBundle.json";

const patchStorageKey = "phd-protocol-search-patches";

export async function loadBundle(): Promise<DataBundle> {
  let parsed: DataBundle;
  try {
    const response = await fetch("./generated/protocol_bundle.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load generated protocol bundle: ${response.status}`);
    parsed = dataBundleSchema.parse(await response.json());
  } catch {
    parsed = dataBundleSchema.parse(bundledData);
  }
  const localProtocols = loadLocalProtocols();
  if (localProtocols.length === 0) return parsed;
  return dataBundleSchema.parse({
    ...parsed,
    protocols: [...parsed.protocols, ...localProtocols],
    recommendations: [...parsed.recommendations, ...localProtocols.flatMap((protocol) => protocol.study_recommendations)],
    comments: [...parsed.comments, ...localProtocols.flatMap((protocol) => protocol.professor_comments)],
    stats: {
      ...parsed.stats,
      local_protocols: localProtocols.length,
      protocols: parsed.protocols.length + localProtocols.length,
      questions: parsed.stats.questions + localProtocols.reduce((total, protocol) => total + protocol.questions.length, 0)
    }
  });
}

export function loadLocalProtocols(): ProtocolRecord[] {
  try {
    const raw = localStorage.getItem(patchStorageKey);
    if (!raw) return [];
    const patches = JSON.parse(raw) as unknown[];
    return patches.flatMap((patch) => protocolPatchSchema.parse(patch).protocols);
  } catch {
    return [];
  }
}

export function savePatch(patch: ProtocolPatch): void {
  const existing = loadStoredPatches();
  localStorage.setItem(patchStorageKey, JSON.stringify([...existing, patch]));
}

export function loadStoredPatches(): ProtocolPatch[] {
  try {
    const raw = localStorage.getItem(patchStorageKey);
    if (!raw) return [];
    return (JSON.parse(raw) as unknown[]).map((patch) => protocolPatchSchema.parse(patch));
  } catch {
    return [];
  }
}

export function clearLocalPatches(): void {
  localStorage.removeItem(patchStorageKey);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function importPatch(file: File): Promise<ProtocolPatch> {
  const patch = protocolPatchSchema.parse(JSON.parse(await file.text()));
  savePatch(patch);
  return patch;
}
