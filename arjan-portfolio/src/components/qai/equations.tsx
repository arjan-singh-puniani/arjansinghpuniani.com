import styles from "./exhibition.module.css";

// These are authored, static MathML fragments. No user content enters the markup.
const equations = {
  model: {
    speech: "The joint model is p of s and o equals p of o given s times p of s.",
    markup: '<mi>p</mi><mo>(</mo><mi>s</mi><mo>,</mo><mi>o</mi><mo>)</mo><mo>=</mo><mi>p</mi><mo>(</mo><mi>o</mi><mo>|</mo><mi>s</mi><mo>)</mo><mi>p</mi><mo>(</mo><mi>s</mi><mo>)</mo>',
  },
  bayes: {
    speech: "Posterior equals likelihood times prior divided by model evidence.",
    markup: '<mi>p</mi><mo>(</mo><mi>s</mi><mo>|</mo><mi>o</mi><mo>)</mo><mo>=</mo><mfrac><mrow><mi>p</mi><mo>(</mo><mi>o</mi><mo>|</mo><mi>s</mi><mo>)</mo><mi>p</mi><mo>(</mo><mi>s</mi><mo>)</mo></mrow><mrow><mi>p</mi><mo>(</mo><mi>o</mi><mo>)</mo></mrow></mfrac>',
  },
  cuePrecision: {
    speech: "Posterior precision equals the sum of the two cue precisions.",
    markup: '<msubsup><mi>σ</mi><mi>p</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup><mo>=</mo><msubsup><mi>σ</mi><mi>A</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup><mo>+</mo><msubsup><mi>σ</mi><mi>B</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup>',
  },
  cueMean: {
    speech: "Posterior mean is the precision-weighted average of the two cue estimates.",
    markup: '<msub><mi>μ</mi><mi>p</mi></msub><mo>=</mo><mfrac><mrow><msub><mi>μ</mi><mi>A</mi></msub><msubsup><mi>σ</mi><mi>A</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup><mo>+</mo><msub><mi>μ</mi><mi>B</mi></msub><msubsup><mi>σ</mi><mi>B</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup></mrow><mrow><msubsup><mi>σ</mi><mi>A</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup><mo>+</mo><msubsup><mi>σ</mi><mi>B</mi><mrow><mo>−</mo><mn>2</mn></mrow></msubsup></mrow></mfrac>',
  },
  gaussian: {
    speech: "Normal density for s equals one divided by sigma times square root of two pi, times the exponential of minus the squared standardized distance divided by two.",
    markup: '<mi>p</mi><mo>(</mo><mi>s</mi><mo>)</mo><mo>=</mo><mfrac><mn>1</mn><mrow><mi>σ</mi><msqrt><mrow><mn>2</mn><mi>π</mi></mrow></msqrt></mrow></mfrac><mi>exp</mi><mo>(</mo><mo>−</mo><mfrac><msup><mrow><mo>(</mo><mi>s</mi><mo>−</mo><mi>μ</mi><mo>)</mo></mrow><mn>2</mn></msup><mrow><mn>2</mn><msup><mi>σ</mi><mn>2</mn></msup></mrow></mfrac><mo>)</mo>',
  },
  freeEnergy: {
    speech: "Variational free energy is the expectation under q of log q minus log joint density.",
    markup: '<mi>F</mi><mo>[</mo><mi>q</mi><mo>;</mo><mi>o</mi><mo>]</mo><mo>=</mo><msub><mi>𝔼</mi><mi>q</mi></msub><mo>[</mo><mi>ln</mi><mi>q</mi><mo>(</mo><mi>s</mi><mo>)</mo><mo>−</mo><mi>ln</mi><mi>p</mi><mo>(</mo><mi>o</mi><mo>,</mo><mi>s</mi><mo>)</mo><mo>]</mo>',
  },
  freeEnergyGap: {
    speech: "Free energy equals relative entropy from the posterior minus log model evidence.",
    markup: '<mi>F</mi><mo>[</mo><mi>q</mi><mo>;</mo><mi>o</mi><mo>]</mo><mo>=</mo><msub><mi>D</mi><mtext>KL</mtext></msub><mo>(</mo><mi>q</mi><mo>∥</mo><mi>p</mi><mo>(</mo><mi>s</mi><mo>|</mo><mi>o</mi><mo>)</mo><mo>)</mo><mo>−</mo><mi>ln</mi><mi>p</mi><mo>(</mo><mi>o</mi><mo>)</mo>',
  },
  gaussianGap: {
    speech: "Gaussian relative entropy is log target standard deviation over approximate standard deviation, plus approximate variance and squared mean difference divided by twice target variance, minus one half.",
    markup: '<msub><mi>D</mi><mtext>KL</mtext></msub><mo>(</mo><mi>q</mi><mo>∥</mo><mi>p</mi><mo>)</mo><mo>=</mo><mi>ln</mi><mfrac><msub><mi>σ</mi><mi>p</mi></msub><msub><mi>σ</mi><mi>q</mi></msub></mfrac><mo>+</mo><mfrac><mrow><msubsup><mi>σ</mi><mi>q</mi><mn>2</mn></msubsup><mo>+</mo><msup><mrow><mo>(</mo><msub><mi>μ</mi><mi>q</mi></msub><mo>−</mo><msub><mi>μ</mi><mi>p</mi></msub><mo>)</mo></mrow><mn>2</mn></msup></mrow><mrow><mn>2</mn><msubsup><mi>σ</mi><mi>p</mi><mn>2</mn></msubsup></mrow></mfrac><mo>−</mo><mfrac><mn>1</mn><mn>2</mn></mfrac>',
  },
  expectedFreeEnergy: {
    speech: "Expected free energy is expected negative log outcome preference minus predicted information gain about states from outcomes.",
    markup: '<mi>G</mi><mo>(</mo><mi>π</mi><mo>)</mo><mo>=</mo><mo>−</mo><msub><mi>𝔼</mi><mrow><mi>q</mi><mo>(</mo><mi>o</mi><mo>|</mo><mi>π</mi><mo>)</mo></mrow></msub><mi>ln</mi><msub><mi>p</mi><mo>★</mo></msub><mo>(</mo><mi>o</mi><mo>)</mo><mo>−</mo><msub><mi>I</mi><mi>q</mi></msub><mo>(</mo><mi>S</mi><mo>;</mo><mi>O</mi><mo>|</mo><mi>π</mi><mo>)</mo>',
  },
  policy: {
    speech: "Policy probability is proportional to a policy prior times the exponential of minus policy precision times expected free energy.",
    markup: '<mi>q</mi><mo>(</mo><mi>π</mi><mo>)</mo><mo>∝</mo><msub><mi>p</mi><mn>0</mn></msub><mo>(</mo><mi>π</mi><mo>)</mo><mi>exp</mi><mo>(</mo><mo>−</mo><mi>γ</mi><mi>G</mi><mo>(</mo><mi>π</mi><mo>)</mo><mo>)</mo>',
  },
  count: {
    speech: "The number of open-loop action sequences equals b to the power T.",
    markup: '<msub><mi>N</mi><mi>π</mi></msub><mo>=</mo><msup><mi>b</mi><mi>T</mi></msup>',
  },
  densityOperator: {
    speech: "The density operator is half of a matrix with diagonal entries one and complex-conjugate off-diagonal entries with magnitude eta.",
    markup: '<mi>ρ</mi><mo>=</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><mo>(</mo><mtable><mtr><mtd><mn>1</mn></mtd><mtd><mi>η</mi><msup><mi>e</mi><mrow><mo>−</mo><mi>i</mi><mi>φ</mi></mrow></msup></mtd></mtr><mtr><mtd><mi>η</mi><msup><mi>e</mi><mrow><mi>i</mi><mi>φ</mi></mrow></msup></mtd><mtd><mn>1</mn></mtd></mtr></mtable><mo>)</mo>',
  },
  outputs: {
    speech: "Output probability zero is half of one plus eta cosine phi. Output probability one is half of one minus eta cosine phi.",
    markup: '<msub><mi>P</mi><mn>0</mn></msub><mo>=</mo><mfrac><mrow><mn>1</mn><mo>+</mo><mi>η</mi><mi>cos</mi><mi>φ</mi></mrow><mn>2</mn></mfrac><mo>,</mo><mspace width="1em"/><msub><mi>P</mi><mn>1</mn></msub><mo>=</mo><mfrac><mrow><mn>1</mn><mo>−</mo><mi>η</mi><mi>cos</mi><mi>φ</mi></mrow><mn>2</mn></mfrac>',
  },
  classicalPath: {
    speech: "Classical trajectory probability is reference probability times exponential negative beta cost, divided by the partition function.",
    markup: '<mi>p</mi><mo>[</mo><mi>ξ</mi><mo>]</mo><mo>=</mo><mfrac><mrow><msub><mi>p</mi><mn>0</mn></msub><mo>[</mo><mi>ξ</mi><mo>]</mo><msup><mi>e</mi><mrow><mo>−</mo><mi>β</mi><mi>C</mi><mo>[</mo><mi>ξ</mi><mo>]</mo></mrow></msup></mrow><mi>Z</mi></mfrac>',
  },
  quantumPath: {
    speech: "The real-time propagator from initial to final position and time is the path integral of exponential i times action divided by reduced Planck constant.",
    markup: '<mi>K</mi><mo>(</mo><msub><mi>x</mi><mi>f</mi></msub><mo>,</mo><msub><mi>t</mi><mi>f</mi></msub><mo>;</mo><msub><mi>x</mi><mi>i</mi></msub><mo>,</mo><msub><mi>t</mi><mi>i</mi></msub><mo>)</mo><mo>=</mo><mo>∫</mo><mi>𝒟</mi><mi>x</mi><mspace width=".25em"/><msup><mi>e</mi><mrow><mi>i</mi><mi>S</mi><mo>[</mo><mi>x</mi><mo>]</mo><mo>/</mo><mi>ℏ</mi></mrow></msup>',
  },
  hamiltonian: {
    speech: "The Hamiltonian is h bar over two times omega z Pauli z plus Omega Pauli x.",
    markup: '<mi>H</mi><mo>=</mo><mfrac><mi>ℏ</mi><mn>2</mn></mfrac><mo>(</mo><msub><mi>ω</mi><mi>z</mi></msub><msub><mi>σ</mi><mi>z</mi></msub><mo>+</mo><mi>Ω</mi><msub><mi>σ</mi><mi>x</mi></msub><mo>)</mo>',
  },
  dephasing: {
    speech: "The rate of change of rho is minus i over h bar times the Hamiltonian commutator plus Gamma phi over two times Pauli z rho Pauli z minus rho.",
    markup: '<mover><mi>ρ</mi><mo>˙</mo></mover><mo>=</mo><mo>−</mo><mfrac><mi>i</mi><mi>ℏ</mi></mfrac><mo>[</mo><mi>H</mi><mo>,</mo><mi>ρ</mi><mo>]</mo><mo>+</mo><mfrac><msub><mi>Γ</mi><mi>φ</mi></msub><mn>2</mn></mfrac><mo>(</mo><msub><mi>σ</mi><mi>z</mi></msub><mi>ρ</mi><msub><mi>σ</mi><mi>z</mi></msub><mo>−</mo><mi>ρ</mi><mo>)</mo>',
  },
  dampingUnder: {
    speech: "In the underdamped regime, z of t equals exponential minus Gamma phi t over two, times cosine of omega d t plus Gamma phi over twice omega d times sine of omega d t.",
    markup: '<mi>z</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><msup><mi>e</mi><mrow><mo>−</mo><msub><mi>Γ</mi><mi>φ</mi></msub><mi>t</mi><mo>/</mo><mn>2</mn></mrow></msup><mo>[</mo><mi>cos</mi><mo>(</mo><msub><mi>ω</mi><mi>d</mi></msub><mi>t</mi><mo>)</mo><mo>+</mo><mfrac><msub><mi>Γ</mi><mi>φ</mi></msub><mrow><mn>2</mn><msub><mi>ω</mi><mi>d</mi></msub></mrow></mfrac><mi>sin</mi><mo>(</mo><msub><mi>ω</mi><mi>d</mi></msub><mi>t</mi><mo>)</mo><mo>]</mo>',
  },
  dampingOver: {
    speech: "In the overdamped regime, z of t equals exponential minus Gamma phi t over two, times hyperbolic cosine of kappa t plus Gamma phi over twice kappa times hyperbolic sine of kappa t.",
    markup: '<mi>z</mi><mo>(</mo><mi>t</mi><mo>)</mo><mo>=</mo><msup><mi>e</mi><mrow><mo>−</mo><msub><mi>Γ</mi><mi>φ</mi></msub><mi>t</mi><mo>/</mo><mn>2</mn></mrow></msup><mo>[</mo><mi>cosh</mi><mo>(</mo><mi>κ</mi><mi>t</mi><mo>)</mo><mo>+</mo><mfrac><msub><mi>Γ</mi><mi>φ</mi></msub><mrow><mn>2</mn><mi>κ</mi></mrow></mfrac><mi>sinh</mi><mo>(</mo><mi>κ</mi><mi>t</mi><mo>)</mo><mo>]</mo>',
  },
  reduction: {
    speech: "The hypothesized objective-reduction timescale is approximately reduced Planck constant divided by the gravitational self-energy difference.",
    markup: '<msub><mi>τ</mi><mtext>OR</mtext></msub><mo>∼</mo><mfrac><mi>ℏ</mi><msub><mi>E</mi><mi>G</mi></msub></mfrac>',
  },
  gravityEnergy: {
    speech: "E G equals the gravitational constant over two times the double volume integral of the product of mass-density differences divided by spatial separation.",
    markup: '<msub><mi>E</mi><mi>G</mi></msub><mo>=</mo><mfrac><msub><mi>G</mi><mi>N</mi></msub><mn>2</mn></mfrac><mo>∬</mo><mfrac><mrow><mi>Δμ</mi><mo>(</mo><mi mathvariant="bold">r</mi><mo>)</mo><mi>Δμ</mi><mo>(</mo><msup><mi mathvariant="bold">r</mi><mo>′</mo></msup><mo>)</mo></mrow><mrow><mo>|</mo><mi mathvariant="bold">r</mi><mo>−</mo><msup><mi mathvariant="bold">r</mi><mo>′</mo></msup><mo>|</mo></mrow></mfrac><msup><mi mathvariant="normal">d</mi><mn>3</mn></msup><mi mathvariant="bold">r</mi><msup><mi mathvariant="normal">d</mi><mn>3</mn></msup><msup><mi mathvariant="bold">r</mi><mo>′</mo></msup>',
  },
  operatorObjective: {
    speech: "Quantum variational free energy equals the trace of rho times log rho minus log W o.",
    markup: '<msub><mi>F</mi><mi>Q</mi></msub><mo>[</mo><mi>ρ</mi><mo>;</mo><mi>o</mi><mo>]</mo><mo>=</mo><mi>Tr</mi><mo>[</mo><mi>ρ</mi><mo>(</mo><mi>ln</mi><mi>ρ</mi><mo>−</mo><mi>ln</mi><msub><mi>W</mi><mi>o</mi></msub><mo>)</mo><mo>]</mo>',
  },
  operatorPosterior: {
    speech: "The evidence is trace W o, and the posterior state is W o divided by the evidence.",
    markup: '<mi>p</mi><mo>(</mo><mi>o</mi><mo>)</mo><mo>=</mo><mi>Tr</mi><msub><mi>W</mi><mi>o</mi></msub><mo>,</mo><mspace width="1em"/><msub><mi>σ</mi><mi>o</mi></msub><mo>=</mo><mfrac><msub><mi>W</mi><mi>o</mi></msub><mrow><mi>p</mi><mo>(</mo><mi>o</mi><mo>)</mo></mrow></mfrac>',
  },
  operatorGap: {
    speech: "The quantum objective equals quantum relative entropy from the posterior state minus log model evidence.",
    markup: '<msub><mi>F</mi><mi>Q</mi></msub><mo>[</mo><mi>ρ</mi><mo>;</mo><mi>o</mi><mo>]</mo><mo>=</mo><msub><mi>D</mi><mi>Q</mi></msub><mo>(</mo><mi>ρ</mi><mo>∥</mo><msub><mi>σ</mi><mi>o</mi></msub><mo>)</mo><mo>−</mo><mi>ln</mi><mi>p</mi><mo>(</mo><mi>o</mi><mo>)</mo>',
  },
  dephasingGap: {
    speech: "The objective at rho minus the objective at dephased rho equals the nonnegative entropy increase under dephasing.",
    markup: '<msub><mi>F</mi><mi>Q</mi></msub><mo>(</mo><mi>ρ</mi><mo>)</mo><mo>−</mo><msub><mi>F</mi><mi>Q</mi></msub><mo>(</mo><mi>Δρ</mi><mo>)</mo><mo>=</mo><mi>S</mi><mo>(</mo><mi>Δρ</mi><mo>)</mo><mo>−</mo><mi>S</mi><mo>(</mo><mi>ρ</mi><mo>)</mo><mo>≥</mo><mn>0</mn>',
  },
};

export function Equation({ name }: { name: keyof typeof equations }) {
  const { speech, markup } = equations[name];
  return <div
    className={styles.equation}
    dangerouslySetInnerHTML={{ __html: `<math display="block" aria-label="${speech}">${markup}</math>` }}
  />;
}
