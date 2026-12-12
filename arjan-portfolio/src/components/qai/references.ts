export const sources = {
  ma: ["Ma WJ, Beck JM, Latham PE, Pouget A. Bayesian inference with probabilistic population codes. Nature Neuroscience 9, 1432–1438 (2006).", "https://doi.org/10.1038/nn1790"],
  maSupplement: ["Ma et al. Supplementary Information for Bayesian inference with probabilistic population codes (2006).", "https://www.gatsby.ucl.ac.uk/~pel/papers/ppc_SI-06.pdf"],
  beck: ["Beck JM et al. Probabilistic population codes for Bayesian decision making. Neuron 60, 1142–1152 (2008).", "https://doi.org/10.1016/j.neuron.2008.09.021"],
  freeEnergy: ["Friston K, Kilner J, Harrison L. A free energy principle for the brain. Journal of Physiology-Paris 100, 70–87 (2006).", "https://doi.org/10.1016/j.jphysparis.2006.10.001"],
  agency: ["Friston K, Samothrakis S, Montague R. Active inference and agency: optimal control without cost functions. Biological Cybernetics 106, 523–541 (2012).", "https://doi.org/10.1007/s00422-012-0512-8"],
  choice: ["Friston K et al. The anatomy of choice: active inference and agency. Frontiers in Human Neuroscience 7, 598 (2013).", "https://doi.org/10.3389/fnhum.2013.00598"],
  dopamine: ["Friston K et al. The anatomy of choice: dopamine and decision-making. Philosophical Transactions of the Royal Society B 369, 20130481 (2014).", "https://doi.org/10.1098/rstb.2013.0481"],
  process: ["Friston K et al. Active inference: a process theory. Neural Computation 29, 1–49 (2017).", "https://doi.org/10.1162/NECO_a_00912"],
  self: ["Friston K. Am I self-conscious? (Or does self-organization entail self-consciousness?). Frontiers in Psychology 9, 579 (2018).", "https://doi.org/10.3389/fpsyg.2018.00579"],
  textbook: ["Parr T, Pezzulo G, Friston KJ. Active Inference: The Free Energy Principle in Mind, Brain, and Behavior. MIT Press (2022).", "https://mitpress.mit.edu/9780262045353/active-inference/"],
  fastSampling: ["Hennequin G, Aitchison L, Lengyel M. Fast sampling-based inference in balanced neuronal networks. Advances in Neural Information Processing Systems 27 (2014).", "https://proceedings.neurips.cc/paper_files/paper/2014/file/604ca44b3dd6eaa7f3f74a71aaf0c596-Paper.pdf"],
  jointSampling: ["Zhang WH, Wu S, Josić K, Doiron B. Sampling-based Bayesian inference in recurrent circuits of stochastic spiking neurons. Nature Communications 14, 7074 (2023).", "https://doi.org/10.1038/s41467-023-41743-3"],
  tegmark: ["Tegmark M. Importance of quantum decoherence in brain processes. Physical Review E 61, 4194–4206 (2000).", "https://doi.org/10.1103/PhysRevE.61.4194"],
  hagan: ["Hagan S, Hameroff SR, Tuszyński JA. Quantum computation in brain microtubules: decoherence and biological feasibility. Physical Review E 65, 061901 (2002).", "https://doi.org/10.1103/PhysRevE.65.061901"],
  penrose: ["Penrose R. On gravity’s role in quantum state reduction. General Relativity and Gravitation 28, 581–600 (1996).", "https://doi.org/10.1007/BF02105068"],
  orch: ["Hameroff S, Penrose R. Consciousness in the universe: a review of the ‘Orch OR’ theory. Physics of Life Reviews 11, 39–78 (2014).", "https://doi.org/10.1016/j.plrev.2013.08.002"],
  mri: ["Kerskens CM, López Pérez D. Experimental indications of non-classical brain functions. Journal of Physics Communications 6, 105001 (2022).", "https://doi.org/10.1088/2399-6528/ac94be"],
  mriComment: ["Warren WS. Comment on: Experimental indications of non-classical brain function. Journal of Physics Communications 7, 038001 (2023).", "https://doi.org/10.1088/2399-6528/acc4a8"],
  mriReply: ["Kerskens CM, López Pérez D. Reply to Comment on: Experimental indications of non-classical brain function. Journal of Physics Communications 7, 038002 (2023).", "https://doi.org/10.1088/2399-6528/acc636"],
  rats: ["Khan S et al. Microtubule-stabilizer epothilone B delays anesthetic-induced unconsciousness in rats. eNeuro 11, ENEURO.0291-24.2024 (2024).", "https://doi.org/10.1523/ENEURO.0291-24.2024"],
  mice: ["Huang Y et al. Brain-penetrant microtubule-stabilizer epothilone B delays isoflurane-induced unconsciousness in mice. Neuropharmacology 287, 110834 (2026).", "https://doi.org/10.1016/j.neuropharm.2026.110834"],
  optical: ["Babcock NS et al. Ultraviolet superradiance from mega-networks of tryptophan in biological architectures. Journal of Physical Chemistry B 128, 4035–4046 (2024).", "https://doi.org/10.1021/acs.jpcb.3c07936"],
  donadi: ["Donadi S et al. Underground test of gravity-related wave function collapse. Nature Physics 17, 74–78 (2021).", "https://doi.org/10.1038/s41567-020-1008-4"],
  structure: ["Debs GE, Cha M, Liu X, Huehn AR, Sindelar CV. Dynamic and asymmetric fluctuations in the microtubule wall captured by high-resolution cryoelectron microscopy. PNAS 117, 16976–16984 (2020). PDB 6WVR.", "https://www.rcsb.org/structure/6WVR"],
  cytoskeleton: ["Goodson HV, Jonasson EM. Microtubules and microtubule-associated proteins. Cold Spring Harbor Perspectives in Biology 10, a022608 (2018).", "https://doi.org/10.1101/cshperspect.a022608"],
  anesthesia: ["Hemmings HC Jr et al. Towards a comprehensive understanding of anesthetic mechanisms of action: a decade of discovery. Trends in Pharmacological Sciences 40, 464–481 (2019).", "https://doi.org/10.1016/j.tips.2019.05.001"],
} as const;

