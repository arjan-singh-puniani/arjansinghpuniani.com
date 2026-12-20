import Link from "next/link";
import type { ReactNode } from "react";
import { publications } from "@/content/publications";
import { Appendix } from "./qai/appendix";
import { Equation } from "./qai/equations";
import {
  CounterfactualTree, CueFusion, Interference, ObjectiveReduction, OpenDynamics, PathComparison,
  PerceptionLoop, VariationalFit,
} from "./qai/experiments";
import { LatticeExplorer } from "./qai/lattice";
import { CuePlot } from "./qai/plots";
import { evidence, sources, type Source } from "./qai/references";
import styles from "./qai/exhibition.module.css";

const paperI = publications.find(({ doi }) => doi === "10.1016/j.csbj.2025.09.017");
const paperII = publications.find(({ doi }) => doi === "10.1016/j.csbj.2025.09.016");
const chapters = [
  ["qai-question", "Perception and action"],
  ["qai-population", "Population coding"],
  ["qai-agency", "Agency"],
  ["qai-classical", "Classical limits"],
  ["qai-contribution", "Quantum hypothesis"],
  ["qai-microtubules", "Microtubules"],
  ["qai-map", "Evidence"],
  ["qai-ai", "Artificial consciousness"],
  ["qai-falsifiability", "Research program"],
  ["qai-publications", "Publications"],
];

function Citation({ source, children }: { source: Source; children: ReactNode }) {
  return <a href={sources[source][1]}>{children}</a>;
}

