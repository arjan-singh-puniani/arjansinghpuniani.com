"use client";

import { useEffect, useState } from "react";

export function CitationButton({ citation, title }: { citation: string; title: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(citation);
      setState("copied");
    } catch {
      setState("manual");
    }
  }

  return <>
    <button className="copy-button" type="button" onClick={copy}>
      Copy citation<span className="sr-only"> for {title}</span>
    </button>
    <span role="status">{state === "copied" ? " Copied" : state === "manual" ? " Select and copy the citation below." : ""}</span>
    {state === "manual" && <textarea aria-label={`Citation for ${title}`} readOnly rows={5}
      style={{ display: "block", width: "100%", marginTop: "1rem", fontSize: "1rem" }}
      onFocus={event => event.currentTarget.select()} value={citation} />}
  </>;
}
