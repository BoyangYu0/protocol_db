import { recommendationCategory } from "./categories";
import { compactText, splitSentences, uniqueClean } from "./text";
import type { ProtocolRecord, RecommendationRecord } from "../types/schemas";

const advicePattern = /\b(prepare|study|read|look up|look at|review|skim|bring|check|practice|use|browse|reread|refresh|inspect|attend|talk to|know|think about|make sure|recommend)\b/i;
const lowInfoPattern = /\b(good luck|best regards|do not remember|don't remember|no guarantee|chair:|first round|second round)\b/i;

export function cleanRecommendation(text: string): string {
  const cleaned = compactText(text)
    .replace(/^\s*(preparation|summary|study notes)\s*:\s*/i, "")
    .replace(/^\s*([A-Z][\w.-]+:|[-*]+|\d+\)|\*{2,}|={2,}|->)\s*/i, "")
    .replace(/\s*->\s*/g, " ")
    .trim();
  return cleaned ? cleaned.charAt(0).toLocaleUpperCase() + cleaned.slice(1) : "";
}

export function isInformativeRecommendation(text: string, confidence = 0.5): boolean {
  const cleaned = cleanRecommendation(text);
  if (cleaned.split(/\s+/).length < 6) return false;
  if (lowInfoPattern.test(cleaned)) return false;
  if (cleaned.includes("?") && !/^(prepare|study|read|review|look|check|practice|use|browse|skim|bring|know|think)/i.test(cleaned)) return false;
  if (confidence < 0.4 && !advicePattern.test(cleaned)) return false;
  return true;
}

export function normalizeRecommendation(raw: Record<string, unknown>, protocol: ProtocolRecord, index: number): RecommendationRecord | null {
  const text = cleanRecommendation(String(raw.recommendation_text ?? raw.text ?? ""));
  const confidence = typeof raw.confidence === "number" ? raw.confidence : 0.5;
  if (!isInformativeRecommendation(text, confidence)) return null;
  const relatedFields = uniqueClean([...(raw.related_fields as unknown[] ?? []), ...protocol.detected_fields]);
  const tags = uniqueClean([...(raw.related_tags as unknown[] ?? []), ...protocol.detected_tags]);
  return {
    id: compactText(raw.recommendation_id ?? raw.id) || `${protocol.protocol_id}:rec:${index}`,
    protocol_id: protocol.protocol_id,
    question_id: compactText(raw.related_question_id ?? raw.question_id) || undefined,
    professor_canonical: compactText(raw.related_professor ?? raw.professor_canonical) || undefined,
    category: recommendationCategory(text, relatedFields),
    text,
    source_context: compactText(raw.source_context) || undefined,
    confidence,
    topics: relatedFields,
    tags
  };
}

export function extractNarrativeRecommendations(rawText: string, protocol: ProtocolRecord, existing: RecommendationRecord[]): RecommendationRecord[] {
  const seen = new Set(existing.map((rec) => rec.text.toLocaleLowerCase()));
  const extracted: RecommendationRecord[] = [];
  for (const sentence of splitSentences(rawText)) {
    if (!advicePattern.test(sentence)) continue;
    const cleaned = cleanRecommendation(sentence);
    if (!isInformativeRecommendation(cleaned, 0.45)) continue;
    const key = cleaned.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    extracted.push({
      id: `${protocol.protocol_id}:heuristic:${extracted.length + 1}`,
      protocol_id: protocol.protocol_id,
      category: recommendationCategory(cleaned, protocol.detected_fields),
      text: cleaned,
      source_context: sentence,
      confidence: 0.45,
      topics: protocol.detected_fields,
      tags: protocol.detected_tags
    });
  }
  return extracted;
}
