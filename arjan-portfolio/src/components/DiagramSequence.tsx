"use client";

import { useState } from "react";

export function DiagramSequence({ label, steps }: { label: string; steps: readonly (readonly [string, string])[] }) {
  const [selected, setSelected] = useState(0);

  return <figure className="diagram-sequence" aria-label={label}>
    <ol>
      {steps.map(([title], index) => <li key={title}>
        <button type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
          <span aria-hidden="true">{index + 1}</span>
          {title}
        </button>
      </li>)}
    </ol>
    <figcaption aria-live="polite"><strong>{steps[selected][0]}</strong><p>{steps[selected][1]}</p></figcaption>
  </figure>;
}
