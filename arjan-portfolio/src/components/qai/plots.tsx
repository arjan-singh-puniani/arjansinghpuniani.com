import { combineGaussianCues, gaussianDensity, type Gaussian } from "@/lib/conscious-inference";
import styles from "./exhibition.module.css";

type PlotSeries = { key: string; tone: "slate" | "amber" | "teal"; dashed?: boolean; fill?: boolean; y: (x: number) => number };
const frame = { width: 480, height: 258, left: 53, right: 457, top: 36, bottom: 207 };

export function CurvePlot({ label, xLabel, yLabel, xTicks, yTicks, series, domain, yMax }: {
  label: string;
  xLabel: string;
  yLabel: string;
  xTicks: number[];
  yTicks: number[];
  series: PlotSeries[];
  domain: [number, number];
  yMax: number;
}) {
  const x = (value: number) => frame.left + (value - domain[0]) / (domain[1] - domain[0]) * (frame.right - frame.left);
  const y = (value: number) => frame.bottom - value / yMax * (frame.bottom - frame.top);
  return <svg className={styles.chart} viewBox={`0 0 ${frame.width} ${frame.height}`} role="img" aria-label={label}>
    <text x={frame.left} y="20">{yLabel}</text>
    {yTicks.map((tick) => <g key={tick}>
      <line x1={frame.left} x2={frame.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.axis : styles.gridline} />
      <text x={frame.left - 8} y={y(tick) + 5} textAnchor="end">{tick}</text>
    </g>)}
    {xTicks.map((tick) => <g key={tick}>
      <line x1={x(tick)} x2={x(tick)} y1={frame.bottom} y2={frame.bottom + 5} className={styles.axis} />
      <text x={x(tick)} y={frame.bottom + 21} textAnchor="middle">{String(tick).replace("-", "−")}</text>
    </g>)}
    <text x={frame.right} y="251" textAnchor="end">{xLabel}</text>
    {series.map(({ key, tone, dashed, fill, y: evaluate }) => {
      const d = Array.from({ length: 161 }, (_, i) => {
        const value = domain[0] + i / 160 * (domain[1] - domain[0]);
        return `${i === 0 ? "M" : "L"}${x(value).toFixed(2)} ${y(evaluate(value)).toFixed(2)}`;
      }).join(" ");
      return <g key={key} data-tone={tone}>
        {fill && <path className={styles.area} d={`${d} L${frame.right} ${frame.bottom} H${frame.left} Z`} />}
        <path className={styles.curve} data-dashed={dashed} d={d} />
      </g>;
    })}
  </svg>;
}

export function GaussianPlot({ curves, label, preview = false }: {
  curves: { key: string; tone: PlotSeries["tone"]; distribution: Gaussian; dashed?: boolean }[];
  label: string;
  preview?: boolean;
}) {
  return <CurvePlot
    label={label}
    xLabel="Stimulus (arbitrary units)"
    yLabel="Density"
    xTicks={preview ? [0, 25, 50, 75, 100] : [-50, 0, 50, 100, 150]}
    yTicks={preview ? [0, .01, .02, .03, .04] : [0, .04, .08, .12]}
    domain={preview ? [-10, 115] : [-60, 160]}
    yMax={preview ? .045 : .14}
    series={curves.map(({ distribution, ...curve }) => ({ ...curve, fill: true, y: (x) => gaussianDensity(x, distribution) }))}
  />;
}

export function Legend({ items }: { items: { label: string; tone: PlotSeries["tone"]; dashed?: boolean }[] }) {
  return <ul className={styles.legend} aria-label="Figure legend">
    {items.map(({ label, tone, dashed }) => <li key={label}>
      <span data-tone={tone} data-dashed={dashed} aria-hidden="true" />{label}
    </li>)}
  </ul>;
}

export const cueA = { mean: 35, sd: 12 };
export const cueB = { mean: 65, sd: 18 };

export function CuePlot({ a = cueA, b = cueB, preview = false }: { a?: Gaussian; b?: Gaussian; preview?: boolean }) {
  return <>
    <Legend items={[
      { tone: "slate", label: "Cue A likelihood", dashed: true },
      { tone: "amber", label: "Cue B likelihood", dashed: true },
      { tone: "teal", label: "Posterior" },
    ]} />
    <GaussianPlot label="Cue likelihoods and posterior on a shared density scale" preview={preview} curves={[
      { key: "a", distribution: a, tone: "slate", dashed: true },
      { key: "b", distribution: b, tone: "amber", dashed: true },
      { key: "p", distribution: combineGaussianCues(a, b), tone: "teal" },
    ]} />
  </>;
}
