import { describe, expect, it } from "vitest";
import * as T from "../public/pit-stop-lab/vendor/three.module.js";
import { installation, packets } from "../public/pit-stop-lab/installation.js";
import {
  parts,
  joints,
  manifest,
  hardwareIndex,
  systems,
} from "../public/pit-stop-lab/systems.js";
import { readFileSync } from "node:fs";
function valid(box) {
  return (
    !box.isEmpty() &&
    [...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite)
  );
}
function fixture() {
  const scene = new T.Scene(),
    car = new T.Group(),
    study = installation(scene, car);
  scene.updateMatrixWorld(true);
  return { study, scene };
}
describe("APEX sectional assembly", () => {
  it("exports every record with a unique identity, datum, valid reference and normalised axis", () => {
    const m = JSON.parse(JSON.stringify(manifest()));
    expect(m.joints).toEqual(joints);
    expect(m.parts.length).toBe(46);
    expect(new Set(joints.map((j) => j.id)).size).toBe(668);
    expect(new Set(joints.map((j) => j.p.join())).size).toBe(joints.length);
    const counts = {};
    const glb = readFileSync("public/pit-stop-lab/assets/apex-01.glb");
    const names = new Set(
      JSON.parse(
        glb.subarray(20, 20 + glb.readUInt32LE(12)).toString(),
      ).nodes.map((n) => n.name),
    );
    for (const j of joints) {
      expect(Math.hypot(...j.a)).toBeCloseTo(1);
      expect(j.length > 0 && j.d > 0 && j.p.every(Number.isFinite)).toBe(true);
      if (j.mount) expect(names.has(j.mount), j.mount).toBe(true);
      if (j.part !== undefined)
        expect(systems[parts[j.part].section][0]).toBe(j.system);
      counts[j.source] = (counts[j.source] ?? 0) + 1;
    }
    expect(counts).toEqual({
      installation: 142,
      attachment: 72,
      GLB: 64,
      "front structure": 44,
      driveline: 70,
      corner: 128,
      terminal: 148,
    });
  });
  it("matches worker and synchronous buffers and rejects nonfinite normals, invalid triangle indices or missing materials", () => {
    const all = packets().sort((a, b) => a.id - b.id);
    const split = [
      ...packets(parts.filter((p) => p.section < 2)),
      ...packets(parts.filter((p) => p.section >= 2)),
    ].sort((a, b) => a.id - b.id);
    expect(new Set(all.map((g) => g.id)).size).toBe(parts.length);
    expect(split.length).toBe(all.length);
    all.forEach(({ position, normal, index, color }, i) => {
      expect(
        position.length === normal.length &&
          position.length === color.length &&
          position.length > 0,
      ).toBe(true);
      for (const a of [position, normal, color])
        expect(a.every(Number.isFinite)).toBe(true);
      expect(
        index.every((v) => v < position.length / 3) && index.length % 3 === 0,
      ).toBe(true);
      for (const key of ["position", "normal", "index", "color"])
        expect(
          Buffer.from(all[i][key].buffer).equals(
            Buffer.from(split[i][key].buffer),
          ),
        ).toBe(true);
    });
  });
  it("locates and separates every joint, without retaining old detail meshes", () => {
    const { study, scene } = fixture();
    for (const [item, j] of joints.entries()) {
      const state = { section: hardwareIndex, item, only: true };
      for (const t of [0, 0.5, 1])
        expect(valid(study.show({ ...state, t })), j.id).toBe(true);
    }
    study.clear();
    expect(
      scene.children
        .flatMap((o) => o.children)
        .filter((o) => /^[JT]\d/.test(o.name)),
    ).toHaveLength(0);
    study.dispose();
  }, 20000);
  it("frames every system, isolated component and connector path and returns to the same envelope", () => {
    const { study } = fixture();
    let routes = 0;
    for (const p of parts) {
      const state = { section: p.section, item: p.id, only: true, t: 0 };
      const closed = study.show(state);
      expect(valid(closed), p.name).toBe(true);
      expect(valid(study.show({ ...state, t: 1 }))).toBe(true);
      expect(study.show(state).equals(closed)).toBe(true);
      for (const route of p.routes) {
        expect(
          route.points.length >= 2 &&
            route.from !== route.to &&
            route.radius > 0,
        ).toBe(true);
        expect(valid(study.show({ ...state, route }))).toBe(true);
        routes++;
      }
    }
    expect(routes).toBe(74);
    study.clear();
    study.dispose();
  });
});
