"use client";

import { useEffect, useRef, useState } from "react";
import {
  approachGaussianOptimum, combineGaussianCues, gaussianKL, interferometer, pathComparison,
  policyPrefixes, reductionScale, resonantTimes, resonantTransfer, TAU,
} from "@/lib/conscious-inference";
import { cueA, cueB, CuePlot, CurvePlot, GaussianPlot, Legend } from "./plots";
import styles from "./exhibition.module.css";

const format = (value: number, decimals = 0) => {
  const rounded = value.toFixed(decimals);
  return Number(rounded) === 0 ? (0).toFixed(decimals) : rounded.replace("-", "−");
};
const percent = (value: number) => `${format(100 * value, 1)}%`;

export function Slider({ label, value, onChange, min, max, step = 1, unit = "" }: {
  label: string; value: number; onChange: (value: number) => void; min: number; max: number; step?: number; unit?: string;
}) {
  const decimals = step < 1 ? String(step).split(".")[1].length : 0;
  const display = format(value, decimals) + unit;
  return <label className={styles.slider}>
    <span>{label}<b aria-hidden="true">{display}</b></span>
    <input type="range" aria-label={label} aria-valuetext={display} min={min} max={max} step={step} value={value} onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
  </label>;
}

export function CueFusion() {
  const [a, setA] = useState(cueA);
  const [b, setB] = useState(cueB);
  const posterior = combineGaussianCues(a, b);
  return <>
    <CuePlot a={a} b={b} />
    <output className={styles.readout}>
      <span><b>{format(posterior.mean, 2)}</b>Posterior mean</span>
      <span><b>{format(posterior.sd, 2)}</b>Posterior SD</span>
    </output>
    <div className={styles.controls}>
      <Slider label="Cue A estimate" value={a.mean} min={10} max={90} onChange={(mean) => setA({ ...a, mean })} />
      <Slider label="Cue B estimate" value={b.mean} min={10} max={90} onChange={(mean) => setB({ ...b, mean })} />
      <Slider label="Cue A noise (SD)" value={a.sd} min={5} max={30} onChange={(sd) => setA({ ...a, sd })} />
      <Slider label="Cue B noise (SD)" value={b.sd} min={5} max={30} onChange={(sd) => setB({ ...b, sd })} />
    </div>
    <button className={styles.button} type="button" onClick={() => { setA(cueA); setB(cueB); }}>Reset cues</button>
  </>;
}

const perceptionSteps = [
  { name: "Environment", symbol: "sₜ", explanation: "A hidden state in the environment generates sensory input." },
  { name: "Sensory observation", symbol: "oₜ", explanation: "A noisy observation provides evidence about the current state." },
  { name: "Generative model", symbol: "p(o, s)", explanation: "The agent combines the likelihood with its prior to infer hidden states and predict possible outcomes." },
  { name: "Policy inference", symbol: "q(π)", explanation: "Predicted outcomes and their information value inform the distribution over policies." },
  { name: "Action", symbol: "aₜ", explanation: "The selected action affects the next environmental state, which generates new observations." },
];

export function PerceptionLoop() {
  const [active, setActive] = useState(0);
  return <div className={styles.loop}>
    <ol aria-label="Perception and action stages">
      {perceptionSteps.map(({ name, symbol }, index) => <li key={name}>
        <button type="button" aria-pressed={active === index} onClick={() => setActive(index)}>
          <span aria-hidden="true">{symbol}</span>{name}
        </button>
      </li>)}
    </ol>
    <div className={styles.feedback}>
      <svg viewBox="0 0 1000 30" preserveAspectRatio="none" aria-hidden="true" className={styles.feedbackArrow} data-active={active === 4}>
        <path d="M903 1V19H97V2 M91 8L97 1 103 8" />
      </svg>
      <p className={styles.note}>Action <i>a</i><sub>t</sub> changes the distribution of the next state <i>s</i><sub>t+1</sub>.</p>
    </div>
    <div className={styles.loopFoot}>
      <p id="qai-loop-status" aria-live="polite"><strong>{perceptionSteps[active].name}.</strong> {perceptionSteps[active].explanation}</p>
      <button type="button" className={styles.button} onClick={() => setActive((active + 1) % perceptionSteps.length)}>Advance the loop</button>
    </div>
  </div>;
}

