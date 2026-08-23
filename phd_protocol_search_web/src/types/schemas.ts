import { z } from "zod";

export const labelSchema = z.enum(["theory", "experiment", "mixed", "unknown"]);
export type ProfessorLabel = z.infer<typeof labelSchema>;

export const sourceSentenceSchema = z.object({
  text: z.string(),
  kind: z.enum(["original", "translated_regularised"]).default("original"),
  source_file: z.string().optional(),
  source_path: z.string().optional(),
  page: z.string().optional(),
  location: z.string().optional(),
  original_order: z.number().optional()
});
export type SourceSentence = z.infer<typeof sourceSentenceSchema>;

export const repairNoteSchema = z.object({
  field: z.string(),
  old_value: z.unknown().optional(),
  new_value: z.unknown().optional(),
  reason: z.string(),
  confidence: z.number().min(0).max(1),
  evidence: z.array(z.string()).default([])
});
export type RepairNote = z.infer<typeof repairNoteSchema>;

export const followUpQuestionSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  original_text: z.string().optional(),
  source_question_id: z.string().optional(),
  relation: z.string().default("clarification"),
  original_location: z.string().optional(),
  original_order: z.number().optional(),
  linkage_confidence: z.enum(["high", "medium", "low"]).default("high"),
  repair_notes: z.array(repairNoteSchema).default([])
});
export type FollowUpQuestion = z.infer<typeof followUpQuestionSchema>;

export const recommendationRecordSchema = z.object({
  id: z.string(),
  protocol_id: z.string(),
  question_id: z.string().optional(),
  professor_canonical: z.string().optional(),
  category: z.enum([
    "physics concepts",
    "analysis/statistics methods",
    "detector/experiment/software topics",
    "defense strategy",
    "professor-specific preparation",
    "exam atmosphere",
    "general preparation advice"
  ]),
  text: z.string().min(1),
  source_context: z.string().optional(),
  confidence: z.number().min(0).max(1).default(0.5),
  topics: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([])
});
export type RecommendationRecord = z.infer<typeof recommendationRecordSchema>;

export const commentRecordSchema = z.object({
  id: z.string(),
  protocol_id: z.string(),
  question_id: z.string().optional(),
  professor_extracted: z.string().default("unknown"),
  professor_canonical: z.string().default("unknown"),
  text: z.string().min(1),
  comment_type: z.string().default("other"),
  sentiment: z.string().default("unknown"),
  source_context: z.string().optional(),
  confidence: z.number().min(0).max(1).default(0.5)
});
export type CommentRecord = z.infer<typeof commentRecordSchema>;

export const professorMentionSchema = z.object({
  raw_text: z.string().default("unknown"),
  canonical_name: z.string().default("unknown"),
  aliases: z.array(z.string()).default([]),
  field: z.string().optional(),
  subfields: z.array(z.string()).default([]),
  label: labelSchema.default("unknown"),
  confidence: z.number().min(0).max(1).default(0.5),
  original_value: z.string().optional(),
  warnings: z.array(z.string()).default([])
});
export type ProfessorMention = z.infer<typeof professorMentionSchema>;

export const questionRecordSchema = z.object({
  id: z.string(),
  protocol_id: z.string(),
  source_file: z.string(),
  source_path: z.string().optional(),
  source_page: z.string().optional(),
  source_location: z.string().optional(),
  professor_extracted: z.string().default("unknown"),
  professor_canonical: z.string().default("unknown"),
  professor_aliases: z.array(z.string()).default([]),
  professor_label: labelSchema.default("unknown"),
  professor_fields: z.array(z.string()).default([]),
  professor_subfields: z.array(z.string()).default([]),
  question: z.string().min(1),
  followups: z.array(followUpQuestionSchema).default([]),
  original_sentences: z.array(sourceSentenceSchema).default([]),
  tags: z.array(z.string()).default([]),
  topics: z.array(z.string()).default([]),
  recommendations: z.array(recommendationRecordSchema).default([]),
  comments: z.array(commentRecordSchema).default([]),
  extraction_confidence: z.number().min(0).max(1).default(0.5),
  linkage_confidence: z.enum(["high", "medium", "low"]).default("high"),
  repair_notes: z.array(repairNoteSchema).default([]),
  warnings: z.array(z.string()).default([])
});
export type QuestionRecord = z.infer<typeof questionRecordSchema>;

