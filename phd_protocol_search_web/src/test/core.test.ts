import { describe, expect, it } from "vitest";
import { buildRegistry, ProfessorResolver } from "../lib/registry";
import { normalizeRawProtocol } from "../lib/normalize";
import { repairFollowups } from "../lib/followups";
import { extractNarrativeRecommendations } from "../lib/recommendations";
import { createMiniSearch, documentsForBundle, searchBundle } from "../lib/search";
import { dataBundleSchema, protocolPatchSchema, type DataBundle, type QuestionRecord } from "../types/schemas";
import { draftProtocolFromText } from "../pages/AddProtocolPage";
import { regularizeBundle, splitCompoundQuestion } from "../lib/refine";
import { canonicalTaxonomyValues } from "../lib/taxonomy";
import { sourceProtocolHref } from "../lib/source";
import { availableSearchOptions } from "../pages/SearchPage";

const registry = buildRegistry(
  { professors: ["Dorothee", "unknown"], fields: ["particle physics"], experiments: ["ATLAS"], tags: [] },
  {
    professors: { Dorothee: "Dorothee Schaile" },
    professor_metadata: {
      "Dorothee Schaile": {
        aliases: ["Dorothee", "Schaile"],
        fields: ["particle physics", "ATLAS"],
        label: "experiment",
        confidence: 0.9
      }
    }
  },
  []
);
const resolver = new ProfessorResolver(registry.professors, registry.aliasMap);

describe("schemas and normalization", () => {
  it("normalizes an imperfect protocol into traceable questions", () => {
    const result = normalizeRawProtocol({
      protocol_id: "p1",
      source_file: "source.txt",
      detected_fields: ["particle physics"],
      questions: [{
        question_id: "Q1",
        question_text: "How do you identify a signal muon?",
        original_question_text: "How do you identify a signal muon?",
        professor: "Dorothee",
        fields: ["detector physics"],
        followups: ["What about QCD backgrounds?"],
        tags: ["muons"]
      }],
      study_recommendations: [{ recommendation_text: "Review detector signatures and QCD backgrounds before the exam.", related_question_id: "Q1", confidence: 0.9 }]
    }, resolver, "data/normalized/p1.json");
    expect(result.protocol).not.toBeNull();
    expect(result.protocol?.questions[0].professor_canonical).toBe("Dorothee Schaile");
    expect(result.protocol?.questions[0].original_sentences[0].source_path).toBe("data/normalized/p1.json");
    expect(result.protocol?.questions[0].recommendations[0].text).toContain("Review detector signatures");
  });

  it("validates protocol patch files", () => {
    const protocol = normalizeRawProtocol({
      protocol_id: "patch_protocol",
      source_file: "manual",
      questions: [{ question_text: "What is CKM?", professor: "Dorothee" }]
    }, resolver).protocol!;
    const patch = protocolPatchSchema.parse({
      patch_id: "protocol_patch_20260709_1200",
      created_at: new Date().toISOString(),
      app_version: "0.1.0",
      protocols: [protocol]
    });
    expect(patch.protocols).toHaveLength(1);
  });
});

describe("registry correction", () => {
  it("detects low-confidence unknown professor labels", () => {
    expect(registry.reviewQueue.some((issue) => issue.category === "unknown_professors")).toBe(true);
    expect(resolver.resolve("Dorothee")).toBe("Dorothee Schaile");
  });

  it("adds institute information from local evidence", () => {
    const withInstitute = buildRegistry(
      { professors: ["Andreas Burkert"] },
      {
        professor_metadata: {
          "Andreas Burkert": {
            fields: ["astrophysics"],
            lookup_sources: [{ url: "https://www.physik.lmu.de/en/about-us/people/contact-page/andreas-burkert.html", label: "LMU Faculty of Physics" }]
          }
        }
      }
    );
    expect(withInstitute.professors[0].institute).toBe("LMU Munich");
  });
});

describe("follow-up repair", () => {
  it("marks unknown-professor follow-up links as low confidence", () => {
    const question: QuestionRecord = {
      id: "Q1",
      protocol_id: "p1",
      source_file: "source.txt",
      professor_extracted: "unknown",
      professor_canonical: "unknown",
      professor_aliases: [],
      professor_label: "unknown",
      professor_fields: [],
      professor_subfields: [],
      question: "What is this?",
      followups: [{ id: "f1", text: "He also asked about details.", relation: "extension", linkage_confidence: "high", repair_notes: [] }],
      original_sentences: [],
      tags: [],
      topics: [],
      recommendations: [],
      comments: [],
      extraction_confidence: 0.5,
      linkage_confidence: "high",
      repair_notes: [],
      warnings: []
    };
    expect(repairFollowups(question).followups[0].linkage_confidence).toBe("low");
  });
});

describe("recommendations", () => {
  it("extracts advice-like narrative sentences", () => {
    const protocol = normalizeRawProtocol({ protocol_id: "p1", source_file: "s.txt", questions: [{ question_text: "Question?", professor: "Dorothee" }] }, resolver).protocol!;
    const recs = extractNarrativeRecommendations("Make sure you know some GR if you want him in your committee.", protocol, []);
    expect(recs[0].category).toMatch(/preparation|professor/);
  });
});