export function CounterfactualTree() {
  const [actions, setActions] = useState(3);
  const [horizon, setHorizon] = useState(4);
  const { count, depth, levels } = policyPrefixes(actions, horizon);
  const px = (countAtLevel: number, i: number) => 30 + 420 * (i + .5) / countAtLevel;
  const py = (level: number) => 32 + level * 60;
  return <>
    <output className={styles.readout}>
      <span><b>{count.toLocaleString("en-US")}</b>Possible open-loop sequences</span>
    </output>
    <svg className={styles.chart} viewBox="0 0 480 179" role="img" aria-label={`First ${depth} of ${horizon} planning steps, with ${actions} choices per step.`}>
      {levels.map((nodes, level) => <g key={level}>
        {Array.from({ length: nodes }, (_, i) => <g key={i}>
          {level > 0 && <line className={styles.treeEdge} x1={px(levels[level - 1], Math.floor(i / actions))} x2={px(nodes, i)} y1={py(level - 1)} y2={py(level)} />}
          <circle className={styles.treeNode} cx={px(nodes, i)} cy={py(level)} r={level === depth && nodes > 10 ? 3 : 5} />
        </g>)}
      </g>)}
    </svg>
    <p className={styles.note}>{depth < horizon ? `Truncated view. Showing the first ${depth} of ${horizon} steps.` : "All policy sequences are shown."}</p>
    <div className={styles.controls}>
      <Slider label="Actions per step" value={actions} min={2} max={5} onChange={setActions} />
      <Slider label="Planning horizon" value={horizon} min={1} max={20} onChange={setHorizon} unit=" steps" />
    </div>
  </>;
}

const target = { mean: 50, sd: 10 };
const startingApproximation = { mean: 27, sd: 19 };

export function VariationalFit() {
  const [q, setQ] = useState(startingApproximation);
  const [fitting, setFitting] = useState(false);
  const animation = useRef<number | null>(null);

  useEffect(() => () => {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
  }, []);

  function fit() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setQ(target);
      return;
    }
    const start = performance.now();
    setFitting(true);
    const animate = (time: number) => {
      const progress = Math.min(1, (time - start) / 650);
      setQ(progress < 1 ? approachGaussianOptimum(q, target, progress) : target);
      if (progress < 1) animation.current = requestAnimationFrame(animate);
      else {
        animation.current = null;
        setFitting(false);
      }
    };
    animation.current = requestAnimationFrame(animate);
  }

  function adjust(values: typeof q) {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    animation.current = null;
    setFitting(false);
    setQ(values);
  }

  return <>
    <Legend items={[{ tone: "teal", label: "Target posterior" }, { tone: "slate", label: "Approximation q", dashed: true }]} />
    <GaussianPlot label="Target Gaussian posterior and a movable Gaussian approximation" curves={[
      { key: "target", tone: "teal", distribution: target },
      { key: "approximation", tone: "slate", distribution: q, dashed: true },
    ]} />
    <output className={styles.readout} aria-live={fitting ? "off" : "polite"}>
      <span><b>{format(gaussianKL(q, target), 3)}</b>Free-energy gap (nats)</span>
    </output>
    <div className={styles.controls}>
      <Slider label="Approximate mean" value={q.mean} min={10} max={90} step={.1} onChange={(mean) => adjust({ ...q, mean })} />
      <Slider label="Approximate SD" value={q.sd} min={3} max={30} step={.1} onChange={(sd) => adjust({ ...q, sd })} />
    </div>
    <button className={styles.button} type="button" disabled={fitting} onClick={fit}>Fit the target</button>
  </>;
}

