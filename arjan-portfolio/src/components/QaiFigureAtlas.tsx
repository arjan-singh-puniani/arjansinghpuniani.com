"use client";

import { useId, useState, type KeyboardEvent } from "react";

type FigureId = "levels" | "policy" | "orch" | "experiments";

const figures: { id: FigureId; label: string; status: string }[] = [
  { id: "levels", label: "Levels of explanation", status: "Conceptual" },
  { id: "policy", label: "Quantum policy space", status: "Theoretical" },
  { id: "orch", label: "Orch OR mechanism", status: "Theoretical" },
  { id: "experiments", label: "Proposed experiments", status: "Roadmap" },
];

function LevelsPlate() {
  const rows = [
    ["NORMATIVE", "What should be computed?", "Variational free-energy minimization", "Optimality principles"],
    ["PROCESS", "How is it computed?", "Neural message passing / population codes", "Algorithms and dynamics"],
    ["MECHANISTIC", "What is the physical substrate?", "Candidate physical implementation", "Biophysics and materials"],
  ];
  return <div className="qai-atlas-plate qai-atlas-levels">
    <div className="qai-atlas-plate-head"><strong>Levels of explanation</strong><span>From principle to implementation.</span></div>
    <div className="qai-atlas-level-stack">
      {rows.map((row,i)=><article key={row[0]} data-level={i}><span className="qai-atlas-level-icon" aria-hidden="true">{i + 1}</span><div><h4>{row[0]}</h4><p>{row[1]}</p><strong>{row[2]}</strong></div><em>{row[3]}</em></article>)}
    </div>
    <p className="qai-atlas-foot">Quantum active inference concerns a proposed mechanistic implementation, not a requirement of active inference itself.</p>
  </div>;
}

function PolicyPlate() {
  const [selected, setSelected] = useState<number | null>(null);
  const endpoints = [54, 116, 178, 240];
  return <div className="qai-atlas-plate qai-atlas-policy">
    <div className="qai-atlas-plate-head"><strong>Quantum policy space</strong><span>Counterfactual trajectories under a candidate quantum implementation.</span></div>
    <svg viewBox="0 0 560 300" role="img" aria-label={`Four candidate policies branch from the present state into possible futures.${selected === null ? "" : ` Policy ${selected + 1} is highlighted.`}`}>
      <text x="62" y="117" textAnchor="middle" className="atlasSvgLabel">Present state</text>
      {endpoints.map((y, index) => {
        const path = `M62 147 C195 147 343 ${y} 462 ${y}`;
        return <g key={y}>
          <path d={path} className="atlasPath"/>
          {selected === index && <path d={path} pathLength="1" className="atlasPathSelected"/>}
          <circle cx="462" cy={y} r="7" className="atlasFuture" data-selected={selected === index}/>
          <text x="479" y={y + 6} className="atlasSvgLabel">π{index + 1}</text>
        </g>;
      })}
      <circle cx="62" cy="147" r="7" className="atlasOrigin"/>
      <path d="M62 264 H462 m-8 -5 8 5 -8 5" fill="none" className="atlasAxis"/>
      <text x="262" y="290" textAnchor="middle" className="atlasSvgSmall">Possible futures</text>
    </svg>
    <div className="diagram-options" role="group" aria-label="Highlight a candidate policy">
      {endpoints.map((y, index) => <button key={y} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>Policy {index + 1}</button>)}
    </div>
    <p className="qai-atlas-foot">Paper I argues for a formal correspondence between integration over alternative futures and quantum path-integral dynamics. This remains a mechanistic proposal.</p>
  </div>;
}

