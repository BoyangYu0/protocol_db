from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable


TaxonomyRule = tuple[str, tuple[str, ...]]

FIELD_RULES: tuple[TaxonomyRule, ...] = (
    ("Particle Physics", ("particle physics", "high energy physics", "hep", "standard model", "collider", "atlas", "cms", "belle", "lhcb", "compass", "qcd", "higgs", "quark", "lepton", "neutrino", "supersymmetry", "eft")),
    ("Astrophysics and Cosmology", ("astrophysics", "astronomy", "cosmology", "universe", "galaxy", "cmb", "dark matter", "dark energy", "star", "supernova", "structure formation")),
    ("Gravitation and Relativity", ("gravitation", "gravity", "general relativity", "relativity", "black hole", "gravitational wave", "singularity")),
    ("Nuclear Physics", ("nuclear physics", "nucleus", "nuclei", "radioactivity", "isotope", "fission", "nuclear reaction", "double beta decay", "neutron physics")),
    ("Plasma Physics", ("plasma physics", "plasma", "tokamak", "fusion", "magnetohydrodynamics", "mhd")),
    ("Medical Physics", ("medical physics", "particle therapy", "radiation therapy", "radiotherapy", "dosimetry", "dose", "tumor", "medical imaging")),
    ("Condensed Matter Physics", ("condensed matter", "solid state", "superconductivity", "superconductor", "magnetism", "semiconductor", "many body")),
    ("Quantum Physics", ("quantum mechanics", "quantum physics", "quantum optics", "entanglement", "cold atoms", "laser physics", "wave function")),
    ("Biophysics", ("biophysics", "molecular biophysics", "biological physics", "protein", "biomolecule")),
    ("Mathematical and Computational Physics", ("mathematical physics", "information theory", "computational physics", "numerical methods", "simulation", "machine learning", "statistical physics")),
)

SUBFIELD_RULES: tuple[TaxonomyRule, ...] = (
    ("Experimental Particle Physics", ("experimental particle physics", "atlas", "cms", "belle", "lhcb", "compass", "detector", "trigger", "reconstruction")),
    ("Theoretical Particle Physics", ("theoretical particle physics", "particle theory", "phenomenology", "qft", "quantum field theory", "eft", "string theory", "supersymmetry")),
    ("Collider Physics", ("collider physics", "collider", "lhc", "lep", "tevatron", "b factory", "cross section", "luminosity")),
    ("Detector and Instrumentation Physics", ("detector physics", "detector", "tracking", "calorimetry", "electronics", "particle identification", "resolution")),
    ("Flavor Physics", ("flavor physics", "flavour physics", "b physics", "ckm", "cp violation", "fcnc", "b meson", "charm", "tau")),
    ("Electroweak and Higgs Physics", ("electroweak", "weak interaction", "higgs", "symmetry breaking", "w boson", "z boson")),
    ("QCD and Hadron Physics", ("qcd", "strong interaction", "hadron", "jet physics", "quark gluon", "parton", "proton spin")),
    ("Beyond the Standard Model", ("beyond the standard model", "bsm", "new physics", "supersymmetry", "leptoquark", "extra dimensions", "axion", "wimp")),
    ("Neutrino and Astroparticle Physics", ("neutrino", "astroparticle", "cosmic ray", "cosmic radiation", "direct detection", "double beta decay")),
    ("Accelerator Physics", ("accelerator physics", "accelerator", "beam physics", "wakefield", "synchrotron")),
    ("Cosmology", ("cosmology", "cmb", "inflation", "lambda cdm", "dark energy", "recombination", "baryogenesis")),
    ("General Relativity and Gravity", ("general relativity", "gravity", "gravitational wave", "black hole", "singularity", "spacetime")),
    ("Nuclear Structure and Reactions", ("nuclear physics", "nuclear reaction", "nucleus", "nuclei", "isotope", "radioactivity", "fission", "neutron")),
    ("Fusion and Tokamak Physics", ("fusion", "tokamak", "plasma confinement", "plasma physics")),
    ("Radiation and Medical Physics", ("radiation physics", "radiotherapy", "radiation therapy", "particle therapy", "dose", "dosimetry", "bragg peak")),
    ("Condensed Matter and Materials", ("condensed matter", "solid state", "superconductivity", "magnetism", "semiconductor")),
    ("Quantum Optics and Information", ("quantum optics", "quantum information", "entanglement", "laser", "cold atoms")),
    ("Statistical and Computational Methods", ("statistics", "statistical physics", "inference", "machine learning", "simulation", "computational", "information theory")),
    ("General Physics", ("general physics", "mechanics", "electrodynamics", "optics", "thermodynamics", "units", "scattering")),
)

