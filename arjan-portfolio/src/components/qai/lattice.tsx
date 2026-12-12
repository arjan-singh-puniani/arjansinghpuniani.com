"use client";

import { lazy, Suspense, useState } from "react";
import { LatticeDrawing } from "./lattice-drawing";
import { Legend } from "./plots";
import styles from "./exhibition.module.css";

const InteractiveLattice = lazy(() => import("./lattice-controls"));

export function LatticeExplorer() {
  const [active, setActive] = useState(false);
  const still = <figure className={styles.latticeFigure}>
    <LatticeDrawing />
    <figcaption>Structural schematic. A protofilament is a longitudinal row of α/β dimers.</figcaption>
  </figure>;
  return <>
    <Legend items={[{ tone: "teal", label: "α-tubulin" }, { tone: "amber", label: "β-tubulin" }]} />
    {!active && still}
    <button type="button" className={styles.button} aria-expanded={active} aria-controls="qai-interactive-lattice"
      onClick={() => setActive(!active)}>{active ? "Close lattice controls" : "Explore lattice"}</button>
    <div className={styles.latticeControls} id="qai-interactive-lattice" hidden={!active}>
      {active && <Suspense fallback={still}><InteractiveLattice /></Suspense>}
    </div>
  </>;
}
