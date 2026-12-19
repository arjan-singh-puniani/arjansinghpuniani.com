import runs from "@/content/thermal.json";
import styles from "./ThermalComparison.module.css";

const reference = runs[0];
const restricted = runs[runs.length - 1];
const x = (seconds: number) => 54 + seconds * 448 / reference.duration;
const y = (temperature: number) => 216 - (temperature - 37) * 160;
const difference = (a: number, b: number) => (b - a).toFixed(2);

export function ThermalComparison() {
  return <>
    <figure className={styles.figure}>
      <figcaption>Simulated hot-side temperature (°C)</figcaption>
      <svg viewBox="0 0 600 270" role="img" aria-labelledby="heat-plot-title heat-plot-desc">
        <title id="heat-plot-title">{`Hot-side temperature over ${reference.duration} seconds`}</title>
        <desc id="heat-plot-desc">Both curves start at 37 °C. With higher resistance the peak rises and the hot side cools more slowly. The table gives the extrema for all four runs.</desc>
        {[37, 37.25, 37.5, 37.75, 38].map(temp => <g key={temp}>
          <text x="45" y={y(temp) + 6} textAnchor="end">{temp}</text>
          <line x1="54" x2="502" y1={y(temp)} y2={y(temp)} stroke="#bacacf" />
        </g>)}
        {[0, 30, 60, 90, 120].map(t => <text key={t} x={x(t)} y="249" textAnchor="middle">{t} s</text>)}
        {[reference, restricted].map((run, index) => <g key={run.resistance} color={index ? "#934325" : "#094c75"}>
          <polyline points={run.trace.map((v, t) => `${x(t)},${y(v).toFixed(2)}`).join(" ")}
            fill="none" stroke="currentColor" strokeWidth="3.5" strokeDasharray={index ? "9 4" : undefined}/>
          <text x="512" y={y(run.trace[run.duration]) + 5} fill="currentColor" fontWeight="700">{run.resistance} K/W</text>
        </g>)}
      </svg>
      <p>One point per second. The table uses the full simulation at 0.01-second steps.</p>
    </figure>
    <table className="thermal-comparison">
      <caption>Same synthetic event and {reference.limit} A current limit across all runs</caption>
      <thead><tr><th scope="col">Heat rejection resistance</th><th scope="col">Minimum tissue temperature</th><th scope="col">Peak hot-side temperature</th></tr></thead>
      <tbody>{runs.map(run => <tr key={run.resistance}><th scope="row">{run.resistance} K/W</th><td>{run.minimum.toFixed(2)} °C</td><td>{run.peak.toFixed(2)} °C</td></tr>)}</tbody>
    </table>
    <p>Increasing resistance from {reference.resistance} to {restricted.resistance} K/W raised the hot-side peak by {difference(reference.peak, restricted.peak)} °C. The tissue minimum rose by only {difference(reference.minimum, restricted.minimum)} °C. Looking at the cold side alone would miss most of that change.</p>
    <p>To reproduce the two curves in the lab, compare “Event-triggered actuation” and “Limited heat rejection” at their default settings.</p>
    <a className="text-link" href="/seizefreeze-lab/comparison.csv" download>Download all four runs at 20 Hz (CSV)</a>
  </>;
}
