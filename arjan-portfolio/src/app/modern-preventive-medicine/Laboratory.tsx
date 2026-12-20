"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { labs, therapies } from "@/lib/preventive-medicine/curriculum";
import { absoluteDifference, evidence, evidenceLinks, remainingFraction, sourceIds, trials } from "@/lib/preventive-medicine/evidence";
import { Diagram, EliminationPlot, TrialPlot } from "./Plates";
import { Assessments, CaseLibrary, Sources } from "./Practice";
import styles from "./medicine.module.css";

const progressKey = "modern-preventive-medicine:completed:v1";
type LabId = typeof labs[number]["id"];
const labIds: readonly LabId[] = labs.map(lab => lab.id);

function readProgress() {
  let raw: string | null;
  try {
    raw = localStorage.getItem(progressKey);
  } catch {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? labIds.filter(id => value.includes(id)) : [];
  } catch {
    return [];
  }
}

function Arrow() {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h11m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function Elimination() {
  const [hours, setHours] = useState(24);
  return <details className={styles.details}>
    <summary>Compare elimination half-lives</summary>
    <div className={styles.model}>
      <p>Calculated example using approximate label values. Start after absorption at a normalized 100% and observe the fraction remaining.</p>
      <EliminationPlot hours={hours}/>
      <label className={styles.slider}>Elapsed time <output>{hours} hours</output>
        <input type="range" min="0" max="336" step="1" value={hours} onChange={event => setHours(event.currentTarget.valueAsNumber)}/>
      </label>
      <dl className={styles.modelResults}>
        {evidenceLinks.model.elimination.parameters[0].values.map((halfLife, i) => <div key={halfLife}>
          <dt>{i ? "Semaglutide" : "Liraglutide"} · {halfLife} h</dt><dd>{(100 * remainingFraction(hours, halfLife)).toFixed(1)}% remaining</dd>
        </div>)}
      </dl>
      <details className={styles.details}>
        <summary>Model assumptions and sources</summary>
        <p>{evidenceLinks.model.elimination.method}, evaluated in closed form. Time and half-life use hours. {evidenceLinks.model.elimination.limitation} The slider covers 0–336 hours. The calculation omits absorption, repeated dosing, variability and pharmacodynamics. At one half-life the model returns 50% by construction.</p>
        <Sources ids={["saxenda", "wegovy"]}/>
      </details>
    </div>
  </details>;
}

function LabFigure({ children, kind, caption }: { children: ReactNode; kind: string; caption: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <figure className={styles.figure}>
    <div id={id} className={styles.figurePlate} data-expanded={expanded} role={expanded ? "region" : undefined}
      aria-label={expanded ? "Scrollable figure" : undefined} tabIndex={expanded ? 0 : undefined}>{children}</div>
    <button className={styles.figureZoom} type="button" aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Fit figure to screen" : "Enlarge figure"}
    </button>
    <figcaption><span>{kind}</span> {caption}</figcaption>
  </figure>;
}

function TrialExplorer() {
  const [index, setIndex] = useState(0);
  const trial = trials[index];
  return <>
    <LabFigure kind="Published trial data" caption={trial.metric === "weight" ? "Treatment minus comparator. Follow-up and anchors vary by trial." : "Observed proportions and hazard ratio use separate axes."}>
      <TrialPlot index={index}/>
    </LabFigure>
    <div className={styles.controls}>
      <div aria-label="Select a trial" role="group" className={styles.buttonGroup}>
        {trials.map((item, i) => <button key={item.id} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>{item.label}</button>)}
      </div>
      <div className={styles.interpretation} aria-live="polite">
        <h3>{trial.question}</h3>
        <p className={styles.muted}>{trial.label} · {trial.year} · {trial.n.toLocaleString("en-US")} randomized · {trial.weeks}</p>
        <dl className={styles.trialResults}>
          <div><dt>{trial.treatment}</dt><dd>{trial.arms[0].toFixed(1)}%</dd></div>
          <div><dt>{trial.comparator}</dt><dd>{trial.arms[1].toFixed(1)}%</dd></div>
          <div><dt>{trial.metric === "events" ? "Hazard ratio" : "Difference (percentage points)"}</dt><dd>{trial.effect.toFixed(trial.metric === "events" ? 2 : 1)}<small>95% CI {trial.ci[0].toFixed(trial.metric === "events" ? 2 : 1)} to {trial.ci[1].toFixed(trial.metric === "events" ? 2 : 1)}</small></dd></div>
        </dl>
        {trial.metric === "events" && <p>{trial.counts[0]} of {trial.denominators[0]} versus {trial.counts[1]} of {trial.denominators[1]} participants. The crude absolute difference is {absoluteDifference(trial.counts, trial.denominators).toFixed(1)} percentage points. The 0.80 hazard ratio uses event timing.</p>}
        <p>{trial.limits}</p>
        {trial.id === "step1" && <p className={styles.muted}>STEP is the Semaglutide Treatment Effect in People with Obesity program. The trial acronym is unrelated to the USMLE examination.</p>}
      </div>
      <details className={styles.details} key={trial.id}>
        <summary>Study design, safety and publication</summary>
        <h3>{trial.title}</h3>
        <dl className={styles.study}>
          <dt>Design</dt><dd>{trial.design}</dd>
          <dt>Endpoints</dt><dd>{trial.endpoints}</dd>
          <dt>Adverse events</dt><dd>{trial.safety}</dd>
          <dt>Funding and disclosures</dt><dd>{trial.sponsor} funded the trial. See the primary publication’s disclosure forms for investigator relationships.</dd>
        </dl>
        <p><a href={`https://clinicaltrials.gov/study/${trial.registry}`}>{trial.registry} trial registration</a></p>
        <Sources ids={[trial.id]}/>
      </details>
      <details className={styles.details}>
        <summary>Read the plotted values</summary>
        <ul className={styles.plottedValues}>{trials.map(item => <li key={item.id}><strong>{item.label}</strong> {item.effect} {item.metric === "events" ? "hazard ratio" : "percentage points"} (95% CI {item.ci[0]} to {item.ci[1]})</li>)}</ul>
      </details>
    </div>
  </>;
}

function ActiveLab({ lab }: { lab: typeof labs[number] }) {
  const [active, setActive] = useState(0);
  if (lab.id === "trials") return <TrialExplorer/>;
  const lesson = lab.lessons[active];
  return <>
    <LabFigure kind={lab.kind} caption={lab.caption}>
      <Diagram kind={lab.id} active={active} title={lab.figure}/>
    </LabFigure>
    <div className={styles.controls}>
      <div aria-label={`Explore ${lab.name.toLowerCase()}`} role="group" className={styles.buttonGroup}>
        {lab.lessons.map((item, index) => <button key={item.label} type="button" aria-pressed={index === active} onClick={() => setActive(index)}>{item.label}</button>)}
      </div>
      <div className={styles.interpretation} aria-live="polite">
        <h3>{lesson.label}</h3>
        <p>{lesson.text}</p>
        <Sources ids={lesson.sources}/>
      </div>
      {lab.id === "beta-cell" && <Elimination/>}
    </div>
  </>;
}

export default function Laboratory() {
  const labHeading = useRef<HTMLHeadingElement>(null);
  const [id, setId] = useState<LabId>("gut-brain");
  const [completed, setCompleted] = useState<LabId[]>([]);
  const [storageIssue, setStorageIssue] = useState(false);
  const lab = labs.find(item => item.id === id) ?? labs[0];
  const next = labs[labs.indexOf(lab) + 1];

  useEffect(() => {
    const saved = readProgress();
    if (saved === null) setStorageIssue(true);
    else setCompleted(saved);
  }, []);

  function saveProgress(list: LabId[]) {
    setCompleted(list);
    try {
      localStorage.setItem(progressKey, JSON.stringify(list));
      setStorageIssue(false);
    } catch {
      setStorageIssue(true);
    }
  }

  return <div className={styles.surface}>
    <div className={styles.wrap}>
      <header className={styles.hero}>
        <div>
          <h1>Modern Preventive<br className={styles.heroBreak}/> Medicine</h1>
          <p>Trace the mechanism. Read the evidence. Work through the clinical decision.</p>
        </div>
        <nav className={styles.shortcuts} aria-label="Study sections">
          <a href="#labs">Laboratories</a>
          <a href="#clinical-cases">Clinical cases</a>
          <a href="#assessment">Assessment</a>
        </nav>
      </header>

      <noscript><p className={styles.muted}>Enable JavaScript to switch laboratories and work through cases. The first figure, prescribing sources and <a href="#sources">evidence register</a> are available on this page.</p></noscript>
      <section id="labs" className={styles.workspace} aria-labelledby="labs-title">
        <aside className={styles.index}>
          <div className={styles.indexHead}><h2 id="labs-title">Laboratories</h2><p aria-live="polite">{completed.length} / {labs.length} complete</p></div>
          <div className={styles.labList} role="group" aria-label="Choose a laboratory">
            {labs.map(item => <button className={styles.labLink} key={item.id} type="button" aria-controls="active-lab" aria-pressed={id === item.id} onClick={() => setId(item.id)}>
              <span className={styles.thumbnail}><Diagram kind={item.id} title={item.figure} thumbnail/></span>
              <span className={styles.labLinkText}><strong><span className={styles.number}>{item.number}</span> {item.name}</strong><small>{completed.includes(item.id) ? "Complete" : item.module}</small></span>
              <Arrow/>
            </button>)}
          </div>
          {!storageIssue && <p className={styles.local}>Lab progress is saved on this browser.</p>}
          {completed.length > 0 && <button type="button" className={styles.reset} onClick={() => saveProgress([])}>Reset lab progress</button>}
        </aside>
        <article className={styles.lab} id="active-lab">
          <header className={styles.labHeader}>
            <p>{lab.module} · Laboratory {lab.number}{lab.module === "Vaping and nicotine" && " · Preview"}</p>
            <h2 ref={labHeading} tabIndex={-1}>{lab.name}</h2>
            <p>{lab.description}</p>
          </header>
          <ActiveLab lab={lab} key={lab.id}/>
          <footer className={styles.labFoot}>
            <p><strong>Learning objective.</strong> {lab.objective}</p>
            <div>
              <button type="button" className={styles.action} disabled={completed.includes(id)} onClick={() => saveProgress([...new Set([...completed, id])])}>
                {completed.includes(id) ? "Lab complete" : "Mark lab complete"}
              </button>
              {next && <button type="button" className={styles.next} onClick={() => {
                setId(next.id);
                requestAnimationFrame(() => labHeading.current?.focus());
              }}>Next lab <Arrow/></button>}
            </div>
            {storageIssue && <p role="status">Browser storage is unavailable. Progress will last for this page session.</p>}
          </footer>
        </article>
      </section>

      <section id="therapies" className={styles.practice} aria-labelledby="therapy-title">
        <h2 id="therapy-title">Therapy and clinical context</h2>
        <p>Match the specific product and formulation to the person’s indication, health history and goals. Obesity care can include nutrition and physical activity support, behavioral treatment, medications and specialist evaluation for metabolic surgery.</p>
        <Sources ids={["care"]}/>
        <details className={styles.details}>
          <summary>Compare therapies and prescribing sources</summary>
          <dl className={styles.therapies}>{therapies.map(item => <div key={item.name}>
            <dt>{item.name}</dt><dd><strong>{item.mechanism}.</strong> {item.indication} <a href={evidence[item.source].url}>Source</a></dd>
          </div>)}</dl>
          <h3>Questions for a prescribing discussion</h3>
          <ul className={styles.plottedValues}>
            <li>Review product contraindications, including medullary thyroid carcinoma or MEN2 where applicable, and a history of serious hypersensitivity.</li>
            <li>Ask about GI symptoms, gallbladder or pancreatic history, hydration, kidney risk and concurrent medicines that can cause hypoglycemia.</li>
            <li>Discuss pregnancy plans and upcoming anesthesia or sedation with the care team. Product-specific instructions and procedural protocols matter.</li>
            <li>Ask about access, nutrition, physical function, eating concerns, patient preferences and maintenance after treatment interruption.</li>
          </ul>
          <Sources ids={["wegovy", "saxenda", "zepbound", "step4"]}/>
        </details>
      </section>
      <CaseLibrary/>
      <Assessments/>
      <section id="sources" className={styles.practice} aria-labelledby="sources-title">
        <h2 id="sources-title">Evidence register</h2>
        <p>See the source and evidence type behind clinical claims, diagrams and calculations.</p>
        <details className={styles.details}><summary>Browse sources and linked claims</summary>
          <ul className={styles.registry}>{sourceIds.map(source => <li key={source}>
            <a href={evidence[source].url}>{evidence[source].title}</a> <small>{evidence[source].kind}</small>
            <p>{evidence[source].claims.join(" · ")}</p>
          </li>)}</ul>
        </details>
      </section>
      <footer className={styles.end}>Educational material for clinical trainees. The vaping laboratories are previews for a separate intervention. Public use does not enroll learners in research.</footer>
    </div>
  </div>;
}
