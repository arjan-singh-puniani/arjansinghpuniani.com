"use client";

import { useState } from "react";
import { LatticeDrawing } from "./lattice-drawing";
import { Slider } from "./experiments";
import styles from "./exhibition.module.css";

const scales = [
  { name: "Molecular structure", caption: "One α-tubulin and one β-tubulin subunit form a heterodimer. The repeat along a protofilament is about 8 nm." },
  { name: "Microtubule", caption: "A 13-protofilament lattice is one experimentally observed architecture. This projection depicts the alternating subunits and their stagger schematically." },
  { name: "Neuronal dendrite", caption: "Dendritic microtubules help organize intracellular traffic. Coupling from a proposed collective quantum state to membrane activity remains hypothetical." },
  { name: "Cortical population", caption: "Population activity carries sensory and contextual information. The diagrams at this scale describe classical neural organization." },
  { name: "Generative model", caption: "The model encodes statistical dependencies between hidden states, observations and actions. Its variables are an abstract description of inference." },
] as const;

function ScaleDrawing({ scale }: { scale: number }) {
  return <svg className={`${styles.chart} ${styles.latticeDrawing}`} viewBox="0 0 480 245" role="img" aria-label={scales[scale].name + " schematic"}>
    {scale === 0 && <>
      <ellipse cx="183" cy="102" rx="56" ry="58" data-tone="teal" className={styles.tubulin} />
      <ellipse cx="297" cy="102" rx="56" ry="58" data-tone="amber" className={styles.tubulin} />
      <text x="183" y="109" textAnchor="middle">α-tubulin</text><text x="297" y="109" textAnchor="middle">β-tubulin</text>
      <path d="M127 174v11h226v-11" className={styles.axis} />
      <text x="240" y="211" textAnchor="middle">≈8 nm axial repeat</text>
    </>}
    {scale === 2 && <>
      <path d="M48 123C113 123 149 121 202 118S311 115 404 58 M198 118Q306 123 393 183" className={styles.dendrite} />
      <path d="M52 114Q140 116 242 104T395 62 M57 125L218 116Q312 120 391 181 M60 132L196 126" data-tone="teal" className={styles.curve} />
      <text x="240" y="224" textAnchor="middle">Microtubules follow the dendrite axis</text>
    </>}
    {scale === 3 && <>
      {[[98, 72, 240, 124], [98, 174, 240, 124], [240, 124, 371, 75], [240, 124, 371, 172], [371, 75, 371, 172]].map(([x1, y1, x2, y2]) =>
        <line key={`${x1},${y1},${x2},${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} className={styles.treeEdge} />)}
      {[[98, 72], [98, 174], [240, 124], [371, 75], [371, 172]].map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="11" className={styles.treeNode} />)}
      <text x="240" y="224" textAnchor="middle">Connected neural populations</text>
    </>}
    {scale === 4 && <>
      <path d="M102 122H376 M173 115l8 7-8 7 M299 115l8 7-8 7" className={styles.axis} />
      <circle cx="102" cy="122" r="20" className={styles.treeNode} />
      <circle cx="240" cy="122" r="20" className={styles.treeNode} />
      <circle cx="376" cy="122" r="20" className={styles.treeNode} />
      <text x="102" y="168" textAnchor="middle">Action</text>
      <text x="240" y="168" textAnchor="middle">Hidden state</text>
      <text x="376" y="168" textAnchor="middle">Observation</text>
    </>}
  </svg>;
}

export default function InteractiveLattice() {
  const [orbit, setOrbit] = useState(0);
  const [tilt, setTilt] = useState(24);
  const [zoom, setZoom] = useState(1);
  const [scale, setScale] = useState(1);
  return <>
    <figure className={styles.latticeFigure}>
      {scale === 1 ? <LatticeDrawing orbit={orbit} tilt={tilt} zoom={zoom} /> : <ScaleDrawing scale={scale} />}
      <figcaption aria-live="polite">{scales[scale].caption}</figcaption>
    </figure>
    <div className={styles.scalePicker} aria-label="Scale of observation" role="group">
      {scales.map(({ name }, index) => <button key={name} type="button" className={styles.button} aria-pressed={scale === index} onClick={() => setScale(index)}>{name}</button>)}
    </div>
    {scale === 1 && <div className={styles.controls}>
      <Slider label="Azimuth" value={orbit} min={-180} max={180} onChange={setOrbit} unit="°" />
      <Slider label="Tilt" value={tilt} min={-45} max={65} onChange={setTilt} unit="°" />
      <Slider label="Zoom" value={zoom} min={.65} max={2} step={.05} onChange={setZoom} unit="×" />
    </div>}
    <button className={styles.button} type="button" onClick={() => { setOrbit(0); setTilt(24); setZoom(1); setScale(1); }}>Reset view</button>
  </>;
}
