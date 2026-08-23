import type { QuestionRecord, RepairNote } from "../types/schemas";

export type TaxonomyEntry = {
  canonical: string;
  aliases: string[];
};

type TaxonomyRegistry = {
  fields: TaxonomyEntry[];
  subfields: TaxonomyEntry[];
  topics: TaxonomyEntry[];
  tags: TaxonomyEntry[];
};

export const TAXONOMY_REGISTRY: TaxonomyRegistry = {
  fields: [
    { canonical: "Particle Physics", aliases: ["particle physics", "high energy physics", "hep", "standard model", "collider", "atlas", "cms", "belle", "lhcb", "compass", "qcd", "higgs", "quark", "lepton", "neutrino", "supersymmetry", "eft"] },
    { canonical: "Astrophysics and Cosmology", aliases: ["astrophysics", "astronomy", "cosmology", "universe", "galaxy", "cmb", "cosmic microwave background", "dark matter", "dark energy", "star", "supernova", "structure formation"] },
    { canonical: "Gravitation and Relativity", aliases: ["gravitation", "gravity", "general relativity", "relativity", "black hole", "gravitational wave", "singularity"] },
    { canonical: "Nuclear Physics", aliases: ["nuclear physics", "nucleus", "nuclei", "radioactivity", "radioactive", "isotope", "fission", "nuclear reaction", "double beta decay", "neutron physics"] },
    { canonical: "Plasma Physics", aliases: ["plasma physics", "plasma", "tokamak", "fusion", "magnetohydrodynamics", "mhd"] },
    { canonical: "Medical Physics", aliases: ["medical physics", "particle therapy", "radiation therapy", "radiotherapy", "dosimetry", "dose", "tumor", "medical imaging", "mri guided"] },
    { canonical: "Condensed Matter Physics", aliases: ["condensed matter", "solid state", "superconductivity", "superconductor", "magnetism", "semiconductor", "many body"] },
    { canonical: "Quantum Physics", aliases: ["quantum mechanics", "quantum physics", "quantum optics", "entanglement", "cold atoms", "laser physics", "wave function"] },
    { canonical: "Biophysics", aliases: ["biophysics", "molecular biophysics", "biological physics", "protein", "biomolecule"] },
    { canonical: "Mathematical and Computational Physics", aliases: ["mathematical physics", "information theory", "computational physics", "numerical methods", "simulation", "machine learning", "statistical physics"] }
  ],
  subfields: [
    { canonical: "Experimental Particle Physics", aliases: ["experimental particle physics", "experimental physics", "atlas", "cms", "belle", "lhcb", "compass", "detector", "trigger", "reconstruction"] },
    { canonical: "Theoretical Particle Physics", aliases: ["theoretical particle physics", "particle theory", "phenomenology", "qft", "quantum field theory", "eft", "string theory", "supersymmetry"] },
    { canonical: "Collider Physics", aliases: ["collider physics", "collider", "lhc", "lep", "tevatron", "b factory", "b factories", "cross section", "luminosity"] },
    { canonical: "Detector and Instrumentation Physics", aliases: ["detector physics", "detector development", "detector", "tracking", "calorimetry", "electronics", "particle identification", "muon detector", "resolution"] },
    { canonical: "Flavor Physics", aliases: ["flavor physics", "flavour physics", "b physics", "ckm", "cp violation", "fcnc", "b meson", "charm", "tau", "lepton flavor"] },
    { canonical: "Electroweak and Higgs Physics", aliases: ["electroweak", "weak interaction", "higgs", "symmetry breaking", "w boson", "z boson"] },
    { canonical: "QCD and Hadron Physics", aliases: ["qcd", "strong interaction", "hadron", "jet physics", "quark gluon", "parton", "proton spin", "deep inelastic"] },
    { canonical: "Beyond the Standard Model", aliases: ["beyond the standard model", "bsm", "new physics", "supersymmetry", "leptoquark", "extra dimensions", "proton decay", "axion", "wimp"] },
    { canonical: "Neutrino and Astroparticle Physics", aliases: ["neutrino", "astroparticle", "cosmic ray", "cosmic radiation", "direct detection", "dark matter detector", "double beta decay"] },
    { canonical: "Hadron Spectroscopy", aliases: ["hadron spectroscopy", "spectroscopy", "charmonium", "quarkonium", "pentaquark", "exotic hadron", "resonance"] },
    { canonical: "Accelerator Physics", aliases: ["accelerator physics", "accelerator", "beam physics", "wakefield", "synchrotron"] },
    { canonical: "Cosmology", aliases: ["cosmology", "cmb", "inflation", "lambda cdm", "dark energy", "recombination", "baryogenesis"] },
    { canonical: "Galactic and Extragalactic Astrophysics", aliases: ["galaxy", "galaxies", "galaxy cluster", "rotation curve", "structure formation", "missing satellite"] },
    { canonical: "Stellar and High-Energy Astrophysics", aliases: ["star formation", "stellar", "supernova", "white dwarf", "x ray astronomy", "high energy astrophysics"] },
    { canonical: "Observational Astrophysics", aliases: ["observational astrophysics", "observational astronomy", "observational cosmology", "telescope", "redshift", "x ray astronomy"] },
    { canonical: "General Relativity and Gravity", aliases: ["general relativity", "gravity", "gravitational wave", "black hole", "singularity", "spacetime"] },
    { canonical: "Nuclear Structure and Reactions", aliases: ["nuclear physics", "nuclear reaction", "nucleus", "nuclei", "isotope", "radioactivity", "fission", "neutron"] },
    { canonical: "Fusion and Tokamak Physics", aliases: ["fusion", "tokamak", "plasma confinement", "plasma physics"] },
    { canonical: "Radiation and Medical Physics", aliases: ["radiation physics", "radiotherapy", "radiation therapy", "particle therapy", "dose", "dosimetry", "bragg peak"] },
    { canonical: "Condensed Matter and Materials", aliases: ["condensed matter", "solid state", "superconductivity", "magnetism", "semiconductor"] },
    { canonical: "Quantum Optics and Information", aliases: ["quantum optics", "quantum information", "entanglement", "laser", "cold atoms"] },
    { canonical: "Quantum Field Theory", aliases: ["quantum field theory", "qft", "renormalization", "feynman diagram", "lagrangian", "gauge theory"] },
    { canonical: "Statistical and Computational Methods", aliases: ["statistics", "statistical physics", "inference", "machine learning", "simulation", "computational", "information theory"] },
    { canonical: "General Physics", aliases: ["general physics", "mechanics", "electrodynamics", "optics", "thermodynamics", "units", "scattering"] }
  ],
  topics: [
    { canonical: "Standard Model", aliases: ["standard model", "sm particles", "gauge boson"] },
    { canonical: "Higgs Mechanism", aliases: ["higgs", "electroweak symmetry breaking", "vacuum expectation value", "yukawa"] },
    { canonical: "Electroweak Interactions", aliases: ["electroweak", "weak interaction", "w boson", "z boson", "weinberg angle"] },
    { canonical: "Strong Interactions and QCD", aliases: ["qcd", "strong interaction", "gluon", "hadronization", "parton shower", "color confinement"] },
    { canonical: "Quarks, Leptons, and Symmetries", aliases: ["quark", "lepton", "fermion", "conservation law", "symmetry", "baryon number", "lepton number"] },
    { canonical: "Flavor, CKM, and CP Violation", aliases: ["flavor", "flavour", "ckm", "cp violation", "unitarity triangle", "mixing angle"] },
    { canonical: "B and Charm Physics", aliases: ["b physics", "b meson", "b decay", "charm", "charmonium", "b factory", "belle", "babar"] },
    { canonical: "Top-Quark Physics", aliases: ["top quark", "ttbar", "single top", "top mass"] },
    { canonical: "Neutrino Physics", aliases: ["neutrino", "oscillation", "majorana", "mass hierarchy", "double beta decay"] },
    { canonical: "Dark Matter", aliases: ["dark matter", "wimp", "neutralino", "axion", "relic density", "direct detection", "rotation curve"] },
    { canonical: "Beyond-Standard-Model Physics", aliases: ["new physics", "bsm", "supersymmetry", "leptoquark", "extra dimensions", "technicolor", "proton decay", "unification"] },
    { canonical: "Effective Field Theory", aliases: ["effective field theory", "eft", "smeft", "wilson coefficient", "operator dimension"] },
    { canonical: "Scattering and Kinematics", aliases: ["scattering", "kinematics", "four momentum", "lorentz", "cross section", "decay kinematics"] },
    { canonical: "Particle Production and Decay", aliases: ["production", "decay", "branching ratio", "branching fraction", "decay width", "lifetime"] },
    { canonical: "Particle Detection", aliases: ["detector", "tracking", "calorimeter", "calorimetry", "particle identification", "muon chamber", "semiconductor detector", "transition radiation"] },
    { canonical: "Event Reconstruction and Calibration", aliases: ["reconstruction", "calibration", "resolution", "scale factor", "alignment", "vertexing", "b tagging", "missing energy"] },
    { canonical: "Triggers and Data Acquisition", aliases: ["trigger", "data acquisition", "daq", "readout", "event rate"] },
    { canonical: "Analysis Design and Backgrounds", aliases: ["analysis strategy", "selection", "background", "control region", "signal region", "overlap removal", "efficiency"] },
    { canonical: "Statistics and Uncertainties", aliases: ["statistics", "statistical inference", "likelihood", "fit", "uncertainty", "systematics", "confidence interval", "upper limit", "cls", "bias"] },
    { canonical: "Simulation and Machine Learning", aliases: ["simulation", "monte carlo", "machine learning", "bdt", "neural network", "transformer", "hyper tagging", "fei"] },
    { canonical: "Accelerators and Luminosity", aliases: ["accelerator", "collider", "luminosity", "beam", "synchrotron", "wakefield"] },
    { canonical: "Cosmological Expansion and CMB", aliases: ["cmb", "cosmic microwave background", "redshift", "recombination", "inflation", "hubble", "expansion", "lambda cdm"] },
    { canonical: "Dark Energy", aliases: ["dark energy", "cosmological constant", "accelerated expansion"] },
    { canonical: "Galaxies and Structure Formation", aliases: ["galaxy", "galaxies", "galaxy cluster", "structure formation", "rotation curve", "missing satellite", "core cusp"] },
    { canonical: "Stars and Supernovae", aliases: ["star", "stellar", "supernova", "white dwarf", "solar", "sun"] },
    { canonical: "Gravity, Black Holes, and Gravitational Waves", aliases: ["gravity", "general relativity", "black hole", "gravitational wave", "singularity", "spacetime"] },
    { canonical: "Nuclei, Radioactivity, and Nuclear Reactions", aliases: ["nucleus", "nuclei", "radioactivity", "isotope", "nuclear reaction", "fission", "neutron"] },
    { canonical: "Plasma and Fusion", aliases: ["plasma", "fusion", "tokamak", "magnetic confinement"] },
    { canonical: "Radiation Therapy and Dosimetry", aliases: ["radiotherapy", "radiation therapy", "particle therapy", "dose", "dosimetry", "bragg peak", "tumor"] },
    { canonical: "Quantum Mechanics and Entanglement", aliases: ["quantum mechanics", "wave function", "entanglement", "uncertainty principle", "spin"] },
    { canonical: "Optics and Lasers", aliases: ["optics", "laser", "wavelength", "rayleigh scattering", "interference"] },
    { canonical: "Magnetism and Superconductivity", aliases: ["magnetism", "magnetic field", "superconductivity", "superconductor", "meissner"] },
    { canonical: "Spectroscopy and Resonances", aliases: ["spectroscopy", "resonance", "quarkonium", "charmonium", "pentaquark"] }
  ],
  tags: [
    { canonical: "atlas", aliases: ["atlas"] },
    { canonical: "cms", aliases: ["cms"] },
    { canonical: "belle-ii", aliases: ["belle ii", "belle 2", "belle", "b factory"] },
    { canonical: "lhcb", aliases: ["lhcb"] },
    { canonical: "compass", aliases: ["compass"] },
    { canonical: "lhc", aliases: ["lhc", "large hadron collider"] },
    { canonical: "lep-tevatron", aliases: ["lep", "tevatron"] },
    { canonical: "neutrino-experiments", aliases: ["kamiokande", "super kamiokande", "sno", "dune", "katrin", "icecube"] },
    { canonical: "dark-matter-experiments", aliases: ["xenon", "cresst", "cast", "alps", "direct detection"] },
    { canonical: "cosmology-observations", aliases: ["planck", "wmap", "cobe", "telescope", "x ray astronomy"] },
    { canonical: "detector", aliases: ["detector", "chamber", "calorimeter", "tracker"] },
    { canonical: "tracking", aliases: ["tracking", "track jets", "vertexing", "inner detector"] },
    { canonical: "calorimetry", aliases: ["calorimeter", "calorimetry", "ecal", "hcal"] },
    { canonical: "muon-detection", aliases: ["muon detector", "muon chamber", "muon spectrometer", "mdt", "trt"] },
    { canonical: "particle-identification", aliases: ["particle identification", "electron identification", "b tagging", "flavor tagging", "fei"] },
    { canonical: "trigger-and-readout", aliases: ["trigger", "readout", "data acquisition", "electronics"] },
    { canonical: "reconstruction", aliases: ["reconstruction", "vertexing", "missing transverse energy", "missing energy"] },
    { canonical: "calibration-and-resolution", aliases: ["calibration", "resolution", "alignment", "scale factor"] },
    { canonical: "event-selection", aliases: ["selection", "signal region", "control region", "overlap removal", "veto"] },
    { canonical: "background-estimation", aliases: ["background", "fake rate", "pile up", "cosmics"] },
    { canonical: "systematic-uncertainties", aliases: ["systematics", "systematic uncertainty", "uncertainty budget"] },
    { canonical: "statistical-inference", aliases: ["likelihood", "confidence interval", "upper limit", "cls", "hypothesis test", "pyhf", "significance"] },
    { canonical: "fitting", aliases: ["fit", "fitting", "unbinned fit", "template fit"] },
    { canonical: "machine-learning", aliases: ["machine learning", "bdt", "neural network", "transformer", "hyper tagging"] },
    { canonical: "simulation", aliases: ["simulation", "monte carlo", "event generator", "parton shower"] },
    { canonical: "cross-section", aliases: ["cross section"] },
    { canonical: "decays-and-branching-fractions", aliases: ["decay", "branching ratio", "branching fraction", "lifetime"] },
    { canonical: "feynman-diagrams", aliases: ["feynman diagram", "penguin diagram", "loop diagram"] },
    { canonical: "effective-field-theory", aliases: ["eft", "smeft", "wilson coefficient"] },
    { canonical: "qcd", aliases: ["qcd", "strong interaction", "gluon", "parton"] },
    { canonical: "electroweak", aliases: ["electroweak", "weak interaction", "w boson", "z boson"] },
    { canonical: "higgs", aliases: ["higgs"] },
    { canonical: "flavor-physics", aliases: ["flavor", "flavour", "ckm", "cp violation", "b physics", "fcnc"] },
    { canonical: "neutrinos", aliases: ["neutrino", "oscillation", "majorana"] },
    { canonical: "dark-matter", aliases: ["dark matter", "wimp", "neutralino", "axion", "relic density"] },
    { canonical: "cosmology", aliases: ["cosmology", "cmb", "inflation", "lambda cdm", "dark energy"] },
    { canonical: "gravity", aliases: ["gravity", "relativity", "black hole", "gravitational wave"] },
    { canonical: "nuclear-physics", aliases: ["nuclear", "radioactivity", "isotope", "fission", "neutron"] },
    { canonical: "plasma-and-fusion", aliases: ["plasma", "fusion", "tokamak"] },
    { canonical: "medical-physics", aliases: ["radiotherapy", "radiation therapy", "particle therapy", "dosimetry", "dose"] },
    { canonical: "quantum-physics", aliases: ["quantum mechanics", "quantum optics", "entanglement"] },
    { canonical: "condensed-matter", aliases: ["condensed matter", "superconductivity", "magnetism", "semiconductor"] }
  ]
};