export type Source = keyof typeof sources;

type Evidence = {
  source: Source;
  label: string;
  status: "Established" | "Experimentally supported" | "Hypothesized" | "Contested" | "Unresolved";
  system: string;
  finding: string;
  limit: string;
  relevance: string;
  anchor?: string;
};

export const evidence: Evidence[] = [
  {
    source: "ma", label: "Ma et al. · 2006", status: "Established",
    system: "Probabilistic population-code model. Analytic and simulated cue integration from spike-count statistics.",
    finding: "For independent Poisson-like inputs with matched tuning and a uniform prior, adding the population responses encodes the product of their likelihoods.",
    limit: "Applicability depends on the form and correlations of actual neural responses.",
    relevance: "A classical reference mechanism for combining uncertain signals.",
  },
  {
    source: "beck", label: "Beck et al. · 2008", status: "Experimentally supported",
    system: "Macaque motion discrimination. Behavioral accuracy and activity in lateral intraparietal cortex.",
    finding: "Behavior and firing-rate patterns were consistent with reliability-sensitive accumulation in the authors’ population-code model.",
    limit: "Several circuit mechanisms may reproduce those signatures.",
    relevance: "Constrains classical accounts of fast probabilistic decisions.",
  },
  {
    source: "fastSampling", label: "Hennequin et al. · 2014", status: "Hypothesized",
    system: "Balanced recurrent network models. Sampling autocorrelation and time to approximate a Gaussian posterior.",
    finding: "Structured recurrent dynamics accelerated sampling in the modeled circuits.",
    limit: "The speedup is a model result. Its implementation in living circuits is open.",
    relevance: "An optimized classical baseline when testing real-time claims.",
  },
  {
    source: "jointSampling", label: "Zhang et al. · 2023", status: "Hypothesized",
    system: "Recurrent stochastic spiking models. Simulated posterior samples and differential correlations.",
    finding: "The model recovered multivariate posterior structure using recurrent coupling and spike variability.",
    limit: "The predicted relation between prior, uncertainty and neural correlation needs physiological testing.",
    relevance: "A classical alternative for representing joint distributions.",
  },
  {
    source: "rats", label: "Khan et al. · 2024", status: "Experimentally supported", anchor: "qai-anesthesia",
    system: "Eight male rats tested before and after epothilone B. Latency to loss of righting reflex under isoflurane.",
    finding: "Mean within-animal latency increased by 69 seconds after the microtubule stabilizer.",
    limit: "Righting is a behavioral proxy. The intervention leaves conventional cytoskeletal and circuit explanations open.",
    relevance: "Motivates tests that isolate the proposed quantum variable from other drug effects.",
  },
  {
    source: "mice", label: "Huang et al. · 2026", status: "Experimentally supported",
    system: "Mice given a brain-penetrant microtubule stabilizer. Isoflurane-induced loss of righting.",
    finding: "Epothilone B delayed loss of righting in mice, in the same direction as the rat study.",
    limit: "The shared behavioral endpoint leaves the physical mechanism unresolved.",
    relevance: "Extends the pharmacological observation to a second species.",
  },
  {
    source: "optical", label: "Babcock et al. · 2024", status: "Experimentally supported",
    system: "UV-excited tubulin preparations in vitro. Fluorescence quantum yield combined with single-excitation modeling.",
    finding: "Assembled microtubules showed enhanced quantum yield, consistent with the authors’ collective radiative model.",
    limit: "The coherence lifetime and physiological relevance of candidate states in living neurons remain open measurements.",
    relevance: "Identifies a plausible optical degree of freedom with an experimentally measured signal.",
  },
  {
    source: "tegmark", label: "Tegmark · 2000", status: "Contested", anchor: "qai-objection",
    system: "Modeled neural superpositions. Calculated environmental decoherence times.",
    finding: "The specified models yield decoherence far faster than typical neural processing times.",
    limit: "These are estimates for particular state separations and couplings.",
    relevance: "A quantitative constraint on any candidate neural superposition.",
  },
  {
    source: "hagan", label: "Hagan et al. · 2002", status: "Unresolved",
    system: "An alternative proposed tubulin superposition. Calculated decoherence under different physical assumptions.",
    finding: "Changing the state and environmental coupling produced longer estimates.",
    limit: "The coherence lifetime of the relevant candidate state in living tissue remains unmeasured.",
    relevance: "Defines the assumptions that a direct lifetime experiment must constrain.",
  },
  {
    source: "mri", label: "Kerskens and López Pérez · 2022", status: "Contested", anchor: "qai-mri",
    system: "Human MRI. A multiple-quantum-coherence signal the authors associated with brain function.",
    finding: "The authors reported a signal and interpreted it as consistent with a nonclassical mediator.",
    limit: "Warren challenged the inference from the signal to entanglement. The original authors published a reply.",
    relevance: "A proposed neural signature needing independent replication and an operational witness.",
  },
  {
    source: "donadi", label: "Donadi et al. · 2021", status: "Experimentally supported",
    system: "Underground germanium-detector experiment. Spontaneous radiation spectrum.",
    finding: "The absence of the predicted radiation excludes the natural parameter-free Diósi–Penrose formulation tested.",
    limit: "The constraint depends on the specified collapse dynamics and radiation channel.",
    relevance: "A benchmark for any candidate objective-reduction model with an independent physical prediction.",
  },
];
