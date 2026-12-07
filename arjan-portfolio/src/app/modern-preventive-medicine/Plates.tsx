"use client";

import { useId } from "react";
import { absoluteDifference, remainingFraction, trials } from "@/lib/preventive-medicine/evidence";
import styles from "./medicine.module.css";

const blue = "#24618f";
const pink = "#a6386c";
const teal = "#216e66";
const orange = "#a94e23";
const purple = "#544b79";

function Brain({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M10 120C-4 69 33 24 79 16c15-14 47-14 66-5 25-8 56-2 73 12 33 9 55 35 54 61 8 30-13 61-36 73-17 9-41 10-62 4l-13 18 5 31-24-6-12-26-25-5c-24 8-39-4-46-19-24 3-45-13-49-34Z" fill="#e4e9ec" stroke="#687a84" strokeWidth="2" />
    <path d="M46 104c-12-22 5-43 22-44-5-16 19-27 39-21 7-16 35-19 49-6 16-10 40 0 44 13 18-1 34 13 35 31m-191 46c12-5 30-5 46 8m-17-73c16-4 25 13 26 24m5-44c15 12 15 27 12 37m42-40c-5 19 10 25 22 34m19-23c-5 12 1 22 13 31m-147 23c22-8 28-5 43 9m108-30c7 13 4 24-5 34" fill="none" stroke="#a5b1b8" strokeWidth="2" strokeLinecap="round"/>
    <path d="M78 106c28-31 70-41 105-18 14 9 16 21 6 28-6 4-14-1-15-7-23-14-46-10-69 6-11 7-23 3-27-9Z" fill="#f6f8f8" stroke="#8c9ba3" strokeWidth="1.7"/>
    <path d="M176 162c-2-20 7-37 23-46 16-11 35-6 38 10 2 15-8 27-28 29l-14-1m-44 28c9-17 8-38-3-50" fill="none" stroke="#8c9ba3" strokeWidth="1.7"/>
    <path d="M185 143c15-10 31-10 47-10m-43 16c10-2 21-2 30-3m-24-13c9-7 20-10 31-9" fill="none" stroke="#a5b1b8" strokeWidth="1.5"/>
  </g>;
}

function Gut({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M22 105C7 82 7 27 30 21c13-4 18 4 23 10 28-10 68-8 95-1 10-14 26-16 40-7 15 10 17 57 1 79" fill="none" stroke="#9c6876" strokeWidth="22" strokeLinecap="round"/>
    <path d="M22 105C7 82 7 27 30 21c13-4 18 4 23 10 28-10 68-8 95-1 10-14 26-16 40-7 15 10 17 57 1 79" fill="none" stroke="#e7b5bb" strokeWidth="17" strokeLinecap="round"/>
    <path d="M62 46q86-13 83 9c-2 16-86-4-87 13-1 15 85-2 84 14-2 15-66 2-67 15q-1 11 29 10" fill="none" stroke="#d29b9f" strokeWidth="11" strokeLinecap="round"/>
    <path d="M28 22q-5 35 2 80m152-80q7 44-1 78" fill="none" stroke="#f8d8d5" strokeWidth="2"/>
  </g>;
}

function Incretin({ active, arrow }: { active: number; arrow: string }) {
  return <>
    <rect width="400" height="400" fill="#f4f8fa" />
    <rect x="400" width="400" height="400" fill="#faf5f7" />
    <path d="M400 0v400" stroke="#c5d0d1" />
    <text className={styles.plateTitle} x="26" y="33">Blood-borne access</text>
    <text className={styles.plateTitle} x="426" y="33">Vagal relay</text>
    <text className={styles.plateSub} x="27" y="55">SELECTED SITES · RODENT DATA</text>
    <text className={styles.plateSub} x="427" y="55">PERIPHERAL SIGNAL · BRAINSTEM</text>
    <Brain x={66} y={76} />
    <Brain x={479} y={75} scale={0.91} />
    <path d="M47 287q49-32 104-1t111 1" fill="none" stroke="#83b9d7" strokeWidth="30" strokeLinecap="round" />
    <path d="M47 287q49-32 104-1t111 1" fill="none" stroke={blue} strokeWidth="2" strokeDasharray="4 7" />
    {[54, 86, 120, 158, 203, 243].map((x, i) => <circle key={x} cx={x} cy={[285, 274, 274, 290, 302, 290][i]} r="4.7" fill={blue} />)}
    <g opacity={active === 1 ? 0.54 : 1}>
      <path d="M179 285C178 252 197 227 214 191m-34 86c28-12 52-30 54-46" fill="none" stroke={blue} strokeWidth="3" strokeDasharray="6 5" markerEnd={arrow} />
      <circle cx="214" cy="187" r="8" fill={blue} stroke="#fff" strokeWidth="2" />
      <circle cx="234" cy="227" r="7" fill={blue} stroke="#fff" strokeWidth="2" />
      <path d="M216 180l20-20h62m-59 70h72" fill="none" stroke={blue} strokeWidth="1" />
      <text x="239" y="151">Hypothalamus</text>
      <text x="258" y="220">Area postrema</text>
    </g>
    {active === 3 && <g>
      <circle cx="202" cy="196" r="5" fill={teal} />
      <path d="M198 194H137l-22 18H62" fill="none" stroke={teal} strokeWidth="1.5"/>
      <text x="62" y="231">Arcuate nucleus</text>
    </g>}
    {active === 2 && <g>
      <path d="M222 294l36 26h47" fill="none" stroke={teal} strokeWidth="1.5" markerEnd={arrow}/>
      <path d="M314 307q35-13 55 4l-6 10-24 6-25-8Z" fill="#eddbb6" stroke="#886e47" strokeWidth="1.5"/>
      <text x="308" y="346">Pancreas</text>
    </g>}
    <text x="27" y="334">Circulation</text>
    <text className={styles.plateNote} x="27" y="367">Access varies by molecule and site.</text>
    <Gut x={522} y={252} />
    <g opacity={active === 0 || active === 3 ? 0.72 : 1}>
      <path d="M624 307c-24-26-17-45-12-60l5-15" fill="none" stroke={pink} strokeWidth="3.5" markerEnd={arrow} />
      <path d="M623 306l-22-14m23 14 19-14" fill="none" stroke={pink} strokeWidth="2.5" />
      <circle cx="619" cy="223" r="8" fill={pink} stroke="#fff" strokeWidth="2" />
      <path d="M626 223h101m-117 38h-96" fill="none" stroke={pink} />
      <text x="666" y="213">NTS</text>
      <text x="455" y="251">Vagal afferent</text>
    </g>
    <text className={styles.plateNote} x="427" y="367">Gastrointestinal tract</text>
  </>;
}

function BetaCell({ active, arrow }: { active: number; arrow: string }) {
  return <>
    <rect width="800" height="400" fill="#fbfcfc"/>
    <rect y="106" width="800" height="294" fill="#eef3f7"/>
    <path d="M0 102h800M0 125h800" stroke="#95aab9" strokeWidth="2"/>
    {Array.from({length: 53}, (_, i) => <path key={i} d={`M${8 + i * 15} 105v17m4-17v17`} stroke="#9aa9c4" opacity=".58"/>)}
    <text className={styles.plateTitle} x="31" y="34">Pancreatic β cell</text>
    <text className={styles.plateSub} x="657" y="36">MEMBRANE</text>
    <g opacity={active === 0 || active === 3 ? 1 : 0.62}>
      <rect x="113" y="61" width="71" height="24" rx="12" fill="#c1ddd5" stroke={teal}/>
      <text textAnchor="middle" x="149" y="78">GLP-1</text>
      <path d="M123 89v35q0 12 9 12t9-12V99q0-12 9-12t9 12v25q0 12 9 12t9-12V99q0-12 9-12t9 12v25" stroke={purple} strokeWidth="7" fill="none"/>
      <text x="210" y="97">GLP-1 receptor</text>
      <ellipse cx="169" cy="156" rx="24" ry="15" fill="#cacce2" stroke={purple}/>
      <text x="169" y="161" textAnchor="middle">Gs</text>
      <path d="M169 173v18" stroke={purple} strokeWidth="2" markerEnd={arrow}/>
    </g>
    <g opacity={active < 2 ? 1 : 0.64}>
      <rect x="86" y="195" width="166" height="30" rx="10" fill="#dce8f2" stroke={blue}/>
      <text x="169" y="215" textAnchor="middle">Adenylyl cyclase</text>
      <path d="M169 225v20m0 36v15m0-4h96v12m-96-12H74v12" stroke={blue} strokeWidth="2" fill="none" markerEnd={arrow}/>
      <rect x="130" y="249" width="78" height="29" rx="14" fill="#dce8f2" stroke={blue}/>
      <text x="169" y="268" textAnchor="middle">cAMP</text>
      <rect x="37" y="307" width="74" height="28" rx="9" fill="#f9ecd1" stroke="#87713b"/>
      <text x="74" y="326" textAnchor="middle">PKA</text>
      <rect x="227" y="307" width="76" height="28" rx="9" fill="#f9ecd1" stroke="#87713b"/>
      <text x="265" y="326" textAnchor="middle">EPAC2</text>
      <path d="M307 321h211m-444 17v13h398l46-21" fill="none" stroke={blue} strokeWidth="2" markerEnd={arrow}/>
    </g>
    <g opacity={active === 2 ? 1 : 0.72}>
      <path d="M419 90q-16-8-19 8v31q3 13 19 7l10-8 10 8q16 6 19-7V98q-3-16-19-8l-10 8Z" fill="#b2cee0" stroke={blue} strokeWidth="2"/>
      <path d="M430 63v125" stroke={blue} strokeWidth="2" markerEnd={arrow}/>
      <text x="446" y="65">Ca²⁺</text><text x="466" y="158">Calcium channel</text>
      <rect x="358" y="201" width="142" height="40" rx="10" fill="#d9eae6" stroke={teal}/>
      <text x="429" y="225" textAnchor="middle">Glucose signal</text>
      <path d="M500 221q49 3 70 70" fill="none" stroke={teal} strokeWidth="2" markerEnd={arrow}/>
    </g>
    <g stroke={purple} strokeWidth="1.5" fill="#d5d8ea">
      <circle cx="577" cy="311" r="20"/><circle cx="624" cy="255" r="16"/><circle cx="657" cy="198" r="12"/>
    </g>
    <path d="M587 300q85-51 83-159t16-83" fill="none" stroke={purple} strokeDasharray="5 5" strokeWidth="2" markerEnd={arrow}/>
    <text x="697" y="61">Insulin</text>
    <text className={styles.plateNote} x="609" y="351">Granule exocytosis</text>
  </>;
}

function Nicotine({ arrow, active }: { arrow: string; active: number }) {
  return <>
    <rect width="400" height="400" fill="#faf7f0"/>
    <rect x="400" width="400" height="400" fill="#f3f8f9" />
    <path d="M400 0v400" stroke="#c5d0d1"/>
    <text className={styles.plateTitle} x="26" y="39">Mesolimbic circuit</text>
    <text className={styles.plateTitle} x="426" y="39">α4β2 receptor</text>
    <Brain x={44} y={82} scale={1.12}/>
    <g opacity={active === 0 ? 0.68 : 1}>
      <path d="M208 218q-43 17-71-36m69 36q-90 4-101-72" fill="none" stroke={orange} strokeWidth="4" markerEnd={arrow}/>
      <circle cx="208" cy="218" r="9" fill={orange}/><circle cx="136" cy="181" r="6" fill={orange}/><circle cx="105" cy="144" r="6" fill={orange}/>
      <path d="M104 137v-24H63m66 71-26 29-56 1m164 12 42 42h79" fill="none" stroke={orange} />
      <text x="43" y="106">Prefrontal cortex</text><text x="42" y="235">Nucleus accumbens</text><text x="248" y="291">Ventral tegmental area</text>
    </g>
    <path d="M425 149h346m-346 19h346" stroke="#99bac2" strokeWidth="3"/>
    {Array.from({length: 29}, (_, i) => <path key={i} d={`M${429 + i * 12} 151v15`} stroke="#99bac2" strokeWidth="2"/>)}
    <ellipse cx="576" cy="157" rx="27" ry="62" fill="#b9d2ed" stroke={blue} strokeWidth="2"/>
    <ellipse cx="625" cy="155" rx="30" ry="65" fill="#f3c4a8" stroke={orange} strokeWidth="2"/>
    <ellipse cx="663" cy="162" rx="27" ry="59" fill="#b9d2ed" stroke={blue} strokeWidth="2"/>
    <text x="559" y="155">β2</text><text x="621" y="134">α4</text><text x="657" y="173">β2</text>
    <circle cx="581" cy="93" r="13" fill="#75a361" stroke="#386539"/>
    <path d="M570 85l-30-19h-50m123 23v155" fill="none" stroke={orange} strokeWidth="2" strokeDasharray="5 4" markerEnd={arrow}/>
    <text x="472" y="58">Nicotine</text>
    <text x="622" y="243">Cation flow</text>
    <path d="M605 287q-22-6-49-25m48 24-38 16m46-21 14-25m10 40 35 23m-31-29 43-16m-47 27q9 31 39 44" fill="none" stroke="#8d8187" strokeWidth="3" strokeLinecap="round"/>
    <path d="M603 293c-2-15 21-24 31-16 15 11 9 27-4 31-14 5-26-2-27-15Z" fill="#ecba9e" stroke={orange} strokeWidth="1.5"/>
    <text className={styles.plateNote} x="432" y="367">Ligand-gated ion channel</text>
    <text className={styles.plateNote} x="28" y="367">Dopamine projections · schematic</text>
  </>;
}

function Airways({ active }: { active: number }) {
  return <>
    <rect width="800" height="400" fill="#fbfaf7"/>
    <path d="M99 242c21-48 32-59 29-93l-29-4q-20-8-7-25l-18-10 18-19C89 45 118 19 162 22c54 0 77 37 68 81-4 23-36 43-29 79l31 13c54 18 86 46 105 110l18 74H39l25-80c9-31 20-42 35-57Z" fill="#e9e9e4" stroke="#819190" strokeWidth="2" />
    <path d="M104 238c-23 31-29 69-32 112m164-131c33 13 58 41 74 101" fill="none" stroke="#bfc9c6" strokeWidth="2"/>
    <path d="M128 127c20 0 31-7 30-22l-29-5-22 4" fill="none" stroke={active === 0 ? pink : "#9d777d"} strokeWidth="11" strokeLinecap="round"/>
    <path d="M152 110q29 26 24 88v44" fill="none" stroke={active === 1 ? blue : "#76949f"} strokeWidth="12" strokeLinecap="round"/>
    <path d="M175 205q-31 1-59 25c-37 26-46 83-32 122q30 20 70-3l18-37 10-74zm17-1q26 1 49 25c37 26 46 82 38 123q-38 19-69-4l-15-37-12-74z" fill="#e6b8ba" stroke="#a06d77" strokeWidth="2"/>
    <g fill="none" stroke={active === 1 ? blue : "#806a83"} strokeWidth="4" strokeLinecap="round">
      <path d="M176 227v26l-34 23-18 47m52-70 38 18 25 42m-97-37-25-8m15 30-25 11m105-40 19-13m-8 34 25 2m-40-12 4 34"/>
    </g>
    <path d="M162 120h146l30-26h114" fill="none" stroke={pink} strokeWidth={active === 0 ? 2.8 : 1}/>
    <path d="M209 251h107l24-72h112" fill="none" stroke={blue} strokeWidth={active === 1 ? 2.8 : 1}/>
    <path d="M263 338h76l29-45h84" fill="none" stroke={orange} strokeWidth={active === 2 ? 2.8 : 1}/>
    <text className={styles.plateTitle} x="460" y="90">Upper airway</text><text x="460" y="112">Nose and oropharynx</text>
    <text className={styles.plateTitle} x="460" y="175">Conducting zone</text><text x="460" y="197">Trachea and bronchi</text>
    <text className={styles.plateTitle} x="460" y="289">Respiratory zone</text><text x="460" y="311">Distal bronchioles and alveoli</text>
    <path d="M638 351q52-17 60-53m-22 29 39-12m-21-7-11-35m-41 76 30 15" stroke="#bd7e88" strokeWidth="6" fill="none" strokeLinecap="round"/>
    <g fill={active === 2 ? "#de9a9e" : "#ecc5c6"} stroke="#a16a78">
      {[[698, 279], [711, 285], [683, 271], [724, 311], [734, 325], [714, 327], [685, 366], [673, 375], [667, 356]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="9"/>)}
    </g>
  </>;
}

export function Diagram({ kind, active = 0, title, thumbnail = false }: { kind: string; active?: number; title: string; thumbnail?: boolean }) {
  const id = useId();
  const arrow = `url(#${id})`;
  return <svg className={styles.plate} viewBox={thumbnail ? "36 57 728 300" : "0 0 800 400"} role={thumbnail ? undefined : "img"} aria-label={thumbnail ? undefined : title} aria-hidden={thumbnail || undefined} focusable="false">
    <defs><marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#5d6980"/></marker></defs>
    {kind === "gut-brain" && <Incretin active={active} arrow={arrow}/>}
    {kind === "beta-cell" && <BetaCell active={active} arrow={arrow}/>}
    {kind === "nicotine" && <Nicotine active={active} arrow={arrow}/>}
    {kind === "airways" && <Airways active={active}/>}
    {kind === "trials" && <WeightForest index={0} />}
  </svg>;
}

type Trial = typeof trials[number];

function WeightForest({ index }: { index: number }) {
  const x = (value: number) => 220 + 500 * (value + 25) / 25;
  return <>
    <rect width="800" height="400" fill="#fcfcfb"/>
    <text className={styles.plateTitle} x="33" y="43">Difference in body-weight change</text>
    <text className={styles.plateSub} x="33" y="65">TREATMENT MINUS COMPARATOR · PERCENTAGE POINTS</text>
    {[-25, -20, -15, -10, -5, 0].map(tick => <g key={tick}>
      <path d={`M${x(tick)} 95v227`} stroke={tick === 0 ? "#65747c" : "#dde4e4"} strokeDasharray={tick === 0 ? "4 4" : undefined} />
      <text textAnchor="middle" x={x(tick)} y="347">{tick}</text>
    </g>)}
    {trials.filter(trial => trial.metric === "weight").map((trial, i) => {
      const y = 122 + i * 43;
      const color = i === index ? pink : blue;
      return <g key={trial.id}>
        {i === index && <rect x="17" y={y-17} width="738" height="34" rx="5" fill="#f1e4eb" opacity=".75"/>}
        <text x="33" y={y + 5}>{trial.label}</text>
        <path d={`M${x(trial.ci[0])} ${y}H${x(trial.ci[1])}m0-6v12m${x(trial.ci[0])-x(trial.ci[1])} -12v12`} stroke={color} strokeWidth="2" />
        <circle cx={x(trial.effect)} cy={y} r="5.5" fill={color}/>
      </g>;
    })}
    <text className={styles.plateNote} x="221" y="376">Point estimate and 95% confidence interval</text>
  </>;
}

function EventPlot({ trial }: { trial: Extract<Trial, { metric: "events" }> }) {
  const x = (value: number) => 406 + Math.log(value / 0.6) / Math.log(2) * 320;
  return <>
    <rect width="800" height="400" fill="#fcfcfb"/>
    <path d="M373 32v338" stroke="#cad6d6"/>
    <text className={styles.plateTitle} x="34" y="52">Observed events</text>
    <text className={styles.plateTitle} x="405" y="52">Hazard ratio</text>
    <text className={styles.plateSub} x="34" y="76">SHARE WITH A PRIMARY EVENT</text>
    <text className={styles.plateSub} x="405" y="76">TIME-TO-EVENT ANALYSIS</text>
    {trial.arms.map((value, i) => <g key={value}>
      <text x="35" y={142 + i * 82}>{i ? trial.comparator : trial.treatment}</text>
      <rect x="35" y={153 + i * 82} width={value * 29} height="23" fill={i ? pink : blue} rx="4"/>
      <text x={45 + value * 29} y={170 + i * 82}>{value.toFixed(1)}%</text>
    </g>)}
    <text className={styles.plateNote} x="35" y="321">Approx. {absoluteDifference(trial.counts, trial.denominators).toFixed(1)} percentage points lower</text>
    {[0.6, 0.7, 0.8, 0.9, 1, 1.2].map(tick => <g key={tick}>
      <path d={`M${x(tick)} 113v159`} stroke={tick === 1 ? "#65747c" : "#dde4e4"} strokeDasharray={tick === 1 ? "5 4" : undefined}/>
      <text textAnchor="middle" x={x(tick)} y="295">{tick.toFixed(1)}</text>
    </g>)}
    <path d={`M${x(trial.ci[0])} 180H${x(trial.ci[1])}`} stroke={blue} strokeWidth="3"/>
    <circle cx={x(trial.effect)} cy="180" r="7" fill={blue}/>
    <text className={styles.plateNote} x="405" y="321">HR 0.80 (95% CI 0.72–0.90)</text>
  </>;
}

export function TrialPlot({ index }: { index: number }) {
  const trial = trials[index];
  return <svg className={styles.plate} viewBox="0 0 800 400" role="img" aria-label={trial.metric === "events" ? "SELECT observed event proportions and separate hazard ratio plot" : "Forest plot of published differences in body weight change with 95% confidence intervals"}>
    {trial.metric === "weight" ? <WeightForest index={index}/> : <EventPlot trial={trial}/>}
  </svg>;
}

export function EliminationPlot({ hours }: { hours: number }) {
  const x = (time: number) => 45 + 526 * time / 336;
  const y = (fraction: number) => 174 - 140 * fraction;
  return <svg className={styles.plate} viewBox="0 0 620 226" role="img" aria-label="Normalized exponential elimination calculated for 13-hour and 168-hour half-lives">
    <rect width="620" height="226" fill="#fbfcfc"/>
    {[0, 0.25, 0.5, 0.75, 1].map(tick => <g key={tick}><path d={`M45 ${y(tick)}h526`} stroke="#dce4e5"/><text textAnchor="end" x="39" y={y(tick) + 4}>{tick * 100}%</text></g>)}
    {[0, 84, 168, 252, 336].map(time => <text key={time} textAnchor="middle" x={x(time)} y="198">{time}</text>)}
    <text x="309" y="220" textAnchor="middle">Hours after model start</text>
    <path d={`M${x(hours)} 34v140`} stroke="#6a6d80" strokeDasharray="4 4"/>
    {[13, 168].map((halfLife, i) => <g key={halfLife}>
      <polyline points={Array.from({ length: 113 }, (_, point) => `${x(point * 3)},${y(remainingFraction(point * 3, halfLife))}`).join(" ")} fill="none" stroke={i ? blue : pink} strokeWidth="2.5"/>
      <circle cx={x(hours)} cy={y(remainingFraction(hours, halfLife))} r="5" fill={i ? blue : pink}/>
    </g>)}
  </svg>;
}