function normalizedText(values: string[]): string {
  return ` ${values.join(" ")
    .toLocaleLowerCase()
    .replace(/[→➞]/g, " to ")
    .replace(/[λΛ]/g, " lambda ")
    .replace(/[μΜ]/g, " mu ")
    .replace(/[νΝ]/g, " neutrino ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

function selectCanonical(entries: TaxonomyEntry[], source: string): string[] {
  return entries
    .filter((entry) => entry.aliases.some((alias) => source.includes(normalizedText([alias]))))
    .map((entry) => entry.canonical);
}

function sameValues(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function regularizeQuestionTaxonomy(question: QuestionRecord): QuestionRecord {
  const repaired = structuredClone(question);
  const sourceValues = [
    question.question,
    ...question.followups.map((followup) => followup.text),
    ...question.professor_fields,
    ...question.professor_subfields,
    ...question.tags,
    ...question.topics
  ];
  const source = normalizedText(sourceValues);
  const conceptSource = normalizedText([
    question.question,
    ...question.followups.map((followup) => followup.text),
    ...question.tags
  ]);
  const fields = selectCanonical(TAXONOMY_REGISTRY.fields, source);
  const subfields = selectCanonical(TAXONOMY_REGISTRY.subfields, source);
  const topics = selectCanonical(TAXONOMY_REGISTRY.topics, conceptSource);
  const tags = selectCanonical(TAXONOMY_REGISTRY.tags, source);

  repaired.professor_fields = fields.length ? fields.slice(0, 3) : ["General Physics"];
  repaired.professor_subfields = subfields.length ? subfields.slice(0, 6) : ["General Physics"];
  repaired.topics = topics.length ? topics.slice(0, 8) : ["General Concepts"];
  repaired.tags = tags.length ? tags.slice(0, 8) : ["conceptual"];

  const changes: Array<["professor_fields" | "professor_subfields" | "topics" | "tags", string[], string[]]> = [
    ["professor_fields", question.professor_fields, repaired.professor_fields],
    ["professor_subfields", question.professor_subfields, repaired.professor_subfields],
    ["topics", question.topics, repaired.topics],
    ["tags", question.tags, repaired.tags]
  ];
  for (const [field, oldValue, newValue] of changes) {
    if (sameValues(oldValue, newValue)) continue;
    const note: RepairNote = {
      field,
      old_value: oldValue,
      new_value: newValue,
      reason: "Mapped extracted terms to the controlled physics and experiment taxonomy.",
      confidence: 0.88,
      evidence: sourceValues.filter(Boolean)
    };
    repaired.repair_notes.push(note);
  }
  return repaired;
}

export function canonicalTaxonomyValues(section: keyof TaxonomyRegistry): string[] {
  return TAXONOMY_REGISTRY[section].map((entry) => entry.canonical);
}