TOPIC_RULES: tuple[TaxonomyRule, ...] = (
    ("Standard Model", ("standard model", "gauge boson")),
    ("Higgs Mechanism", ("higgs", "electroweak symmetry breaking", "vacuum expectation value", "yukawa")),
    ("Strong Interactions and QCD", ("qcd", "strong interaction", "gluon", "hadronization", "parton shower", "color confinement")),
    ("Flavor, CKM, and CP Violation", ("flavor", "flavour", "ckm", "cp violation", "unitarity triangle", "mixing angle")),
    ("Neutrino Physics", ("neutrino", "oscillation", "majorana", "mass hierarchy", "double beta decay")),
    ("Dark Matter", ("dark matter", "wimp", "neutralino", "axion", "relic density", "direct detection", "rotation curve")),
    ("Detector Systems and Reconstruction", ("detector", "tracking", "calorimeter", "reconstruction", "vertexing", "b tagging", "missing energy")),
    ("Statistics and Uncertainties", ("statistics", "likelihood", "fit", "uncertainty", "systematics", "confidence interval", "upper limit", "significance")),
    ("Simulation and Machine Learning", ("simulation", "monte carlo", "machine learning", "bdt", "neural network", "transformer")),
    ("Cosmological Expansion and CMB", ("cmb", "cosmic microwave background", "redshift", "recombination", "inflation", "hubble", "lambda cdm")),
    ("Galaxies and Structure Formation", ("galaxy", "galaxies", "galaxy cluster", "structure formation", "rotation curve", "missing satellite")),
    ("Gravity, Black Holes, and Gravitational Waves", ("gravity", "general relativity", "black hole", "gravitational wave", "singularity", "spacetime")),
    ("Nuclei, Radioactivity, and Nuclear Reactions", ("nucleus", "nuclei", "radioactivity", "isotope", "nuclear reaction", "fission", "neutron")),
    ("Radiation Therapy and Dosimetry", ("radiotherapy", "radiation therapy", "particle therapy", "dose", "dosimetry", "bragg peak", "tumor")),
    ("Quantum Mechanics and Entanglement", ("quantum mechanics", "wave function", "entanglement", "uncertainty principle", "spin")),
)

TAG_RULES: tuple[TaxonomyRule, ...] = (
    ("atlas", ("atlas",)), ("cms", ("cms",)), ("belle-ii", ("belle ii", "belle 2", "belle", "b factory")),
    ("lhcb", ("lhcb",)), ("compass", ("compass",)), ("lhc", ("lhc", "large hadron collider")),
    ("detector", ("detector", "chamber", "calorimeter", "tracker")),
    ("tracking", ("tracking", "vertexing", "inner detector")),
    ("particle-identification", ("particle identification", "electron identification", "b tagging", "flavor tagging")),
    ("trigger-and-readout", ("trigger", "readout", "data acquisition", "electronics")),
    ("reconstruction", ("reconstruction", "vertexing", "missing transverse energy", "missing energy")),
    ("calibration-and-resolution", ("calibration", "resolution", "alignment", "scale factor")),
    ("background-estimation", ("background", "fake rate", "pile up", "cosmics")),
    ("systematic-uncertainties", ("systematics", "systematic uncertainty", "uncertainty budget")),
    ("statistical-inference", ("likelihood", "confidence interval", "upper limit", "hypothesis test", "significance")),
    ("machine-learning", ("machine learning", "bdt", "neural network", "transformer")),
    ("simulation", ("simulation", "monte carlo", "event generator", "parton shower")),
    ("effective-field-theory", ("eft", "smeft", "wilson coefficient")),
    ("qcd", ("qcd", "strong interaction", "gluon", "parton")),
    ("flavor-physics", ("flavor", "flavour", "ckm", "cp violation", "b physics", "fcnc")),
    ("neutrinos", ("neutrino", "oscillation", "majorana")),
    ("dark-matter", ("dark matter", "wimp", "neutralino", "axion", "relic density")),
    ("cosmology", ("cosmology", "cmb", "inflation", "lambda cdm", "dark energy")),
    ("gravity", ("gravity", "relativity", "black hole", "gravitational wave")),
    ("nuclear-physics", ("nuclear", "radioactivity", "isotope", "fission", "neutron")),
    ("medical-physics", ("radiotherapy", "radiation therapy", "particle therapy", "dosimetry", "dose")),
    ("quantum-physics", ("quantum mechanics", "quantum optics", "entanglement")),
    ("condensed-matter", ("condensed matter", "superconductivity", "magnetism", "semiconductor")),
)


def normalized_text(values: Iterable[object]) -> str:
    text = " ".join(str(value or "") for value in values).replace("λ", " lambda ").replace("Λ", " lambda ")
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii").lower()
    return f" {re.sub(r'[^a-z0-9]+', ' ', text).strip()} "


def select_canonical(rules: tuple[TaxonomyRule, ...], source: str, limit: int) -> list[str]:
    selected = [canonical for canonical, aliases in rules if any(normalized_text([alias]) in source for alias in aliases)]
    return selected[:limit]


def regularize_question_taxonomy(
    question: str,
    followups: Iterable[str],
    fields: Iterable[str],
    experiments: Iterable[str],
    tags: Iterable[str],
    keywords: Iterable[str],
) -> dict[str, list[str]]:
    source_values = [question, *followups, *fields, *experiments, *tags, *keywords]
    source = normalized_text(source_values)
    concept_source = normalized_text([question, *followups, *tags, *keywords])
    return {
        "fields": select_canonical(FIELD_RULES, source, 3) or ["General Physics"],
        "subfields": select_canonical(SUBFIELD_RULES, source, 6) or ["General Physics"],
        "topics": select_canonical(TOPIC_RULES, concept_source, 8) or ["General Concepts"],
        "tags": select_canonical(TAG_RULES, source, 8) or ["conceptual"],
    }


def canonical_values(rules: tuple[TaxonomyRule, ...]) -> list[str]:
    return [canonical for canonical, _ in rules]