export function Interference() {
  const [phase, setPhase] = useState(0);
  const [visibility, setVisibility] = useState(1);
  const { real, imag, p0, p1 } = interferometer(phase, visibility);
  const cx = 150;
  const cy = 126;
  const rad = 88;
  const x = cx + real * rad;
  const y = cy - imag * rad;
  const phaseArc = Array.from({ length: 49 }, (_, i) => {
    const angle = phase / 360 * TAU * i / 48;
    return `${i === 0 ? "M" : "L"}${cx + 24 * Math.cos(angle)} ${cy - 24 * Math.sin(angle)}`;
  }).join(" ");
  return <>
    <div className={styles.experimentSplit}>
      <figure>
        <h4>Coherence in the complex plane</h4>
        <svg className={`${styles.chart} ${styles.phasor}`} viewBox="0 0 300 252" role="img" aria-label={`Coherence vector with real component ${format(real, 2)} and imaginary component ${format(imag, 2)}. Relative phase ${phase} degrees.`}>
          <circle cx={cx} cy={cy} r={rad} className={styles.unitCircle} />
          <path d="M48 126H252 M150 24V228" className={styles.axis} />
          <text x="263" y="131">Re</text><text x="158" y="25">Im</text>
          <line x1={cx} x2={cx + rad} y1={cy} y2={cy} data-tone="slate" data-dashed className={styles.curve} />
          <circle cx={cx + rad} cy={cy} r="6" className={styles.unitCircle} />
          {visibility > 0 && <>
            <path d={phaseArc} data-tone="slate" className={styles.curve} />
            <line x1={x} x2={x} y1={y} y2={cy} data-tone="amber" data-dashed className={styles.curve} />
            <line x1={cx} x2={x} y1={cy} y2={y} data-tone="teal" className={styles.curve} />
          </>}
          <circle cx={x} cy={y} r="4" className={styles.treeNode} />
          <text x={cx} y="247" textAnchor="middle">Phase {phase}°</text>
        </svg>
      </figure>
      <div className={styles.probabilities}>
        <h4>Output probabilities</h4>
        <output aria-label="Output probabilities">
          {[p0, p1].map((probability, port) => <span className={styles.port} key={port}>
            <span>Port {port}<b>{percent(probability)}</b></span>
            <span className={styles.meter} aria-hidden="true"><i style={{ width: percent(probability) }} /></span>
          </span>)}
        </output>
        <p className={styles.note}><i className={styles.baselineMark} aria-hidden="true" /> 50% incoherent baseline</p>
      </div>
    </div>
    <div className={styles.controls}>
      <Slider label="Relative phase" value={phase} min={0} max={360} onChange={setPhase} unit="°" />
      <Slider label="Visibility" value={visibility} min={0} max={1} step={.01} onChange={setVisibility} />
    </div>
  </>;
}

const pathOffsets = [0, -26, 26, -54, 54];

export function PathComparison() {
  const [beta, setBeta] = useState(.55);
  const [phase, setPhase] = useState(50);
  const [selected, setSelected] = useState(0);
  const { paths, real, imag, outputProbability } = pathComparison(pathOffsets.length, beta, phase);
  let tail = { x: 0, y: 0 };
  const vectors = paths.map(({ real, imag }) => {
    const from = tail;
    tail = { x: from.x + real, y: from.y + imag };
    return { from, to: tail };
  });
  const x = (value: number) => 170 + 128 * value;
  const y = (value: number) => 148 - 128 * value;

  return <>
    <div className={styles.experimentSplit}>
      <figure>
        <h4>Classical trajectory weights</h4>
        <svg className={styles.chart} viewBox="0 0 340 150" role="img" aria-label={`Five illustrative trajectories share endpoints. Path ${selected + 1} is highlighted.`}>
          {paths.map(({ weight }, i) => <path key={i} d={`M24 75 C120 ${75 + pathOffsets[i] * 2} 220 ${75 + pathOffsets[i] * 2} 316 75`}
            data-tone={i === selected ? "amber" : "slate"} className={styles.curve} opacity={i === selected ? 1 : Math.max(.35, Math.min(1, weight * 3))} />)}
          <circle cx="24" cy="75" r="4" className={styles.treeNode} />
          <circle cx="316" cy="75" r="4" className={styles.treeNode} />
          <text x="24" y="143">Start</text><text x="316" y="143" textAnchor="end">End</text>
        </svg>
        <div className={styles.pathPicker} aria-label="Highlight a path in both panels" role="group">
          {paths.map(({ weight }, i) => <button type="button" key={i} className={styles.button} aria-pressed={selected === i} onClick={() => setSelected(i)}>
            <span>Path {i + 1}</span><b>{percent(weight)}</b>
          </button>)}
        </div>
      </figure>
      <figure>
        <h4>Quantum amplitude sum</h4>
        <svg className={styles.chart} viewBox="0 0 340 310" role="img" aria-label={`Five complex contributions added tip to tail. Path ${selected + 1} is highlighted. The dashed line is the resultant.`}>
          <circle cx={x(0)} cy={y(0)} r="128" className={styles.unitCircle} />
          <path d="M32 148 H308 M170 10 V286" className={styles.axis} />
          <text x="311" y="153">Re</text><text x="175" y="23">Im</text>
          <line x1={x(0)} x2={x(real)} y1={y(0)} y2={y(imag)} data-tone="teal" data-dashed className={styles.curve} />
          {vectors.map(({ from, to }, i) => <g key={i} data-tone={i === selected ? "amber" : "slate"}>
            <line x1={x(from.x)} x2={x(to.x)} y1={y(from.y)} y2={y(to.y)} className={styles.curve} />
            <circle cx={x(to.x)} cy={y(to.y)} r={i === selected ? 5 : 3} className={styles.phasorPoint} />
          </g>)}
          <text x="170" y="304" textAnchor="middle">Tip-to-tail addition</text>
        </svg>
        <output className={styles.readout}><span><b>{percent(outputProbability)}</b>Probability at the symmetric output</span></output>
      </figure>
    </div>
    <div className={styles.controls}>
      <Slider label="Classical cost sensitivity" value={beta} min={0} max={2} step={.05} onChange={setBeta} />
      <Slider label="Phase increment" value={phase} min={0} max={180} onChange={setPhase} unit="°" />
    </div>
  </>;
}

