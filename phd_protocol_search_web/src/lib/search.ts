import MiniSearch from "minisearch";
import type { DataBundle, ProtocolRecord, QuestionRecord } from "../types/schemas";

export type SearchDocument = {
  id: string;
  protocol_id: string;
  question_id: string;
  protocol_title: string;
  source_file: string;
  source_path: string;
  professor_extracted: string;
  professor_canonical: string;
  aliases: string;
  label: string;
  fields: string;
  subfields: string;
  question: string;
  followups: string;
  original_sentences: string;
  recommendations: string;
  comments: string;
  tags: string;
  topics: string;
  metadata: string;
};

export type StructuredFilters = {
  professorExtracted?: string;
  professorCanonical?: string;
  alias?: string;
  field?: string;
  subfield?: string;
  label?: string;
  tag?: string;
  topic?: string;
  sourceProtocol?: string;
};

export type RankedQuestion = {
  question: QuestionRecord;
  protocol: ProtocolRecord;
  score: number;
};

export function documentsForBundle(bundle: DataBundle): SearchDocument[] {
  const protocols = new Map(bundle.protocols.map((protocol) => [protocol.protocol_id, protocol]));
  return bundle.protocols.flatMap((protocol) =>
    protocol.questions.map((question) => ({
      id: `${question.protocol_id}:${question.id}`,
      protocol_id: question.protocol_id,
      question_id: question.id,
      protocol_title: protocol.title ?? "",
      source_file: question.source_file,
      source_path: question.source_path ?? "",
      professor_extracted: question.professor_extracted,
      professor_canonical: question.professor_canonical,
      aliases: question.professor_aliases.join(" "),
      label: question.professor_label,
      fields: question.professor_fields.join(" "),
      subfields: question.professor_subfields.join(" "),
      question: question.question,
      followups: question.followups.map((followup) => followup.text).join(" "),
      original_sentences: question.original_sentences.map((sentence) => sentence.text).join(" "),
      recommendations: question.recommendations.map((rec) => rec.text).join(" "),
      comments: question.comments.map((comment) => comment.text).join(" "),
      tags: question.tags.join(" "),
      topics: question.topics.join(" "),
      metadata: [
        protocols.get(question.protocol_id)?.short_summary,
        protocols.get(question.protocol_id)?.defense_topic,
        protocols.get(question.protocol_id)?.candidate_field,
        protocols.get(question.protocol_id)?.detected_professors.join(" "),
        protocols.get(question.protocol_id)?.detected_fields.join(" ")
      ].filter(Boolean).join(" ")
    }))
  );
}

export function createMiniSearch(documents: SearchDocument[]): MiniSearch<SearchDocument> {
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
    searchOptions: {
      boost: { question: 3, followups: 2, professor_canonical: 2, tags: 1.5, topics: 1.5 },
      fuzzy: 0.2,
      prefix: true
    }
  });
  miniSearch.addAll(documents);
  return miniSearch;
}

function includesAny(values: string[], needle?: string): boolean {
  if (!needle) return true;
  const normalized = needle.toLocaleLowerCase();
  return values.some((value) => value.toLocaleLowerCase() === normalized || value.toLocaleLowerCase().includes(normalized));
}

function filterMatch(question: QuestionRecord, filters: StructuredFilters): { ok: boolean; bonus: number } {
  let bonus = 0;
  const checks: Array<[boolean, number]> = [
    [!filters.professorExtracted || question.professor_extracted.toLocaleLowerCase().includes(filters.professorExtracted.toLocaleLowerCase()), 12],
    [!filters.professorCanonical || question.professor_canonical.toLocaleLowerCase().includes(filters.professorCanonical.toLocaleLowerCase()), 16],
    [includesAny(question.professor_aliases, filters.alias), 8],
    [includesAny(question.professor_fields, filters.field), 8],
    [includesAny(question.professor_subfields, filters.subfield), 6],
    [!filters.label || question.professor_label === filters.label, 8],
    [includesAny(question.tags, filters.tag), 6],
    [includesAny(question.topics, filters.topic), 6],
    [!filters.sourceProtocol || question.protocol_id === filters.sourceProtocol, 12]
  ];
  for (const [ok, weight] of checks) {
    if (!ok) return { ok: false, bonus: 0 };
    if (weight && Object.values(filters).some(Boolean)) bonus += weight;
  }
  return { ok: true, bonus };
}

export function questionMatchesFilters(question: QuestionRecord, filters: StructuredFilters): boolean {
  return filterMatch(question, filters).ok;
}

export function searchBundle(bundle: DataBundle, query: string, filters: StructuredFilters = {}, miniSearch?: MiniSearch<SearchDocument>): RankedQuestion[] {
  const questionById = new Map<string, { question: QuestionRecord; protocol: ProtocolRecord }>();
  for (const protocol of bundle.protocols) {
    for (const question of protocol.questions) {
      questionById.set(`${question.protocol_id}:${question.id}`, { question, protocol });
    }
  }
  const trimmed = query.trim();
  const searcher = miniSearch ?? createMiniSearch(documentsForBundle(bundle));
  const baseScores = new Map<string, number>();
  if (trimmed) {
    for (const result of searcher.search(trimmed)) {
      baseScores.set(String(result.id), result.score);
    }
  } else {
    for (const id of questionById.keys()) baseScores.set(id, 1);
  }
  const ranked: RankedQuestion[] = [];
  for (const [id, score] of baseScores) {
    const item = questionById.get(id);
    if (!item) continue;
    const filter = filterMatch(item.question, filters);
    if (!filter.ok) continue;
    ranked.push({ ...item, score: score + filter.bonus });
  }
  return ranked.sort((a, b) => b.score - a.score);
}
