import type { ProfessorLabel } from "../types/schemas";

export function inferLabel(fields: string[], experiments: string[], existing?: string): ProfessorLabel {
  const current = (existing ?? "").toLocaleLowerCase();
  if (current === "theory" || current === "experiment" || current === "mixed") return current;
  const joined = [...fields, ...experiments].join(" ").toLocaleLowerCase();
  const theoryTerms = ["theory", "qft", "eft", "cosmology", "gravity", "string", "bsm", "higgs mechanism", "flavor theory"];
  const experimentTerms = ["atlas", "cms", "lhcb", "belle", "detector", "reconstruction", "trigger", "calorimetry", "compass"];
  const hasTheory = theoryTerms.some((term) => joined.includes(term));
  const hasExperiment = experimentTerms.some((term) => joined.includes(term));
  if (hasTheory && hasExperiment) return "mixed";
  if (hasTheory) return "theory";
  if (hasExperiment) return "experiment";
  return "unknown";
}

export function recommendationCategory(text: string, fields: string[] = []): "physics concepts" | "analysis/statistics methods" | "detector/experiment/software topics" | "defense strategy" | "professor-specific preparation" | "exam atmosphere" | "general preparation advice" {
  const lower = text.toLocaleLowerCase();
  const fieldText = fields.join(" ").toLocaleLowerCase();
  if (/(professor|examiner|committee|buchalla|kuhr|burkert|schaile|fässler|faessler|boehringer|dünnweber|duennweber)/.test(lower)) return "professor-specific preparation";
  if (/(statistics|coverage|fit|likelihood|bdt|machine learning|pyhf|uncertainty|systematic)/.test(lower)) return "analysis/statistics methods";
  if (/(detector|trigger|software|reconstruction|atlas|cms|lhcb|belle|root|calorimeter)/.test(`${lower} ${fieldText}`)) return "detector/experiment/software topics";
  if (/(talk|blackboard|whiteboard|markers|room|drink|laptop|practice|rehearse|presentation|slides|discussion)/.test(lower)) return "defense strategy";
  if (/(atmosphere|pleasant|relaxed|nervous|friendly|grade|break)/.test(lower)) return "exam atmosphere";
  if (/(qcd|ckm|cmb|higgs|standard model|cosmology|dark matter|gravity|neutrino|cp violation|particle physics|astrophysics)/.test(`${lower} ${fieldText}`)) return "physics concepts";
  return "general preparation advice";
}

export function readableCategory(category: string): string {
  return category
    .replace(/\/|-/g, " ")
    .replace(/\b\w/g, (char) => char.toLocaleUpperCase());
}
