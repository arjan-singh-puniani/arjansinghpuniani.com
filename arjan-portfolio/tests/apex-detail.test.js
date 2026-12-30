import { catalog, gearPair } from "../public/pit-stop-lab/apex-models.js";
import { describe, it, expect } from "vitest";
import { Group, Box3 } from "../public/pit-stop-lab/vendor/three.module.js";
import { cornerModel, arrange } from "../public/pit-stop-lab/corner.js";
import { gearProfile } from "../public/pit-stop-lab/transmission.js";
import { powertrain, explodedView } from "../public/pit-stop-lab/assembly.js";

describe("sectional mechanical illustrations", () => {
  it("keeps a common shaft separation and phase speed for every pair", () => {
    for (let i = 0; i < 8; i++) {
      const { input, output, ratio } = gearPair(i);
      expect((input + output) * 0.0025).toBeCloseTo(0.11, 8);
      expect(input + output * ratio).toBeCloseTo(0, 9);
      for (const n of [input, output]) {
        const points = gearProfile(n, false).getPoints();
        const r = points.map((p) => p.length());
        expect(Math.max(...r)).toBeCloseTo(0.0025 * n + 0.0046, 8);
        expect(Math.min(...r)).toBeGreaterThan(0.025);
        expect(
          r.filter((v, j) => j && v > 0.0025 * n && r[j - 1] <= 0.0025 * n),
        ).toHaveLength(n);
      }
    }
  });
  it("keeps the rotor clear of pad pins and resets all twelve groups without drift", () => {
    const c = cornerModel();
    expect(c.children).toHaveLength(12);
    expect(c.children.map((g) => g.name)).toEqual(catalog.map((r) => r[0]));
    const positions = () => c.children.map((g) => g.position.toArray());
    const home = positions();
    arrange(c, 1);
    expect(new Set(positions().map(String)).size).toEqual(12);
    arrange(c, 0.55, true);
    arrange(c, 0);
    expect(
      positions()
        .flat()
        .every((n, i) => n === home.flat()[i]),
    ).toBe(true);
    for (const mesh of c.children[11].children) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getZ(i)) <= 18)
          expect(Math.hypot(p.getX(i), p.getY(i))).toBeGreaterThan(181);
      }
    }
  });
  it("moves gear pivots apart and returns the driveline to its home transforms", () => {
    const car = new Group();
    powertrain(car, true);
    const seek = explodedView(car, new Group());
    const gears = car.children.filter((o) => o.userData.pair === 7);
    const separation = () =>
      Math.max(...gears.map((o) => o.position.y)) -
      Math.min(...gears.map((o) => o.position.y));
    seek(0);
    expect(separation()).toBeCloseTo(0.11);
    seek(1);
    expect(separation()).toBeCloseTo(0.275);
    seek(0);
    expect(separation()).toBeCloseTo(0.11);
    for (const o of car.children)
      expect(new Box3().setFromObject(o).isEmpty()).toBe(false);
  });
});
