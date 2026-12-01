"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./neurotrauma.module.css";

const cockpitSrc = "/images/neurotrauma/cockpit-cutaway-plate.webp";
const brainSrc = "/images/neurotrauma/brain-sagittal-plate.webp";

const cockpitKey = [
  { x: 925, y: 80, name: "Halo", detail: "Structure above and around the exposed cockpit." },
  { x: 530, y: 155, name: "Helmet", detail: "Shell and visor shown as protective equipment." },
  { x: 319, y: 491, name: "FHR yoke", detail: "Shoulder-borne device beneath the shoulder straps." },
  { x: 287, y: 363, name: "Helmet tether", detail: "Connection between helmet anchorage and restraint." },
  { x: 528, y: 613, name: "Harness", detail: "Shoulder straps and central buckle are distinguished." },
  { x: 97, y: 655, name: "Composite tub", detail: "Sectioned wall and seat context; geometry is illustrative." },
] as const;

const brainKey = [
  { x: 1040, y: 193, name: "Cerebrum", detail: "Medial cortical surface with gyri and sulci." },
  { x: 771, y: 269, name: "Corpus callosum", detail: "White-matter arch above the central deep structures." },
  { x: 488, y: 586, name: "Cerebellum", detail: "Posterior folia and branching white matter in section." },
  { x: 726, y: 614, name: "Brainstem", detail: "Pons and medulla continuing toward the spinal cord." },
  { x: 780, y: 64, name: "Cranial bone", detail: "Cut edge of the skull enclosing the cranial cavity." },
] as const;

function AnnotatedPlate({ src, alt, items, label }: {
  src: string;
  alt: string;
  items: typeof cockpitKey | typeof brainKey;
  label: string;
}) {
  const [selected, setSelected] = useState(0);
  const { x, y, name, detail } = items[selected];
  const right = x < 925;
  const labelX = x + (right ? 96 : -96);
  const labelY = y < 150 ? y + 140 : y - 112;
  const sizes = "(max-width: 800px) 90vw, 760px";

  return <>
    <div className={styles.plateImage}>
      <Image src={src} alt={alt} width={1536} height={1024} sizes={sizes}/>
      <svg className={styles.plateMarkers} viewBox="0 0 1536 1024" aria-hidden="true">
        {items.map(item => <circle className={styles.plateDot} key={item.name} cx={item.x} cy={item.y} r="12"/>)}
        <g key={name} className={styles.plateFocus}>
          <circle cx={x} cy={y} r="31"/>
          <path d={`M${x} ${y} L${labelX} ${labelY} h${right ? 24 : -24}`}/>
          <text x={labelX + (right ? 32 : -32)} y={labelY} dominantBaseline="central" textAnchor={right ? "start" : "end"}>{name}</text>
        </g>
      </svg>
    </div>
    <div className={`diagram-options ${styles.plateKey}`} role="group" aria-label={`Explore ${label} labels`}>
      {items.map((item, index) => <button key={item.name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.name}</button>)}
    </div>
    <div className={styles.plateDetail}>
      <div className={styles.plateLens} aria-hidden="true">
        <Image src={src} alt="" width={1536} height={1024} sizes={sizes} style={{ transform: `translate(${-100 * x / 1536}%, ${-100 * y / 1024}%)` }}/>
      </div>
      <div aria-live="polite">
        <strong>{name}</strong>
        <p>{detail}</p>
      </div>
    </div>
    <a className={styles.plateLink} href={src}>View full-size {label} illustration</a>
  </>;
}

export function CockpitPlate() {
  return <AnnotatedPlate src={cockpitSrc} label="cockpit" items={cockpitKey}
    alt="Illustrated cutaway of a helmeted driver with a frontal head restraint, helmet tether, harness, headrest padding and sectioned composite cockpit beneath a halo." />;
}

export function BrainPlate() {
  return <AnnotatedPlate src={brainSrc} label="anatomical" items={brainKey}
    alt="Educational midsagittal head illustration facing right: cortical folds, corpus callosum, deep midline structures, cerebellar folia and branching white matter, pons, medulla, upper spinal cord and cranial cut edge. No lesion, patient imaging or measured tissue response is depicted." />;
}
