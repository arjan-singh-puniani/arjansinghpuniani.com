"use client";

import { lazy, Suspense, useState } from "react";
import styles from "./exhibition.module.css";

const Atlas = lazy(async () => ({ default: (await import("../QaiFigureAtlas")).QaiFigureAtlas }));

export function Appendix() {
  const [loaded, setLoaded] = useState(false);
  return <details id="qai-atlas" className={styles.derivation} onToggle={(event) => {
    if (event.currentTarget.open) setLoaded(true);
  }}>
    <summary>Conceptual figure appendix</summary>
    {loaded && <div className="qai-case">
      <Suspense fallback={<p role="status">Loading figures…</p>}><Atlas /></Suspense>
    </div>}
  </details>;
}
