export function compactText(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

export function listify<T = unknown>(value: unknown): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value as T[] : [value as T];
}

export function uniqueClean(values: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const text = compactText(value);
    const key = text.toLocaleLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

export function nameKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(value: string): string {
  const slug = nameKey(value).replace(/\s+/g, "_");
  return slug || "item";
}

export function splitSentences(value: string): string[] {
  return value
    .split(/(?<=[.!?])\s+|\n{2,}/g)
    .map(compactText)
    .filter((part) => part.length > 20);
}
