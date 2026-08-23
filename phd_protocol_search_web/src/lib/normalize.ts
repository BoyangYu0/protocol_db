import { inferLabel } from "./categories";
import { repairFollowups } from "./followups";
import { extractNarrativeRecommendations, normalizeRecommendation } from "./recommendations";
import { ProfessorResolver } from "./registry";
import { compactText, listify, uniqueClean } from "./text";
import type { CommentRecord, DataQualityIssue, FollowUpQuestion, ProtocolRecord, QuestionRecord } from "../types/schemas";
import { protocolRecordSchema } from "../types/schemas";

export type NormalizationResult = {
  protocol: ProtocolRecord | null;
  issues: DataQualityIssue[];
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function coerceFollowup(raw: unknown, questionId: string, index: number): FollowUpQuestion | null {
  if (typeof raw === "string") {
    const text = compactText(raw);
    return text ? { id: `${questionId}:followup:${index}`, text, relation: "clarification", linkage_confidence: "high", repair_notes: [] } : null;
  }
  const item = asRecord(raw);
  const text = compactText(item.text ?? item.question_text ?? item.followup_text);
  if (!text) return null;
  const confidence = item.linkage_confidence === "medium" || item.linkage_confidence === "low" ? item.linkage_confidence : "high";
  return {
    id: compactText(item.id) || `${questionId}:followup:${index}`,
    text,
    relation: compactText(item.relation) || "clarification",
    original_location: compactText(item.original_location) || undefined,
    original_order: typeof item.original_order === "number" ? item.original_order : index,
    linkage_confidence: confidence,
    repair_notes: []
  };
}

function normalizeComment(raw: unknown, protocolId: string, resolver: ProfessorResolver, index: number, questionId?: string): CommentRecord | null {
  const item = asRecord(raw);
  const text = compactText(item.comment_text ?? item.text);
  if (!text) return null;
  const professor = compactText(item.professor ?? item.professor_extracted) || "unknown";
  return {
    id: compactText(item.comment_id ?? item.id) || `${protocolId}:comment:${index}`,
    protocol_id: protocolId,
    question_id: questionId,
    professor_extracted: professor,
    professor_canonical: resolver.resolve(item.canonical_professor ?? item.professor_canonical ?? professor),
    text,
    comment_type: compactText(item.comment_type) || "other",
    sentiment: compactText(item.sentiment) || "unknown",
    source_context: compactText(item.source_context) || undefined,
    confidence: typeof item.confidence === "number" ? item.confidence : 0.5
  };
}

export function normalizeRawProtocol(raw: unknown, resolver: ProfessorResolver, sourcePath?: string): NormalizationResult {
  const data = asRecord(raw);
  const issues: DataQualityIssue[] = [];
  const protocolId = compactText(data.protocol_id) || compactText(data.id) || compactText(data.source_file).replace(/\.[^.]+$/, "") || "protocol";
  const sourceFile = compactText(data.source_file) || `${protocolId}.json`;
  const detectedFields = uniqueClean(listify(data.detected_fields));
  const detectedExperiments = uniqueClean(listify(data.detected_experiments));
  const detectedTags = uniqueClean(listify(data.detected_tags));
  const protocolBase: ProtocolRecord = {
    protocol_id: protocolId,
    title: compactText(data.title ?? data.short_summary ?? protocolId) || undefined,
    source_file: sourceFile,
    source_path: sourcePath,
    candidate: compactText(data.candidate) || undefined,
    date: compactText(data.date) || undefined,
    year: typeof data.year === "number" ? data.year : null,
    candidate_field: compactText(data.candidate_field) || undefined,
    defense_topic: compactText(data.defense_topic) || undefined,
    original_language: compactText(data.original_language) || "unknown",
    short_summary: compactText(data.short_summary) || undefined,
    detected_professors: uniqueClean(listify(data.detected_professors).map((name) => resolver.resolve(name))),
    detected_fields: detectedFields,
    detected_experiments: detectedExperiments,
    detected_tags: detectedTags,
    professor_mentions: [],
    questions: [],
    study_recommendations: [],
    professor_comments: [],
    metadata_confidence: typeof data.metadata_confidence === "number" ? data.metadata_confidence : 0.5,
    extraction_model: compactText(data.extraction_model) || undefined,
    extraction_version: compactText(data.extraction_version) || "web-v1",
    notes: compactText(data.notes) || undefined
  };

  const protocolComments = listify(data.professor_comments)
    .map((comment, index) => normalizeComment(comment, protocolId, resolver, index + 1))
    .filter((comment): comment is CommentRecord => Boolean(comment));

  const rawQuestions = listify<Record<string, unknown>>(data.questions).map(asRecord);
  const questions: QuestionRecord[] = [];
  rawQuestions.forEach((rawQuestion, index) => {
    const qid = compactText(rawQuestion.question_id ?? rawQuestion.id) || `Q${String(index + 1).padStart(3, "0")}`;
    const questionText = compactText(rawQuestion.question_text ?? rawQuestion.text ?? rawQuestion.original_question_text);
    if (!questionText) {
      issues.push({
        id: `${protocolId}-${qid}-schema`,
        category: "records_failing_schema_validation",
        severity: "error",
        protocol_id: protocolId,
        question_id: qid,
        message: "Question record has no text.",
        evidence: [JSON.stringify(rawQuestion).slice(0, 300)]
      });
      return;
    }
    const extracted = compactText(rawQuestion.professor ?? rawQuestion.professor_extracted) || "unknown";
    const meta = resolver.meta(rawQuestion.canonical_professor ?? rawQuestion.professor_canonical ?? extracted);
    const fields = uniqueClean([...listify(rawQuestion.fields), ...listify(rawQuestion.professor_fields), ...meta.fields]);
    const experiments = uniqueClean(listify(rawQuestion.experiments));
    const label = inferLabel(fields, experiments, compactText(rawQuestion.theory_or_experiment ?? rawQuestion.professor_label));
    const followups = listify(rawQuestion.followups)
      .map((item, fIndex) => coerceFollowup(item, `${protocolId}:${qid}`, fIndex + 1))
      .filter((followup): followup is FollowUpQuestion => Boolean(followup));
    const originalSentenceText = uniqueClean([
      rawQuestion.original_question_text,
      rawQuestion.question_text,
      rawQuestion.text,
      ...listify(rawQuestion.source_sentences)
    ]);
    let question: QuestionRecord = {
      id: qid,
      protocol_id: protocolId,
      source_file: sourceFile,
      source_path: sourcePath,
      source_page: compactText(rawQuestion.source_page ?? rawQuestion.page) || undefined,
      source_location: compactText(rawQuestion.source_location ?? rawQuestion.location ?? rawQuestion.source_start) || undefined,
      professor_extracted: extracted,
      professor_canonical: meta.canonical_name,
      professor_aliases: meta.aliases,
      professor_label: label,
      professor_fields: fields,
      professor_subfields: uniqueClean([...meta.subfields, ...fields]),
      question: questionText,
      followups,
      original_sentences: originalSentenceText.map((text, order) => ({
        text,
        kind: order === 0 ? "original" as const : "translated_regularised" as const,
        source_file: sourceFile,
        source_path: sourcePath,
        page: compactText(rawQuestion.source_page ?? rawQuestion.page) || undefined,
        location: compactText(rawQuestion.source_location ?? rawQuestion.location) || undefined,
        original_order: order
      })),
      tags: uniqueClean([...listify(rawQuestion.tags), ...listify(rawQuestion.keywords)]),
      topics: uniqueClean([...fields, ...experiments, ...detectedFields]),
      recommendations: [],
      comments: [],
      extraction_confidence: typeof rawQuestion.confidence === "number" ? rawQuestion.confidence : 0.5,
      linkage_confidence: "high",
      repair_notes: [],
      warnings: [...meta.warnings]
    };
    question = repairFollowups(question);
    if (question.professor_canonical === "unknown") {
      question.warnings.push("Professor identity is uncertain.");
      issues.push({
        id: `${protocolId}-${qid}-unknown-professor`,
        category: "unknown_professors",
        severity: "warning",
        protocol_id: protocolId,
        question_id: qid,
        professor: extracted,
        message: "Question professor is unknown.",
        evidence: [question.question]
      });
    }
    if (question.original_sentences.length === 0) {
      issues.push({
        id: `${protocolId}-${qid}-missing-original`,
        category: "missing_original_sentences",
        severity: "warning",
        protocol_id: protocolId,
        question_id: qid,
        message: "Question has no original/source sentence.",
        evidence: [question.question]
      });
    }
    for (const followup of question.followups) {
      if (followup.linkage_confidence !== "high") {
        issues.push({
          id: `${protocolId}-${qid}-${followup.id}-low-followup`,
          category: "low_confidence_followup_links",
          severity: "warning",
          protocol_id: protocolId,
          question_id: qid,
          message: `Follow-up linkage confidence is ${followup.linkage_confidence}.`,
          evidence: [followup.text]
        });
      }
    }
    questions.push(question);
  });

  protocolBase.questions = questions;
  protocolBase.professor_comments = protocolComments;
  protocolBase.study_recommendations = listify<Record<string, unknown>>(data.study_recommendations)
    .map(asRecord)
    .map((rec, index) => normalizeRecommendation(rec, protocolBase, index + 1))
    .filter((rec): rec is NonNullable<typeof rec> => Boolean(rec));
  protocolBase.study_recommendations = [
    ...protocolBase.study_recommendations,
    ...extractNarrativeRecommendations(compactText(data.english_text) || compactText(data.original_text), protocolBase, protocolBase.study_recommendations)
  ];

  for (const question of protocolBase.questions) {
    question.recommendations = protocolBase.study_recommendations.filter((rec) => rec.question_id === question.id || (!rec.question_id && rec.professor_canonical === question.professor_canonical));
    question.comments = protocolComments.filter((comment) => comment.question_id === question.id || (!comment.question_id && comment.professor_canonical === question.professor_canonical));
  }

  if (protocolBase.questions.length === 0) {
    issues.push({
      id: `${protocolId}-no-questions`,
      category: "protocols_with_no_questions",
      severity: "warning",
      protocol_id: protocolId,
      message: "Protocol has no normalized questions.",
      evidence: [sourceFile]
    });
  }
  for (const rec of protocolBase.study_recommendations) {
    if (!rec.question_id && !rec.professor_canonical && rec.topics.length === 0) {
      issues.push({
        id: `${rec.id}-unlinked-recommendation`,
        category: "recommendations_without_linked_topic_or_professor",
        severity: "warning",
        protocol_id: protocolId,
        message: "Recommendation has no linked topic, question, or professor.",
        evidence: [rec.text]
      });
    }
  }

  const parsed = protocolRecordSchema.safeParse(protocolBase);
  if (!parsed.success) {
    issues.push({
      id: `${protocolId}-schema-validation`,
      category: "records_failing_schema_validation",
      severity: "error",
      protocol_id: protocolId,
      message: parsed.error.message,
      evidence: [sourceFile]
    });
    return { protocol: null, issues };
  }
  return { protocol: parsed.data, issues };
}
