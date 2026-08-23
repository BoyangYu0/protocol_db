import { ChangeEvent, FormEvent, useMemo, useState } from "react";
import { downloadJson, importPatch, savePatch } from "../data/loadBundle";
import { protocolPatchSchema, protocolRecordSchema, type ProfessorRegistryEntry, type ProtocolPatch, type ProtocolRecord, type RecommendationRecord } from "../types/schemas";
import { slugify, splitSentences, uniqueClean } from "../lib/text";
import { recommendationCategory } from "../lib/categories";

function timestamp(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

function commaList(value: FormDataEntryValue | null): string[] {
  return String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
}

function professorResolver(professors: ProfessorRegistryEntry[]) {
  const aliases = new Map<string, ProfessorRegistryEntry>();
  for (const professor of professors) {
    for (const alias of [professor.canonical_name, ...professor.aliases, ...professor.extracted_variants]) {
      aliases.set(alias.toLocaleLowerCase(), professor);
    }
  }
  return (raw: string): ProfessorRegistryEntry | null => aliases.get(raw.trim().toLocaleLowerCase()) ?? null;
}

function likelyProfessorHeading(line: string, knownNames: Set<string>): string | null {
  const clean = line.trim().replace(/^\s*(?:[IVX]+\.|\d+\.|\d+\))\s*/i, "").replace(/^Prof\.?\s+/i, "").replace(/:$/, "").trim();
  if (!clean || clean.length > 70) return null;
  if (/^(round|question|answer|general|preparation|recommendations?|comments?|summary|chair)$/i.test(clean)) return null;
  if (knownNames.has(clean.toLocaleLowerCase())) return clean;
  if (!line.trim().endsWith(":")) return null;
  const words = clean.split(/\s+/);
  if (words.length > 4) return null;
  if (words.some((word) => /^[A-ZÄÖÜ][\p{L}ÄÖÜäöüß.'-]+$/u.test(word))) return clean;
  return null;
}

function questionParts(line: string): string[] {
  const normalized = line.replace(/^\s*(?:[-*]|\d+\.|\d+\)|question\s*\d*:?)\s*/i, "").trim();
  if (!normalized.includes("?")) return [];
  return normalized
    .split(/(?<=\?)\s+/)
    .map((part) => part.trim())
    .filter((part) => part.endsWith("?") && part.length > 8);
}

function inferTerms(text: string, extra: string[]): string[] {
  const lower = text.toLocaleLowerCase();
  const terms = [
    ["qcd", "QCD"],
    ["ckm", "CKM"],
    ["higgs", "Higgs"],
    ["standard model", "Standard Model"],
    ["dark matter", "dark matter"],
    ["cosmology", "cosmology"],
    ["gravity", "gravity"],
    ["detector", "detector"],
    ["trigger", "trigger"],
    ["calorimeter", "calorimetry"],
    ["statistics", "statistics"],
    ["likelihood", "likelihood"],
    ["machine learning", "machine learning"],
    ["atlas", "ATLAS"],
    ["cms", "CMS"],
    ["lhcb", "LHCb"],
    ["belle", "Belle II"],
    ["neutrino", "neutrinos"],
    ["cp violation", "CP violation"],
    ["qft", "QFT"],
    ["effective field", "EFT"]
  ].flatMap(([needle, tag]) => lower.includes(needle) ? [tag] : []);
  return uniqueClean([...extra, ...terms]);
}

function extractRecommendations(protocolId: string, rawText: string, topics: string[]): RecommendationRecord[] {
  const advice = /\b(prepare|study|read|review|practice|make sure|recommend|bring|check|look up|know|talk to|start preparing)\b/i;
  return splitSentences(rawText)
    .filter((sentence) => advice.test(sentence) && sentence.split(/\s+/).length >= 6)
    .slice(0, 80)
    .map((sentence, index) => ({
      id: `${protocolId}:auto-rec:${index + 1}`,
      protocol_id: protocolId,
      category: recommendationCategory(sentence, topics),
      text: sentence,
      source_context: sentence,
      confidence: 0.55,
      topics,
      tags: inferTerms(sentence, [])
    }));
}

export function draftProtocolFromText(form: FormData, professors: ProfessorRegistryEntry[]): ProtocolRecord {
  const rawText = String(form.get("raw_text") ?? "").trim();
  const title = String(form.get("title") || form.get("source_file") || `Imported protocol ${timestamp()}`).trim();
  const protocolId = String(form.get("protocol_id") || `protocol_${slugify(title)}_${timestamp()}`).trim();
  const sourceFile = String(form.get("source_file") || `${protocolId}.txt`).trim();
  const sourcePath = String(form.get("source_path") || "").trim() || undefined;
  const manualTopics = commaList(form.get("topics"));
  const manualTags = commaList(form.get("tags"));
  const manualFields = commaList(form.get("fields"));
  const resolveProfessor = professorResolver(professors);
  const knownNames = new Set(professors.flatMap((professor) => [professor.canonical_name, ...professor.aliases, ...professor.extracted_variants]).map((name) => name.toLocaleLowerCase()));
  let currentProfessor = String(form.get("default_professor") || "unknown").trim() || "unknown";
  let currentQuestionIndex = -1;
  const questions: ProtocolRecord["questions"] = [];
  const lines = rawText.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    const heading = likelyProfessorHeading(line, knownNames);
    if (heading) {
      currentProfessor = heading;
      currentQuestionIndex = -1;
      continue;
    }
    for (const text of questionParts(line)) {
      const professor = resolveProfessor(currentProfessor);
      const canonical = professor?.canonical_name ?? currentProfessor;
      const topics = inferTerms(text, [...manualTopics, ...manualFields, ...(professor?.fields ?? [])]);
      const qid = `Q${String(questions.length + 1).padStart(3, "0")}`;
      const lower = text.toLocaleLowerCase();
      const shouldAttach = currentQuestionIndex >= 0 && /^(and|also|then|follow|what about|why|how about|can you|could you)\b/.test(lower);
      if (shouldAttach) {
        const parent = questions[currentQuestionIndex];
        parent.followups.push({
          id: `${protocolId}:${parent.id}:followup:${parent.followups.length + 1}`,
          text,
          relation: "auto-detected",
          original_order: index,
          linkage_confidence: "medium",
          repair_notes: [{
            field: "followups",
            old_value: undefined,
            new_value: text,
            reason: "Auto-attached from nearby question cue in imported raw text.",
            confidence: 0.65,
            evidence: [line]
          }]
        });
        parent.linkage_confidence = parent.linkage_confidence === "low" ? "low" : "medium";
        parent.warnings = uniqueClean([...parent.warnings, "Auto-attached follow-up; review before committing."]);
        continue;
      }
      questions.push({
        id: qid,
        protocol_id: protocolId,
        source_file: sourceFile,
        source_path: sourcePath,
        source_location: `line ${index + 1}`,
        professor_extracted: currentProfessor,
        professor_canonical: canonical,
        professor_aliases: professor?.aliases ?? [],
        professor_label: professor?.label ?? "unknown",
        professor_fields: uniqueClean([...manualFields, ...(professor?.fields ?? [])]),
        professor_subfields: professor?.subfields ?? [],
        question: text,
        followups: [],
        original_sentences: [{ text: line, kind: "original", source_file: sourceFile, source_path: sourcePath, location: `line ${index + 1}`, original_order: index }],
        tags: inferTerms(text, manualTags),
        topics,
        recommendations: [],
        comments: [],
        extraction_confidence: 0.65,
        linkage_confidence: "high",
        repair_notes: [{
          field: "question",
          old_value: undefined,
          new_value: text,
          reason: "Auto-detected from imported raw text question mark.",
          confidence: 0.65,
          evidence: [line]
        }],
        warnings: ["Auto-drafted protocol; maintainer review required before source import."]
      });
      currentQuestionIndex = questions.length - 1;
    }
  }

  if (questions.length === 0 && rawText) {
    questions.push({
      id: "Q001",
      protocol_id: protocolId,
      source_file: sourceFile,
      source_path: sourcePath,
      source_location: "raw text",
      professor_extracted: currentProfessor,
      professor_canonical: resolveProfessor(currentProfessor)?.canonical_name ?? currentProfessor,
      professor_aliases: resolveProfessor(currentProfessor)?.aliases ?? [],
      professor_label: resolveProfessor(currentProfessor)?.label ?? "unknown",
      professor_fields: manualFields,
      professor_subfields: [],
      question: rawText.slice(0, 240),
      followups: [],
      original_sentences: [{ text: rawText, kind: "original", source_file: sourceFile, source_path: sourcePath, location: "raw text", original_order: 0 }],
      tags: manualTags,
      topics: uniqueClean([...manualTopics, ...manualFields]),
      recommendations: [],
      comments: [],
      extraction_confidence: 0.35,
      linkage_confidence: "low",
      repair_notes: [],
      warnings: ["No question marks detected; raw text was stored as a low-confidence question draft."]
    });
  }

  const protocolTopics = uniqueClean([...manualTopics, ...manualFields, ...questions.flatMap((question) => question.topics)]);
  const recommendations = extractRecommendations(protocolId, rawText, protocolTopics);
  for (const rec of recommendations) {
    const linked = questions.find((question) => rec.text.toLocaleLowerCase().includes(question.professor_extracted.toLocaleLowerCase()) || question.topics.some((topic) => rec.text.toLocaleLowerCase().includes(topic.toLocaleLowerCase())));
    if (linked) {
      rec.question_id = linked.id;
      rec.professor_canonical = linked.professor_canonical;
      linked.recommendations.push(rec);
    }
  }

  return protocolRecordSchema.parse({
    protocol_id: protocolId,
    title,
    source_file: sourceFile,
    source_path: sourcePath,
    original_language: String(form.get("language") || "unknown"),
    short_summary: `Auto-drafted from ${sourceFile}; review JSON before committing to source data.`,
    detected_professors: uniqueClean(questions.map((question) => question.professor_canonical)),
    detected_fields: protocolTopics,
    detected_experiments: [],
    detected_tags: uniqueClean([...manualTags, ...questions.flatMap((question) => question.tags)]),
    professor_mentions: [],
    questions,
    study_recommendations: recommendations,
    professor_comments: [],
    metadata_confidence: 0.6,
    extraction_version: "manual-web-auto-draft-v1",
    notes: "Created by browser-side Add Protocol automation. Maintainer must review, import patch into source JSON, and rebuild."
  });
}

function patchFromProtocol(protocol: ProtocolRecord): ProtocolPatch {
  return protocolPatchSchema.parse({
    patch_id: `protocol_patch_${timestamp()}`,
    created_at: new Date().toISOString(),
    app_version: "0.1.0",
    protocols: [protocol],
    notes: "Created in the static browser app. Review JSON, copy accepted normalized protocol into data/normalized, commit, rebuild, and redistribute."
  });
}

export function AddProtocolPage({ professors, onBundleChanged }: { professors: ProfessorRegistryEntry[]; onBundleChanged: () => void }) {
  const [message, setMessage] = useState("");
  const [draftJson, setDraftJson] = useState("");
  const [lastPatch, setLastPatch] = useState<ProtocolPatch | null>(null);
  const draft = useMemo(() => {
    if (!draftJson.trim()) return null;
    try {
      return protocolRecordSchema.parse(JSON.parse(draftJson));
    } catch {
      return null;
    }
  }, [draftJson]);

  const onDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const protocol = draftProtocolFromText(new FormData(event.currentTarget), professors);
      setDraftJson(JSON.stringify(protocol, null, 2));
      setMessage(`Drafted ${protocol.questions.length} question(s) and ${protocol.study_recommendations.length} recommendation(s). Review the JSON before adding it.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const addDraft = () => {
    try {
      const protocol = protocolRecordSchema.parse(JSON.parse(draftJson));
      const patch = patchFromProtocol(protocol);
      savePatch(patch);
      setLastPatch(patch);
      setMessage("Draft added to this browser session and local storage. Export the patch for maintainer import.");
      onBundleChanged();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const loadTextFile = async (event: ChangeEvent<HTMLInputElement>, setField: (value: string) => void) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setField(await file.text());
  };

  return (
    <main className="page">
      <p className="notice">Static maintenance workflow: import or paste a protocol, auto-draft structured JSON, review/edit it, add it locally, export a patch, then a maintainer commits accepted JSON into source data and rebuilds the next distribution.</p>
      <form className="form-grid" onSubmit={onDraft}>
        <label>Protocol id<input name="protocol_id" placeholder="auto if blank" /></label>
        <label>Title<input name="title" placeholder="auto from source if blank" /></label>
        <label>Source file<input name="source_file" placeholder="original filename" /></label>
        <label>Source path/link<input name="source_path" placeholder="optional source path or link" /></label>
        <label>Default professor<input name="default_professor" list="professor-options" placeholder="unknown" /></label>
        <label>Language<input name="language" placeholder="en, de, unknown" /></label>
        <label>Fields<input name="fields" placeholder="comma separated defaults" /></label>
        <label>Tags<input name="tags" placeholder="comma separated defaults" /></label>
        <label>Topics<input name="topics" placeholder="comma separated defaults" /></label>
        <label className="file-button">Load text file<input type="file" accept=".txt,.md,.json,text/plain" onChange={(event) => loadTextFile(event, (value) => {
          const textarea = document.querySelector<HTMLTextAreaElement>("textarea[name='raw_text']");
          if (textarea) textarea.value = value;
        })} /></label>
        <label className="wide">Raw protocol text<textarea name="raw_text" required rows={14} placeholder="Paste the full protocol text. Professor headings like 'Dorothee Schaile:' and lines ending in '?' are parsed automatically." /></label>
        <datalist id="professor-options">{professors.map((professor) => <option key={professor.canonical_name} value={professor.canonical_name} />)}</datalist>
        <button type="submit">Auto-draft structured protocol</button>
      </form>

      <section className="section">
        <h2>Review Draft JSON</h2>
        <textarea className="json-editor" value={draftJson} onChange={(event) => setDraftJson(event.target.value)} rows={18} placeholder="Auto-drafted protocol JSON appears here. Edit before adding/exporting." />
        <div className="toolbar">
          <button disabled={!draft} onClick={addDraft}>Add reviewed draft locally</button>
          <button disabled={!draft} onClick={() => draft && downloadJson(`${draft.protocol_id}.normalized.json`, draft)}>Export normalized protocol JSON</button>
          <button disabled={!lastPatch} onClick={() => lastPatch && downloadJson(`${lastPatch.patch_id}.json`, lastPatch)}>Export latest patch</button>
          <label className="file-button">Import patch<input type="file" accept="application/json,.json" onChange={async (event) => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            try {
              const patch = await importPatch(file);
              setMessage(`Imported ${patch.protocols.length} protocol(s) from ${file.name}.`);
              onBundleChanged();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : String(error));
            }
          }} /></label>
        </div>
        {draft ? <p className="muted">Current draft validates: {draft.questions.length} questions, {draft.study_recommendations.length} recommendations.</p> : draftJson ? <p className="warning-text">Draft JSON does not currently validate.</p> : null}
      </section>

      <section className="section">
        <h2>Generation Maintenance</h2>
        <ol className="instruction-list">
          <li>Use this page to create or import `protocol_patch_YYYYMMDD_HHMM.json` files.</li>
          <li>For accepted patches, copy each reviewed protocol object to `data/normalized/{'{protocol_id}'}.json` in the source repository.</li>
          <li>Put original source files in `data/raw/` when redistribution is allowed; otherwise keep only source references.</li>
          <li>Update `protocol_search/data/registry/manual_name_corrections.json` for professor aliases, institute evidence, fields, and labels that need correction.</li>
          <li>Run `npm run inspect-data`, `npm run build`, `npm run build:single-file`, and `npm run test` in `phd_protocol_search_web/`.</li>
          <li>Recreate the zip from `dist/`, then inspect the Data Quality page before publishing the next generation.</li>
        </ol>
      </section>
      {message ? <p className="notice">{message}</p> : null}
    </main>
  );
}