function Chapter({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return <section className={styles.chapter} id={id} aria-labelledby={id + "-title"}>
    <div className={`shell ${styles.chapterBody}`}>
      <header className={styles.chapterHead}>
        <h2 id={id + "-title"}>{title}</h2>
        {intro && <p>{intro}</p>}
      </header>
      {children}
    </div>
  </section>;
}

function Exhibit({ id, number, topic, title, children, note }: {
  id: string; number: string; topic: string; title: string; children: ReactNode; note?: ReactNode;
}) {
  return <section className={styles.exhibit} id={id} aria-labelledby={id + "-title"}>
    <header className={styles.exhibitHead}>
      <p>Exhibit {number} <span aria-hidden="true">/</span> {topic}</p>
      <h3 id={id + "-title"}>{title}</h3>
    </header>
    <div className={styles.instrument}>{children}</div>
    {note && <p className={styles.exhibitNote}>{note}</p>}
  </section>;
}

function Derivation({ title, children }: { title: string; children: ReactNode }) {
  return <details className={styles.derivation}>
    <summary>{title}</summary>
    <div>{children}</div>
  </details>;
}

const mechanismClaims = [
  ["Experimentally supported", "Microtubule assemblies show quantum-optical effects under specified laboratory conditions."],
  ["Unresolved", "Living neurons sustain coherence in a candidate microtubule state for a functionally relevant interval."],
  ["Hypothesized", "The candidate state implements a well-defined inferential operation."],
  ["Hypothesized", "The operation influences measurable neuronal electrophysiology."],
  ["Hypothesized", "Those states undergo gravity-related objective reduction."],
  ["Unresolved", "Objective reduction constitutes phenomenal experience."],
];

const artificialSystems = [
  ["Classical transformer agents", "Token prediction, planning over actions and tool use can be assessed behaviorally. Attention weights and sampled tokens provide algorithmic readouts."],
  ["Classical active inference agents", "Explicit generative models can support belief updating, preference-sensitive action and information seeking on classical hardware."],
  ["Quantum active inference agents", "A specified encoding and measurement can realize an inference algorithm on a quantum device. Its performance and resource use are separately testable."],
  ["Hypothesized Orch OR implementations", "The proposal adds a candidate physical criterion involving organized quantum dynamics and objective reduction."],
  ["Biological nervous systems", "Neural activity, behavior and reports can be jointly measured. The physical mechanisms sufficient for experience remain open."],
];

const researchDirections = [
  ["Mathematical correspondence", "Specify a generative model, state encoding, allowed operations and readout. Prove which inference objective the output implements and bound its approximation error."],
  ["Computational advantage", "Compare matched accuracy and latency against optimized classical sampling, message passing and dynamic programming. Include preparation, evolution, readout and reset in the resource budget."],
  ["Biophysical feasibility", "Identify a candidate molecular state, measure its coupling and coherence lifetime in relevant tissue, and test whether perturbations alter a prespecified neural or behavioral endpoint while controlling conventional cytoskeletal effects."],
  ["Objective reduction", "Specify a mass-distribution model and a collapse-dependent outcome. Compare it with standard open-system dynamics, apply negative controls and seek independent preregistered replication."],
];

export function QuantumActiveInferenceCaseStudy() {
  if (!paperI || !paperII) throw new Error("Both Conscious Active Inference papers must be in the publication record.");
  return <article id="qai-exhibition" className={styles.page}>
    <header className={styles.hero}>
      <div className={`shell ${styles.heroGrid}`}>
        <div>
          <h1>Conscious <span>active inference</span></h1>
          <p className={styles.question}>How does the brain weigh possible futures before we act?</p>
          <p className={styles.byline}>Arjan Singh Puniani · Research with Michael C. Wiest</p>
          <p className={styles.abstract}>Before you cross a street, you can picture what might happen if you step off the curb now or wait. How does the brain compare those futures quickly enough to act? In two 2025 reviews, we explored whether quantum dynamics could help explain that calculation and whether a theory called Orch OR could explain why perception might come in discrete cycles. Both ideas remain theoretical.</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryLink} href="#qai-evidence-to-belief">Explore the exhibits <span aria-hidden="true">↓</span></a>
            <a href="#qai-publications">Papers and corrigendum</a>
          </div>
        </div>
        <figure className={styles.heroFigure}>
          <h2>Two cues, one posterior</h2>
          <CuePlot preview />
          <figcaption>Two uncertain estimates constrain a shared hidden stimulus. The teal density is the resulting belief under the model.</figcaption>
        </figure>
      </div>
    </header>

    <nav className={styles.contents} aria-label="Research exhibition contents">
      <div className="shell">
        <span>Contents</span>
        <ul>{chapters.map(([id, label]) => <li key={id}><a href={"#" + id}>{label}</a></li>)}</ul>
      </div>
    </nav>

    <Chapter id="qai-question" title="Perception and action" intro="Sensory input is partial and noisy. A generative model describes how hidden states produce observations and how actions change the states that generate the next round of evidence.">
      <PerceptionLoop />
      <p className={styles.prose}>A useful policy can favor a desired outcome, reduce uncertainty about the world, or do both. Planning requires comparing what the agent expects to observe under different action sequences within the time and energy available to act. <Citation source="agency">Friston, Samothrakis and Montague, 2012</Citation>.</p>
    </Chapter>

    <Chapter id="qai-population" title="Bayesian population coding" intro="A neural population can represent a distribution over a stimulus through its pattern of responses. Ma and colleagues showed how addition can perform Bayesian cue integration for a particular family of probabilistic population codes.">
      <Exhibit id="qai-evidence-to-belief" number="01" topic="Bayesian inference" title="From sensory evidence to belief"
        note={<>The curves use a shared density scale. The cue likelihood profiles have unit area as functions of the stimulus in this model. The calculation assumes independent Gaussian cue errors, an unbiased observation model and a flat prior. Ma et al. analyzed a richer spike-count model. <Citation source="ma">Primary paper</Citation> · <Citation source="maSupplement">Supplementary information</Citation></>}>
        <CueFusion />
      </Exhibit>
      <Derivation title="Why precisions add">
        <p>Under conditional independence, multiply the likelihoods. Their log is a sum of two quadratic functions of the hidden stimulus. Combining the coefficients of <i>s</i><sup>2</sup> adds their precisions. Completing the square gives the mean.</p>
        <Equation name="cuePrecision" />
        <Equation name="cueMean" />
        <Equation name="gaussian" />
        <p>A cue with lower variance carries more weight. With correlated errors, the joint covariance determines the weights and the uncertainty.</p>
      </Derivation>
    </Chapter>

    <Chapter id="qai-agency" title="The mathematics of agency" intro="A model specifies what observations would be expected under each hidden state. Inverting it turns observations into beliefs. Extending it forward makes candidate actions comparable.">
      <div className={styles.prose}>
        <Equation name="model" />
        <Equation name="bayes" />
        <p>Variational inference searches within a chosen family <i>q</i>. Its objective is minimized at the exact posterior if the family includes it. The gap is relative entropy in nats. Model evidence is fixed by the observation and generative model.</p>
        <Equation name="freeEnergy" />
        <Equation name="freeEnergyGap" />
      </div>
      <Exhibit id="qai-free-energy" number="04" topic="Variational inference" title="Inference as optimization"
        note="The target is a Gaussian with mean 50 and SD 10. The plotted gap is the Gaussian relative entropy, a dimensionless quantity measured in nats.">
        <VariationalFit />
      </Exhibit>
      <Derivation title="Derive the variational bound and policy objective">
        <p>Use log <i>p</i>(<i>o</i>, <i>s</i>) = log <i>p</i>(<i>s</i> | <i>o</i>) + log <i>p</i>(<i>o</i>) inside the expectation. The relative entropy term is nonnegative, so −ln <i>p</i>(<i>o</i>) is the lower bound. For two univariate Gaussians it specializes to:</p>
        <Equation name="gaussianGap" />
        <p>The fit follows a straight line in mean and log SD toward the known optimum. Gaussian relative entropy is convex in these coordinates, so each step reduces the gap.</p>
        <p>For one future time and outcome-only preferences <i>p</i><sub>★</sub>, take the predictive joint to factor as <i>q</i>(<i>s</i> | π)<i>p</i>(<i>o</i> | <i>s</i>). Outcome risk plus expected likelihood entropy can then be written as expected preference cost minus predicted information gain.</p>
        <Equation name="expectedFreeEnergy" />
        <p>The first term favors preferred outcomes. The second rewards observations that are expected to resolve uncertainty about hidden states. One policy rule combines this expected free energy with a policy prior and precision γ.</p>
        <Equation name="policy" />
        <p>Larger γ concentrates probability on lower-cost policies, all else equal. The application to neural circuits and dopamine is a process-level proposal. <Citation source="process">Friston et al., 2017</Citation> · <Citation source="dopamine">Friston et al., 2014</Citation>.</p>
      </Derivation>
      <Derivation title="Notation">
        <dl className={styles.notation}>
          <div><dt><i>s</i>, <i>o</i>, <i>a</i></dt><dd>Hidden state, observation and action</dd></div>
          <div><dt>π, γ</dt><dd>Policy and policy precision</dd></div>
          <div><dt><i>p</i>, <i>q</i></dt><dd>Generative distribution and variational or predictive belief</dd></div>
          <div><dt>ρ, <i>H</i></dt><dd>Density operator and Hamiltonian</dd></div>
          <div><dt>φ, η, Γ<sub>φ</sub></dt><dd>Relative phase, visibility and pure dephasing rate</dd></div>
          <div><dt><i>S</i>, ℏ</dt><dd>Physical action in a path integral, or von Neumann entropy for a density operator, and reduced Planck constant</dd></div>
        </dl>
      </Derivation>
    </Chapter>

    <Chapter id="qai-classical" title="The classical computational bottleneck" intro="Paper I asks whether realistic neural dynamics can evaluate many temporally extended alternatives quickly enough. Correlated samples can slow inference, and unrestricted joint distributions grow with dimensionality.">
      <Exhibit id="qai-counterfactual" number="03" topic="Counterfactual depth" title="The geometry of possible futures"
        note="The count assumes the same number of available actions at each step and counts fixed open-loop sequences. Feedback policies and constrained action sets have different combinatorics.">
        <Equation name="count" />
        <CounterfactualTree />
      </Exhibit>
      <div className={styles.prose}>
        <p>Enumerating a large sequence space can be expensive. Structured problems can share intermediate work through dynamic programming or structured variational inference. Amortized inference can learn recurring computations ahead of time.</p>
        <p>Linear summation supports exact combination for selected population codes. Recurrent stochastic circuits can exploit spiking variability to sample joint beliefs, and structured dynamics can shorten autocorrelations in models. These mechanisms give the quantum proposal meaningful classical baselines. <Citation source="ma">Ma et al., 2006</Citation> · <Citation source="fastSampling">Hennequin et al., 2014</Citation> · <Citation source="jointSampling">Zhang et al., 2023</Citation>.</p>
      </div>
    </Chapter>

    <Chapter id="qai-contribution" title="The quantum hypothesis" intro="Paper I proposes a correspondence between the integration over future trajectories in active inference and the quantum path integral. The physical question is what specific encoding and dynamics could turn that correspondence into fast, usable inference.">
      <Exhibit id="qai-interference" number="02" topic="Quantum interference" title="When possible paths interfere"
        note="This is a balanced two-path interferometer with equal path populations. The plotted vector is normalized off-diagonal coherence. At zero visibility the two port probabilities remain at 50% for any phase setting.">
        <Interference />
      </Exhibit>
      <Derivation title="From a density operator to the two output probabilities">
        <Equation name="densityOperator" />
        <Equation name="outputs" />
        <p>Project onto the symmetric and antisymmetric combinations of the two paths. The probabilities sum to one. The eigenvalues (1 ± η)/2 are nonnegative for visibility between zero and one. The exhibit illustrates a measurement in this ideal system.</p>
      </Derivation>
      <Exhibit id="qai-paths" number="05" topic="Trajectory integration" title="Two ways of integrating possibilities"
        note="Conceptual paths with shared endpoints. The left panel normalizes five nonnegative weights with uniform reference mass and costs 0–4. The right panel sums five equal-magnitude contributions with successive phase offsets and projects onto the symmetric output of a five-mode interferometer.">
        <PathComparison />
      </Exhibit>
      <div className={styles.experimentSplit}>
        <div><h3>Classical trajectory distribution</h3><Equation name="classicalPath" /><p className={styles.note}>Here β and <i>C</i> are dimensionless. <i>Z</i> normalizes the weights.</p></div>
        <div><h3>Real-time quantum propagator</h3><Equation name="quantumPath" /><p className={styles.note}>Here physical action <i>S</i> has units of J·s. The complex propagator acts on amplitudes.</p></div>
      </div>
      <p className={styles.prose}>Hamilton’s principle identifies stationary action. In the path integral, phases can add or cancel. Connecting this dynamics to expected free energy requires a defined objective, encoding and readout, including the cost of obtaining classical outputs from measurements. The two panels illustrate the difference, while the papers propose a mechanistic correspondence. <a href={paperI.pmc}>Paper I full text</a>.</p>
      <Exhibit id="qai-dynamics" number="06" topic="Open systems" title="The competition between coherence and decoherence"
        note="Illustrative parameters for a resonantly driven two-level system initialized in state 0 with pure dephasing. The displayed frequencies and lifetimes are model inputs and outputs.">
        <OpenDynamics />
      </Exhibit>
      <Derivation title="Hamiltonian, dephasing and damping limits">
        <Equation name="hamiltonian" />
        <Equation name="dephasing" />
        <p>At resonance ω<sub>z</sub> = 0, the population difference satisfies z″ + Γ<sub>φ</sub>z′ + Ω²z = 0 with z(0) = 1 and z′(0) = 0. The plotted population is P<sub>1</sub> = (1 − z)/2.</p>
        <p>For Γ<sub>φ</sub> &lt; 2Ω, the damped frequency is ω<sub>d</sub> = √(Ω² − Γ<sub>φ</sub>²/4).</p>
        <Equation name="dampingUnder" />
        <p>For Γ<sub>φ</sub> &gt; 2Ω, the hyperbolic rate is κ = √(Γ<sub>φ</sub>²/4 − Ω²).</p>
        <Equation name="dampingOver" />
        <p>At the critical value Γ<sub>φ</sub> = 2Ω the solution is exp(−Ωt)(1 + Ωt). T<sub>2</sub> = 1/Γ<sub>φ</sub> is the pure dephasing timescale of the undriven model.</p>
      </Derivation>
    </Chapter>

    <Chapter id="qai-microtubules" title="Microtubules and Orch OR" intro="Microtubules are polymers of α/β-tubulin that support cell organization and intracellular transport. Paper II considers whether a collective microtubule state could couple to neuronal activity and undergo orchestrated objective reduction.">
      <Exhibit id="qai-lattice" number="07" topic="Structural biology" title="From tubulin to neuronal computation"
        note={<>The rotatable schematic uses the 13-protofilament architecture described in <Citation source="structure">PDB 6WVR</Citation>. The 2.90 Å cryo-EM deposition models two α/β dimers from a Taxol-stabilized microtubule. The drawn tube extrapolates the lattice schematically, and other assemblies can have different protofilament counts. <Citation source="cytoskeleton">Microtubule biology review</Citation></>}>
        <LatticeExplorer />
      </Exhibit>
      <p className={styles.prose}>Orch OR proposes coordinated quantum dynamics and a gravity-related reduction event. Establishing a neuronal mechanism would require identifying the degrees of freedom, measuring a usable coherence lifetime and showing a causal coupling to neural activity. <Citation source="orch">Hameroff and Penrose, 2014</Citation> · <a href={paperII.pmc}>Paper II full text</a>.</p>
      <Exhibit id="qai-reduction" number="08" topic="Objective reduction" title="The proposed physical timescale of conscious events"
        note="The energy is the value the heuristic would require for the chosen interval. The inverse interval is an equivalent rate. Relating either value to an EEG rhythm or a tubulin count requires additional physical evidence and a mass-distribution model.">
        <Equation name="reduction" />
        <ObjectiveReduction />
      </Exhibit>
      <Derivation title="Gravitational self-energy convention">
        <Equation name="gravityEnergy" />
        <p>Δμ is the difference between the mass densities of the two candidate configurations. With densities in kg/m³ and distances in meters, the integral times <i>G</i><sub>N</sub> has units of joules. The calculator converts milliseconds to seconds and uses ℏ = 1.054571817 × 10⁻³⁴ J·s. <Citation source="penrose">Penrose, 1996</Citation>.</p>
        <p>An underground radiation search excluded a specific natural parameter-free version of the Diósi–Penrose model. Other variants require separate predictions and tests. <Citation source="donadi">Donadi et al., 2021</Citation>.</p>
      </Derivation>
    </Chapter>

    <Chapter id="qai-map" title="What the evidence supports" intro="Each step from a measured molecular effect to experience requires its own evidence. The experiments and models below constrain different links in that chain.">
      <ol className={styles.claims}>
        {mechanismClaims.map(([status, claim]) => <li key={claim}><span className={styles.status} data-status={status}>{status}</span><p>{claim}</p></li>)}
      </ol>
      <h3>Evidence matrix</h3>
      <div className={styles.evidence}>
        {evidence.map(({ source, label, status, system, finding, limit, relevance, anchor }) => <article key={source} id={anchor} className={styles.evidenceRow}>
          <header><h4><Citation source={source}>{label}</Citation></h4><span className={styles.status} data-status={status}>{status}</span></header>
          <dl>
            <div><dt>System and measure</dt><dd>{system}</dd></div>
            <div><dt>Supported conclusion</dt><dd>{finding}</dd></div>
            <div><dt>Open interpretation</dt><dd>{limit}{source === "mri" && <> <Citation source="mriComment">Comment</Citation> · <Citation source="mriReply">Reply</Citation>.</>}</dd></div>
            <div><dt>Relevance</dt><dd>{relevance}</dd></div>
          </dl>
        </article>)}
      </div>
    </Chapter>

    <Chapter id="qai-ai" title="Intelligence is not necessarily experience" intro="Could a classical artificial system reproduce the measurable functions of conscious cognition while a particular physical substrate is required for experience? Behavioral equivalence and physical equivalence are separate hypotheses.">
      <dl className={styles.comparison}>
        {artificialSystems.map(([system, explanation]) => <div key={system}><dt>{system}</dt><dd>{explanation}</dd></div>)}
      </dl>
      <p className={styles.prose}>Computational functionalism locates the relevant properties in causal organization. Orch OR proposes that specific physical dynamics are necessary. Token selection is an operation in a classical generative algorithm, and claims about phenomenal experience require additional criteria. <Citation source="self">Friston, 2018</Citation> · <Citation source="orch">Hameroff and Penrose, 2014</Citation>.</p>
    </Chapter>

    <Chapter id="qai-falsifiability" title="Beyond the classical–quantum divide" intro="This prospective program extends the questions posed in the companion reviews. It asks under what conditions an open quantum system could implement a specified inference task more efficiently than a classical neural system.">
      <div className={styles.prose}>
        <h3>A candidate operator-valued objective</h3>
        <p>In finite dimension let ρ be a positive, unit-trace density operator, and let <i>W</i><sub>o</sub> be a positive semidefinite generative operator with positive trace. For a normalized discrete outcome model, the traces across outcomes sum to one. Use logs on their supports, with supp(ρ) contained in supp(<i>W</i><sub>o</sub>) for finite relative entropy and the convention 0 ln 0 = 0.</p>
        <Equation name="operatorObjective" />
        <Equation name="operatorPosterior" />
        <Equation name="operatorGap" />
      </div>
      <Derivation title="Commuting limit and the effect of dephasing">
        <p>Simultaneously diagonalize ρ and <i>W</i><sub>o</sub> when they commute. The trace reduces to a sum over the diagonal probabilities, reproducing classical variational inference.</p>
        <p>Let Δ dephase in the basis in which <i>W</i><sub>o</sub> is diagonal. The trace against ln <i>W</i><sub>o</sub> depends only on the diagonal of ρ, so the objective difference is the entropy increase under dephasing.</p>
        <Equation name="dephasingGap" />
        <p>Coherence can raise the equilibrium objective for a fixed diagonal. A potential advantage therefore needs a specified dynamical or resource benefit, or generative structure that cannot be diagonalized in a common basis.</p>
      </Derivation>
      <ol className={styles.roadmap}>
        {researchDirections.map(([title, direction]) => <li key={title}><h3>{title}</h3><p>{direction}</p></li>)}
      </ol>
    </Chapter>

    <Chapter id="qai-publications" title="Publications and references">
      <div className={styles.publications}>
        {[paperI, paperII].map((paper, index) => <article key={paper.doi}>
          <h3>{paper.title}</h3>
          <p>{paper.authors} · {paper.venue} ({paper.year})</p>
          <p>{index === 0
            ? "My contributions were investigation, resources, visualization, and manuscript review and editing."
            : "My contributions were investigation and manuscript review and editing."}</p>
          <div>
            <a href={paper.href}>Publisher</a>
            <a href={paper.pubmed}>PubMed</a>
            <a href={paper.pmc}>Open full text</a>
          </div>
          {paper.correction && <p className={styles.correction}><a href={paper.correction.href}>Paper II corrigendum</a>. Corrects three equations on p. 102 involving the free-particle propagator, infinitesimal wavefunction evolution and its Taylor expansion. Computational and Structural Biotechnology Journal 29, 258 (2025).</p>}
        </article>)}
      </div>
      <Derivation title="Bibliography">
        <ul className={styles.bibliography}>
          {Object.entries(sources).map(([key, [citation, href]]) => <li key={key}><a href={href}>{citation}</a></li>)}
        </ul>
      </Derivation>
      <Appendix />
      <div className={styles.footerLinks}><Link href="/work">All work</Link><Link href="/research">Research record</Link></div>
    </Chapter>
  </article>;
}
