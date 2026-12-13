import { projectTubulin, PROTOFILAMENTS, TAU } from "@/lib/conscious-inference";
import styles from "./exhibition.module.css";

export function LatticeDrawing({ orbit = 0, tilt = 24, zoom = 1 }: { orbit?: number; tilt?: number; zoom?: number }) {
  const units = projectTubulin(orbit, tilt);
  return <svg className={`${styles.chart} ${styles.latticeDrawing}`} viewBox="0 0 480 245" role="img" aria-label="Approximate three-dimensional schematic of a hollow microtubule with 13 staggered protofilaments made of repeating alpha and beta tubulin subunits.">
    <svg x="0" y="0" width="365" height="214" viewBox="0 0 365 214" aria-hidden="true">
      <g transform={`translate(183 107) scale(${zoom})`}>
        {units.map(({ index, x, y, depth, subunit, filament }) => <ellipse key={index}
          data-tone={subunit % 2 === 0 ? "teal" : "amber"}
          className={styles.tubulin}
          opacity={Math.max(.36, Math.min(1, .73 + depth * .016))}
          cx={x * 7} cy={y * 7} rx="14.5" ry="13.5"
          data-filament={filament === 3 ? "highlighted" : undefined}
        />)}
      </g>
    </svg>
    <line x1="367" x2="367" y1="48" y2="179" className={styles.gridline} />
    {Array.from({ length: PROTOFILAMENTS }, (_, i) => {
      const angle = i * TAU / PROTOFILAMENTS;
      return <circle key={i} cx={420 + 33 * Math.cos(angle)} cy={106 + 33 * Math.sin(angle)}
        r="5" data-tone="slate" className={styles.tubulin} />;
    })}
    <text x="420" y="173" textAnchor="middle">End view</text>
    <text x="183" y="237" textAnchor="middle">13 protofilaments</text>
  </svg>;
}
