import { describe, it, expect } from "vitest";
import fs from "node:fs";
import {
  aero,
  gravity,
  occupant,
  dynamics,
  acceleration,
} from "../public/pit-stop-lab/apex-models.js";
import { prepareTelemetry } from "../public/pit-stop-lab/pit-wall.js";
const settings = { speed: 36, density: 1.2, angle: 8, height: 25 };
describe("APEX lab", () => {
  it("converts km/h and uses quadratic load, cubic drag power", () => {
    const low = aero(settings),
      high = aero({ ...settings, speed: 72 });
    expect(low.q).toBeCloseTo(60);
    expect(high.load).toBeCloseTo(4 * low.load);
    expect(high.power).toBeCloseTo(low.power * 8);
    expect(aero({ ...settings, height: 60 }).floor).toBeLessThan(low.floor);
    expect(aero({ ...settings, speed: 0 }).load).toBe(0);
  });
  it("conserves vertical weight at the extremes of the sliders", () => {
    for (const braking of [0, 1.4])
      for (const lateral of [0, 1.4]) {
        const d = dynamics({ braking, lateral, speed: 36, radius: 12 });
        expect(d.wheels.reduce((a, b) => a + b)).toBeCloseTo(800 * gravity);
        expect(Math.min(...d.wheels)).toBeGreaterThan(0);
        expect(d.inner).toBeGreaterThan(d.outer);
        expect(d.energy).toBeCloseTo(40);
      }
  });
  it("combines orthogonal accelerations and converts milliseconds", () => {
    const r = occupant({
      braking: 3,
      lateral: 4,
      mass: 6,
      delay: 300,
      speed: 72,
    });
    expect(r.force).toBeCloseTo(30 * gravity);
    expect(r.distance).toBeCloseTo(6);
  });
  it("uses actual time intervals and rejects missing speed intervals", () => {
    const driver = {
      samples: [0, 0.3, 0.85, 3].map((time) => ({ speed: 36 * time, time })),
    };
    expect(acceleration(driver, 0.2)).toBeCloseTo(10);
    expect(acceleration(driver, 2)).toBeNull();
    const [a] = prepareTelemetry(
      JSON.parse(
        fs.readFileSync("public/pit-stop-lab/data/telemetry-bahrain-2024.json"),
      ),
    );
    expect(acceleration(a, 22.981)).toBeCloseTo(-17.36, 1);
  });
  it("retains all four independent wheel and brake pivots", () => {
    const bytes = fs.readFileSync("public/pit-stop-lab/assets/apex-01.glb");
    const g = JSON.parse(
      bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
    );
    for (const key of ["FL", "FR", "RL", "RR"]) {
      const wheel = g.nodes.find((n) => n.name === "Wheel_" + key);
      expect(wheel.translation[2]).toBeCloseTo(
        key.startsWith("F") ? -1.65 : 1.65,
      );
      expect(
        g.nodes.find((n) => n.name === "Brake_" + key).children.length,
      ).toBeGreaterThan(2);
    }
  });
});

import { simulate, snapshot } from "../public/pit-stop-lab/simulation.js";
import { operations } from "../public/pit-stop-lab/operations.js";
it("resets the film clock when the second stacked car stops", () => {
  const sim = simulate({ scenario: "stack" });
  for (const stop of sim.stops) {
    const t = stop.stopAt + 0.125;
    expect(operations(sim, snapshot(sim, t)).stationaryElapsed).toBeCloseTo(
      0.125,
    );
  }
});
it("conserves energy in the ideal four-disc heat model", () => {
  const r = dynamics({ speed: 180, braking: 1, lateral: 0, radius: 20 });
  expect(r.rise * 4 * 1.5 * 800).toBeCloseTo(r.energy * 1000);
});