export function OpenDynamics() {
  const [hz, setHz] = useState(20);
  const [ratio, setRatio] = useState(.4);
  const { coherenceMs, transferMs } = resonantTimes(hz, ratio);
  const regime = ratio < 2 ? "Underdamped" : ratio === 2 ? "Critically damped" : "Overdamped";
  return <>
    <Legend items={[{ tone: "slate", label: "Coherent reference", dashed: true }, { tone: "teal", label: "With dephasing" }]} />
    <CurvePlot label={`Population in state 1 from 0 to 200 milliseconds. ${regime} at the selected dephasing ratio.`}
      xLabel="Time (ms)" yLabel="Population P₁" xTicks={[0, 50, 100, 150, 200]} yTicks={[0, .25, .5, .75, 1]} domain={[0, 200]} yMax={1}
      series={[
        { key: "reference", tone: "slate", dashed: true, y: (t) => resonantTransfer(t, hz, 0) },
        { key: "open", tone: "teal", y: (t) => resonantTransfer(t, hz, ratio) },
      ]} />
    <output className={styles.readout}>
      <span><b>{Number.isFinite(coherenceMs) ? `${format(coherenceMs, 1)} ms` : "∞"}</b>Pure dephasing time T₂</span>
      <span><b>{format(transferMs, 1)} ms</b>Ideal transfer time</span>
      <span><b className={styles.regime}>{ratio === 0 ? "Coherent" : regime}</b>Damping regime</span>
    </output>
    <div className={styles.controls}>
      <Slider label="Coupling frequency" value={hz} min={5} max={50} onChange={setHz} unit=" Hz" />
      <Slider label="Relative dephasing" value={ratio} min={0} max={3} step={.01} onChange={setRatio} />
    </div>
    <button type="button" className={styles.button} onClick={() => { setHz(20); setRatio(.4); }}>Reset dynamics</button>
  </>;
}

export function ObjectiveReduction() {
  const [interval, setIntervalMs] = useState(25);
  const { joules, frequency } = reductionScale(interval);
  const [coefficient, exponent] = joules.toExponential(6).split("e");
  return <>
    <output className={styles.readout}>
      <span><b>{coefficient} × 10<sup>{exponent.replace("-", "−")}</sup> J</b>Required gravitational self-energy</span>
      <span><b>{format(frequency, 1)} Hz</b>Equivalent inverse interval</span>
    </output>
    <div className={styles.controls}>
      <Slider label="Hypothesized interval" value={interval} min={5} max={500} onChange={setIntervalMs} unit=" ms" />
    </div>
  </>;
}
