import { regularizeQuestionTaxonomy, TAXONOMY_REGISTRY } from "./taxonomy";
import { compactText, uniqueClean } from "./text";
import type { DataBundle, FollowUpQuestion, ProfessorRegistryEntry, QuestionRecord, RepairNote, SourceSentence } from "../types/schemas";

function textKey(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function isQuestionPrompt(value: string): boolean {
  return /[?]$/.test(value)
    || /^(?:(?:in|into|with|for|from|to|at|by)\s+)?(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should|aren't|isn't|don't|doesn't|won't|wouldn't)\b/i.test(value)
    || /^(?:compare|explain|describe|derive|calculate|write|draw|discuss|define|please|tell|show)\b/i.test(value)
    || /[:.]\s*(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should)\b/i.test(value);
}

function punctuate(value: string): string {
  const compacted = compactText(value);
  const text = compacted ? `${compacted[0].toLocaleUpperCase()}${compacted.slice(1)}` : "";
  if (!text || /[?.!]$/.test(text)) return text;
  return isQuestionPrompt(text) ? `${text}?` : `${text}.`;
}

export function splitCompoundQuestion(text: string): string[] {
  const byQuestionMark = text.match(/[^?]+\?(?:\s*|$)|[^?]+$/g)?.map(compactText).filter(Boolean) ?? [];
  const out: string[] = [];
  for (const sentence of byQuestionMark) {
    let clauses = sentence.split(/;\s+(?=(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should|compare|explain|describe|derive|calculate)\b)|,\s+(?=(?:and|but|then)\s+(?:what|why|how|where|when|which|who|can|could|would|does|do|did|is|are|was|were|have|has|should)\b)/i);
    if (clauses.length > 1 && !isQuestionPrompt(compactText(clauses[0]))) clauses = [sentence];
    for (const clause of clauses) {
      const cleaned = punctuate(clause.replace(/^\s*(?:and|but|then)\s+/i, ""));
      if (cleaned.length >= 8) out.push(cleaned);
    }
  }
  return uniqueClean(out);
}

function sourceSentence(question: QuestionRecord, text: string, kind: "original" | "translated_regularised", order: number): SourceSentence {
  const existing = question.original_sentences[Math.min(order, Math.max(question.original_sentences.length - 1, 0))];
  return {
    text,
    kind,
    source_file: existing?.source_file ?? question.source_file,
    source_path: existing?.source_path ?? question.source_path,
    page: existing?.page ?? question.source_page,
    location: existing?.location ?? question.source_location,
    original_order: order
  };
}

function refreshOriginalSentences(question: QuestionRecord): QuestionRecord {
  const repaired = structuredClone(question);
  const original = question.original_sentences.find((sentence) => sentence.kind === "original")?.text
    ?? question.original_sentences[0]?.text
    ?? question.question;
  const regularised = [question.question, ...question.followups.map((followup) => followup.text)].join(" ");
  repaired.original_sentences = [
    sourceSentence(question, original, "original", 0),
    sourceSentence(question, regularised, "translated_regularised", 1)
  ];
  return repaired;
}

function regularizeQuestionStructure(question: QuestionRecord): QuestionRecord {
  const repaired = structuredClone(question);
  const parts = splitCompoundQuestion(question.question);
  if (parts.length > 1) {
    repaired.question = parts[0];
    const existingKeys = new Set(repaired.followups.map((followup) => textKey(followup.text)));
    const created: FollowUpQuestion[] = [];
    for (const [index, text] of parts.slice(1).entries()) {
      if (existingKeys.has(textKey(text))) continue;
      created.push({
        id: `${question.protocol_id}:${question.id}:compound:${index + 1}`,
        text,
        relation: "compound-question follow-up",
        original_text: text,
        source_question_id: question.id,
        linkage_confidence: "high",
        repair_notes: []
      });
      existingKeys.add(textKey(text));
    }
    repaired.followups = [...created, ...repaired.followups];
    const note: RepairNote = {
      field: "question",
      old_value: question.question,
      new_value: { question: repaired.question, followups: repaired.followups.map((followup) => followup.text) },
      reason: "Separated a compound prompt into one main question and explicit follow-up questions.",
      confidence: 0.95,
      evidence: [question.question]
    };
    repaired.repair_notes.push(note);
  }
  return refreshOriginalSentences(regularizeQuestionTaxonomy(repaired));
}

function originalText(question: QuestionRecord): string {
  return question.original_sentences.find((sentence) => sentence.kind === "original")?.text
    ?? question.original_sentences[0]?.text
    ?? question.question;
}

function mergeDuplicateFollowup(owner: QuestionRecord, duplicate: QuestionRecord): void {
  const matching = owner.followups.find((followup) => textKey(followup.text) === textKey(duplicate.question));
  if (matching) {
    matching.original_text = originalText(duplicate);
    matching.source_question_id = duplicate.id;
    matching.original_location = duplicate.source_location ?? matching.original_location;
  }
  const known = new Set(owner.followups.map((followup) => textKey(followup.text)));
  for (const followup of duplicate.followups) {
    if (known.has(textKey(followup.text))) continue;
    const moved: FollowUpQuestion = {
      ...followup,
      source_question_id: followup.source_question_id ?? duplicate.id
    };
    owner.followups.push(moved);
    known.add(textKey(followup.text));
  }
  owner.recommendations.push(...duplicate.recommendations);
  owner.comments.push(...duplicate.comments);
  owner.repair_notes.push({
    field: "followups",
    old_value: duplicate.id,
    new_value: owner.id,
    reason: "Merged a nearby standalone question that exactly duplicated an explicitly linked follow-up.",
    confidence: 0.99,
    evidence: [duplicate.question, duplicate.professor_canonical]
  });
}

function regularizeProfessor(entry: ProfessorRegistryEntry): ProfessorRegistryEntry {
  const source = ` ${[...entry.fields, ...entry.subfields].join(" ").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const matches = (aliases: string[]) => aliases.some((alias) => source.includes(` ${alias.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `));
  const fields = TAXONOMY_REGISTRY.fields.filter((rule) => matches(rule.aliases)).map((rule) => rule.canonical).slice(0, 3);
  const subfields = TAXONOMY_REGISTRY.subfields.filter((rule) => matches(rule.aliases)).map((rule) => rule.canonical).slice(0, 6);
  return {
    ...entry,
    fields: fields.length ? fields : ["General Physics"],
    subfields: subfields.length ? subfields : ["General Physics"]
  };
}

export function regularizeBundle(input: DataBundle): DataBundle {
  const bundle = structuredClone(input);
  let compoundFollowups = 0;
  let mergedDuplicates = 0;

  for (const protocol of bundle.protocols) {
    const structured = protocol.questions.map((question) => {
      const repaired = regularizeQuestionStructure(question);
      compoundFollowups += repaired.followups.length - question.followups.length;
      return repaired;
    });
    const kept: QuestionRecord[] = [];
    const remap = new Map<string, string>();
    for (const question of structured) {
      const owner = [...kept].reverse().slice(0, 3).find((candidate) =>
        candidate.professor_canonical === question.professor_canonical
        && candidate.followups.some((followup) => textKey(followup.text) === textKey(question.question))
      );
      if (!owner) {
        kept.push(question);
        continue;
      }
      mergeDuplicateFollowup(owner, question);
      remap.set(question.id, owner.id);
      mergedDuplicates += 1;
    }
    const resolvedId = (id?: string): string | undefined => {
      let current = id;
      while (current && remap.has(current)) current = remap.get(current);
      return current;
    };
    protocol.study_recommendations = protocol.study_recommendations.map((record) => ({ ...record, question_id: resolvedId(record.question_id) }));
    protocol.professor_comments = protocol.professor_comments.map((record) => ({ ...record, question_id: resolvedId(record.question_id) }));
    protocol.questions = kept.map((question) => {
      const refreshed = refreshOriginalSentences(question);
      refreshed.recommendations = protocol.study_recommendations.filter((record) => record.question_id === refreshed.id || (!record.question_id && record.professor_canonical === refreshed.professor_canonical));
      refreshed.comments = protocol.professor_comments.filter((record) => record.question_id === refreshed.id || (!record.question_id && record.professor_canonical === refreshed.professor_canonical));
      return refreshed;
    });
    protocol.detected_fields = uniqueClean(protocol.questions.flatMap((question) => question.professor_fields));
    protocol.detected_tags = uniqueClean(protocol.questions.flatMap((question) => question.tags));
  }

  bundle.professors = bundle.professors.map(regularizeProfessor);
  bundle.recommendations = bundle.protocols.flatMap((protocol) => protocol.study_recommendations);
  bundle.comments = bundle.protocols.flatMap((protocol) => protocol.professor_comments);
  bundle.quality_issues = bundle.quality_issues.map((issue) => {
    const protocol = bundle.protocols.find((record) => record.protocol_id === issue.protocol_id);
    if (!protocol || !issue.question_id || protocol.questions.some((question) => question.id === issue.question_id)) return issue;
    return { ...issue, question_id: undefined, evidence: [...issue.evidence, `Original question id: ${issue.question_id}`] };
  });
  bundle.stats = {
    ...bundle.stats,
    protocols: bundle.protocols.length,
    questions: bundle.protocols.reduce((total, protocol) => total + protocol.questions.length, 0),
    professors: bundle.professors.length,
    recommendations: bundle.recommendations.length,
    comments: bundle.comments.length,
    quality_issues: bundle.quality_issues.length,
    compound_followups_created: compoundFollowups,
    duplicate_followup_questions_merged: mergedDuplicates
  };
  return bundle;
}