export const protocolRecordSchema = z.object({
  protocol_id: z.string(),
  title: z.string().optional(),
  source_file: z.string(),
  source_path: z.string().optional(),
  candidate: z.string().optional(),
  date: z.string().optional(),
  year: z.number().nullable().optional(),
  candidate_field: z.string().optional(),
  defense_topic: z.string().optional(),
  original_language: z.string().default("unknown"),
  short_summary: z.string().optional(),
  detected_professors: z.array(z.string()).default([]),
  detected_fields: z.array(z.string()).default([]),
  detected_experiments: z.array(z.string()).default([]),
  detected_tags: z.array(z.string()).default([]),
  professor_mentions: z.array(professorMentionSchema).default([]),
  questions: z.array(questionRecordSchema).default([]),
  study_recommendations: z.array(recommendationRecordSchema).default([]),
  professor_comments: z.array(commentRecordSchema).default([]),
  metadata_confidence: z.number().min(0).max(1).default(0.5),
  extraction_model: z.string().optional(),
  extraction_version: z.string().default("web-v1"),
  notes: z.string().optional()
});
export type ProtocolRecord = z.infer<typeof protocolRecordSchema>;

export const professorRegistryEntrySchema = z.object({
  canonical_name: z.string(),
  aliases: z.array(z.string()).default([]),
  extracted_variants: z.array(z.string()).default([]),
  institute: z.string().optional(),
  institute_confidence: z.number().min(0).max(1).optional(),
  institute_sources: z.array(z.string()).default([]),
  fields: z.array(z.string()).default([]),
  subfields: z.array(z.string()).default([]),
  label: labelSchema.default("unknown"),
  confidence: z.number().min(0).max(1).default(0.5),
  lookup_note: z.string().optional(),
  lookup_sources: z.array(z.object({
    url: z.string(),
    source_title: z.string().optional(),
    date_checked: z.string().optional(),
    lookup_note: z.string().optional(),
    confidence: z.number().min(0).max(1).optional()
  })).default([]),
  repair_notes: z.array(repairNoteSchema).default([]),
  warnings: z.array(z.string()).default([])
});
export type ProfessorRegistryEntry = z.infer<typeof professorRegistryEntrySchema>;

export const dataQualityIssueSchema = z.object({
  id: z.string(),
  category: z.string(),
  severity: z.enum(["info", "warning", "error"]).default("warning"),
  protocol_id: z.string().optional(),
  question_id: z.string().optional(),
  professor: z.string().optional(),
  message: z.string(),
  evidence: z.array(z.string()).default([])
});
export type DataQualityIssue = z.infer<typeof dataQualityIssueSchema>;

export const protocolPatchSchema = z.object({
  patch_id: z.string(),
  created_at: z.string(),
  app_version: z.string(),
  protocols: z.array(protocolRecordSchema).default([]),
  notes: z.string().optional()
});
export type ProtocolPatch = z.infer<typeof protocolPatchSchema>;

export const dataBundleSchema = z.object({
  generated_at: z.string(),
  source_root: z.string(),
  protocols: z.array(protocolRecordSchema),
  professors: z.array(professorRegistryEntrySchema),
  recommendations: z.array(recommendationRecordSchema),
  comments: z.array(commentRecordSchema),
  quality_issues: z.array(dataQualityIssueSchema),
  stats: z.record(z.number())
});
export type DataBundle = z.infer<typeof dataBundleSchema>;