describe("search", () => {
  it("returns traceable ranked results", () => {
    const protocol = normalizeRawProtocol({
      protocol_id: "search_protocol",
      source_file: "search.txt",
      questions: [
        { question_id: "Q1", question_text: "Explain CKM unitarity triangle.", professor: "Dorothee", tags: ["ckm"] },
        { question_id: "Q2", question_text: "Explain gravitational lensing.", professor: "unknown", tags: ["gravity"] }
      ]
    }, resolver, "data/normalized/search.json").protocol!;
    const bundle: DataBundle = dataBundleSchema.parse({
      generated_at: new Date().toISOString(),
      source_root: "..",
      protocols: [protocol],
      professors: registry.professors,
      recommendations: protocol.study_recommendations,
      comments: [],
      quality_issues: [],
      stats: { protocols: 1, questions: 2, professors: registry.professors.length, recommendations: 0, comments: 0, quality_issues: 0 }
    });
    expect(documentsForBundle(bundle)[0].source_path).toBe("data/normalized/search.json");
    const results = searchBundle(bundle, "CKM", { professorCanonical: "Dorothee Schaile" });
    expect(results[0].question.source_file).toBe("search.txt");
    const documents = documentsForBundle(bundle);
    const options = availableSearchOptions(bundle, "", { tag: "ckm" }, createMiniSearch(documents));
    expect(options.professors).toEqual(["Dorothee Schaile"]);
    expect(options.tags).toEqual(["ckm", "gravity"]);
  });

  it("builds portable links to bundled raw source protocols", () => {
    expect(sourceProtocolHref("Protocol with spaces.pdf")).toBe("./original_protocols/raw/Protocol%20with%20spaces.pdf");
    expect(sourceProtocolHref("folder/source.txt")).toBe("./original_protocols/raw/folder/source.txt");
    expect(sourceProtocolHref("source.txt", "What is CKM?")).toBe("./original_protocols/raw/source.txt#:~:text=What%20is%20CKM%3F");
  });
});

describe("sentence and taxonomy regularization", () => {
  it("splits clear compound questions into a main question and follow-ups", () => {
    expect(splitCompoundQuestion("What is cosmic radiation? What are its components?")).toEqual([
      "What is cosmic radiation?",
      "What are its components?"
    ]);
    expect(splitCompoundQuestion("What are EFTs; how are Wilson coefficients used?")).toEqual([
      "What are EFTs?",
      "How are Wilson coefficients used?"
    ]);
  });

  it("merges exact nearby follow-up duplicates and applies controlled menus", () => {
    const protocol = normalizeRawProtocol({
      protocol_id: "regularized_protocol",
      source_file: "regularized.txt",
      questions: [
        {
          question_id: "Q1",
          question_text: "How is the Higgs signal reconstructed? What are the main backgrounds?",
          original_question_text: "Wie wird das Higgs-Signal rekonstruiert? Was sind die Untergründe?",
          professor: "Dorothee",
          fields: ["particle physics", "ATLAS"],
          tags: ["higgs", "reconstruction", "backgrounds"],
          followups: ["How is the detector calibrated?"]
        },
        {
          question_id: "Q2",
          question_text: "How is the detector calibrated?",
          original_question_text: "Wie wird der Detektor kalibriert?",
          professor: "Dorothee",
          fields: ["detector physics"],
          tags: ["calibration"]
        }
      ]
    }, resolver).protocol!;
    const base: DataBundle = dataBundleSchema.parse({
      generated_at: new Date().toISOString(),
      source_root: "..",
      protocols: [protocol],
      professors: registry.professors,
      recommendations: [],
      comments: [],
      quality_issues: [],
      stats: { protocols: 1, questions: 2, professors: registry.professors.length, recommendations: 0, comments: 0, quality_issues: 0 }
    });
    const repaired = regularizeBundle(base);
    const question = repaired.protocols[0].questions[0];
    expect(repaired.protocols[0].questions).toHaveLength(1);
    expect(question.question).toBe("How is the Higgs signal reconstructed?");
    expect(question.followups.map((item) => item.text)).toContain("What are the main backgrounds?");
    expect(question.followups.find((item) => item.text === "How is the detector calibrated?")?.original_text).toBe("Wie wird der Detektor kalibriert?");
    expect(question.original_sentences.map((sentence) => sentence.kind)).toEqual(["original", "translated_regularised"]);
    expect(canonicalTaxonomyValues("fields")).toContain(question.professor_fields[0]);
    expect(canonicalTaxonomyValues("topics")).toEqual(expect.arrayContaining(question.topics));
  });
});

describe("add protocol automation", () => {
  it("drafts questions and advice from raw protocol text", () => {
    const form = new FormData();
    form.set("title", "Auto Draft");
    form.set("source_file", "auto.txt");
    form.set("raw_text", "Dorothee Schaile:\nWhat is CKM unitarity?\nAlso what about CP violation?\nMake sure you review CKM and CP violation before the exam.");
    const protocol = draftProtocolFromText(form, registry.professors);
    expect(protocol.questions).toHaveLength(1);
    expect(protocol.questions[0].followups).toHaveLength(1);
    expect(protocol.questions[0].professor_canonical).toBe("Dorothee Schaile");
    expect(protocol.study_recommendations.length).toBeGreaterThan(0);
  });
});