function OrchPlate() {
  return <div className="qai-atlas-plate qai-atlas-orch">
    <div className="qai-atlas-plate-head"><strong>Orch OR candidate mechanism</strong><span>Candidate mechanism for discrete perceptual cycles.</span></div>
    <div className="qai-atlas-orch-grid">
      <div className="qai-atlas-neuron" aria-hidden="true"><span className="qai-atlas-soma"/><i/><i/><i/><i/><b>microtubule network<br/>in dendrites and soma</b></div>
      <div className="qai-atlas-microtubule" aria-hidden="true">{Array.from({length:42}).map((_,i)=><span key={i} data-alt={i%2}/>) }<svg viewBox="0 0 300 300"><path d="M38 218 C88 72 112 252 176 112 S238 180 264 72"/></svg></div>
      <div className="qai-atlas-orch-labels"><p><strong>Candidate tubulin state</strong><span>proposed quantum degree of freedom</span></p><p><strong>Coherent evolution</strong><span>theoretical</span></p><p><strong>Orchestration</strong><span>context-dependent dynamics</span></p><p><strong>Objective reduction</strong><span>hypothesized discrete update</span></p></div>
    </div>
    <div className="qai-atlas-cycle"><span>superposition</span><i>→</i><span>orchestration</span><i>→</i><span>reduction</span><i>→</i><span>conscious update</span></div>
    <p className="qai-atlas-foot">The entire plate is a conceptual rendering of the Orch OR hypothesis, not an experimental image or established account of consciousness.</p>
  </div>;
}

function ExperimentPlate() {
  const steps=["Measure a candidate quantum degree of freedom in living neural tissue.","Perturb it while preserving conventional microtubule function as far as possible.","Test prespecified conscious-state measures or tightly defined neural correlates.","Compare quantum and classical model predictions on intervention outcomes.","Replicate independently under preregistered conditions and negative controls."];
  return <div className="qai-atlas-plate qai-atlas-experiments"><div className="qai-atlas-plate-head"><strong>Proposed experimental tests</strong><span>A roadmap for discriminating experiments.</span></div><div className="qai-atlas-exp-list">{steps.map((step,i)=><article key={step}><span>{i+1}</span><p>{step}</p></article>)}</div><div className="qai-atlas-decision"><strong>Falsifiability</strong><p>A quantum account should earn explanatory status only if it predicts intervention outcomes that viable classical models do not, and those predictions replicate.</p></div></div>;
}

export function QaiFigureAtlas() {
  const [active,setActive]=useState<FigureId>("levels");
  const id=useId();
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = figures.length - 1;
    const positions: Record<string, number | undefined> = {
      ArrowLeft: (index + last) % figures.length, ArrowUp: (index + last) % figures.length,
      ArrowRight: (index + 1) % figures.length, ArrowDown: (index + 1) % figures.length, Home: 0, End: last,
    };
    const next = positions[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const tab = figures[next].id;
    setActive(tab);
    document.getElementById(`${id}-tab-${tab}`)?.focus();
  }
  return <section id="qai-atlas" className="qai-section qai-atlas" aria-labelledby={`${id}-title`}>
    <div className="shell qai-atlas-heading"><h2 id={`${id}-title`}>Conceptual figure appendix</h2></div>
    <div className="shell qai-atlas-layout">
      <div className="qai-atlas-tabs" role="tablist" aria-label="Figure atlas">
        {figures.map((fig, index) => <button key={fig.id} id={`${id}-tab-${fig.id}`} type="button" role="tab" aria-selected={active === fig.id} aria-controls={`${id}-panel`} tabIndex={active === fig.id ? 0 : -1} onKeyDown={event => moveTab(event, index)} onClick={() => setActive(fig.id)}><b>{fig.label}</b><small>{fig.status}</small></button>)}
      </div>
      <div className="qai-atlas-stage" id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} tabIndex={0}>
        {active==="levels"&&<LevelsPlate/>}{active==="policy"&&<PolicyPlate/>}{active==="orch"&&<OrchPlate/>}{active==="experiments"&&<ExperimentPlate/>}
        <div className="qai-atlas-caption"><span>{figures.find(f=>f.id===active)?.status} diagram</span><p>{active==="levels"?"Normative, process, and mechanistic levels are kept distinct; the quantum proposal enters only at the mechanistic level.":active==="policy"?"A conceptual visualization of temporally deep policy evaluation, not a literal measurement of neural quantum trajectories.":active==="orch"?"A schematic of the candidate Orch OR mechanism. All quantum microtubule elements shown are theoretical.":"A falsifiability roadmap: the central requirement is a reproducible intervention effect that discriminates quantum from classical accounts."}</p></div>
      </div>
    </div>
  </section>;
}
