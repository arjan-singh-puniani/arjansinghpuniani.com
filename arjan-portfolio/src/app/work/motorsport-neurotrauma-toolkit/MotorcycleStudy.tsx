"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./neurotrauma.module.css";

export function MotorcycleStudy() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow || !event.data || typeof event.data !== "object") return;
      if (event.data.type === "motorcycle-height" && Number.isFinite(event.data.height)) setHeight(Math.max(600,Math.min(5000,event.data.height)));
      if (event.data.type === "motorcycle-scroll" && Number.isFinite(event.data.top) && event.data.top >= 0 && event.data.top <= 5000) {
        const top = frame.current?.getBoundingClientRect().top;
        if (top !== undefined) window.scrollTo({ top: window.scrollY + top + event.data.top - 88, behavior: "instant" });
      }
    }
    window.addEventListener("message",receive);
    return () => window.removeEventListener("message",receive);
  },[]);
  return <div className={styles.motorcycleStudy}>
    <iframe ref={frame} title="Interactive motorcycle deformation and fictional medical handoff" src="/motorcycle-mechanism-lab/index.html?embed=1" style={height ? { height } : undefined} allow="clipboard-write"/>
    <p className={styles.studyFallback}><a href="/motorcycle-mechanism-lab/index.html">Open the motorcycle study full screen</a> · Local 3D model and static fallback. Model by Jacobdesigns · CC BY 4.0.</p>
  </div>;
}
