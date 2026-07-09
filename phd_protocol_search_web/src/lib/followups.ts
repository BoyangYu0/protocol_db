import type { FollowUpQuestion, QuestionRecord, RepairNote } from "../types/schemas";

const hintPattern = /\b(then|after that|also|follow|in this context|wanted to know|asked further|clarif)/i;

export function repairFollowups(question: QuestionRecord): QuestionRecord {
  const repaired = structuredClone(question);
  let worst: "high" | "medium" | "low" = "high";
  repaired.followups = repaired.followups.map((followup) => {
    const notes: RepairNote[] = [...followup.repair_notes];
    let confidence = followup.linkage_confidence;
    if (repaired.professor_canonical === "unknown" || repaired.professor_extracted === "unknown") {
      confidence = "low";
      notes.push({
        field: "linkage_confidence",
        old_value: followup.linkage_confidence,
        new_value: "low",
        reason: "Follow-up belongs to a question with unknown professor.",
        confidence: 0.35,
        evidence: [followup.text]
      });
    } else if (hintPattern.test(followup.text) && repaired.followups.length > 2) {
      confidence = confidence === "low" ? "low" : "medium";
      notes.push({
        field: "linkage_confidence",
        old_value: followup.linkage_confidence,
        new_value: confidence,
        reason: "Narrative follow-up cue detected; original linkage retained for review.",
        confidence: 0.65,
        evidence: [followup.text]
      });
    }
    if (confidence === "low") worst = "low";
    if (confidence === "medium" && worst !== "low") worst = "medium";
    const repairedFollowup: FollowUpQuestion = { ...followup, linkage_confidence: confidence, repair_notes: notes };
    return repairedFollowup;
  });
  repaired.linkage_confidence = worst;
  if (worst !== "high") repaired.warnings = [...repaired.warnings, `Follow-up linkage confidence is ${worst}.`];
  return repaired;
}
