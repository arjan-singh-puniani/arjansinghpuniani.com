import { readFileSync } from "node:fs";
import { DEMO_ENDPOINTS, DEMO_RECORD, DEMO_REVISED_B } from "@/lib/reasonos/demo";
import styles from "@/app/home.module.css";

export function IntervalFigure() {
  const [first, last] = DEMO_ENDPOINTS;
  const start = first - 110;
  const rows = readFileSync(`public/reasonos/review/reference-${DEMO_RECORD}.csv`, "utf8")
    .trim().split("\n").slice(1).map(row => row.split(","));
  const elapsed = (sample: number) => Number(rows[sample][0]) - Number(rows[first][0]);
  const x = (sample: number) => sample - start;
  const y = (sample: number) => Math.round(250 - Number(rows[sample][2]) * 155);
  const trace = rows.slice(start, start + 640).map((_, i) => `${i},${y(i + start)}`).join(" ");
  return <figure className={styles.trace}>
    <svg viewBox="0 0 640 336" role="img" aria-label={`Lead II. The R peaks are ${elapsed(last)} milliseconds apart. The revised endpoint falls before the second peak.`}>
      <defs><pattern id="strip-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M0 20V0H20" fill="none" stroke="#355650" />
      </pattern></defs>
      <rect width="640" height="336" fill="url(#strip-grid)" />
      <path d={`M${x(first)} 250V52H${x(last)}V250`} stroke="#acdfcf" strokeDasharray="5 5" fill="none" />
      <polyline points={trace} fill="none" stroke="#edfff5" strokeWidth="2.6" strokeLinejoin="round"/>
      {[first,last].map(i => <circle key={i} cx={x(i)} cy={y(i)} r="6" fill="#acdfcf"/>)}
      <g fill="#ffd199">
        <path d={`M${x(DEMO_REVISED_B)} 94V288`} stroke="currentColor" color="#ffd199" strokeWidth="2" />
        <circle cx={x(DEMO_REVISED_B)} cy={y(DEMO_REVISED_B)} r="7" />
        <text x="320" y="38" textAnchor="middle" fontSize="26" fill="#edfff5">Peak to peak · {elapsed(last)} ms</text>
        <text x={x(DEMO_REVISED_B)} y="315" textAnchor="end" fontSize="26">Revised · {elapsed(DEMO_REVISED_B)} ms</text>
      </g>
    </svg>
    <figcaption>Lead II · Adapted from Wagner et al., <a href="https://physionet.org/content/ptb-xl/1.0.3/">PTB-XL 1.0.3</a>, record {DEMO_RECORD} (<a href="/ecg-reference/ptb-xl-1.0.3/LICENSE.txt">CC BY 4.0</a>).</figcaption>
  </figure>;
}
