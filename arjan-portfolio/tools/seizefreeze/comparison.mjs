import { readFileSync, writeFileSync } from "node:fs";
import { simulate } from "../../public/seizefreeze-lab/model.js";

// Keep the presentation and the downloadable record tied to one solver run.
const rows = ["resistance_K_per_W,time_s,minimum_tissue_C,hot_side_C,current_A,electrical_energy_J"];
const runs = [8, 16, 32, 64].map(rejectionResistance => {
  const { frames, summary, params } = simulate({ scenario: "event", rejectionResistance });
  const refined = simulate({ scenario: "event", rejectionResistance, dt: 0.0025, dz: 0.00025 });
  const trace = [];
  for (const frame of frames) {
    if (Math.abs(frame.t - Math.round(frame.t)) < 1e-6) trace.push(Number(frame.Th.toFixed(5)));
    rows.push([rejectionResistance, frame.t.toFixed(2), ...[Math.min(...frame.tissue), frame.Th, frame.current, frame.energy].map(v => v.toFixed(6))].join(","));
  }
  return {
    resistance: rejectionResistance, limit: params.currentLimit, duration: params.duration,
    minimum: summary.minTissue, peak: summary.maxHot, trace,
    refined: { minimum: refined.summary.minTissue, peak: refined.summary.maxHot },
  };
});

for (const [path, contents] of [
  ["src/content/thermal.json", JSON.stringify(runs, null, 2) + "\n"],
  ["public/seizefreeze-lab/comparison.csv", rows.join("\n") + "\n"],
]) {
  if (process.argv.includes("--write")) writeFileSync(path, contents);
  else if (contents !== readFileSync(path, "utf8")) throw Error(`Rebuild ${path} with npm run thermal:update`);
}
console.log(`Verified ${runs.length} simulations and ${rows.length - 1} samples`);
