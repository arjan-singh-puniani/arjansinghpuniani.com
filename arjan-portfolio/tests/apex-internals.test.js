import { it, expect } from "vitest";
import * as T from "../public/pit-stop-lab/vendor/three.module.js";
import { linkage, buildEngine } from "../public/pit-stop-lab/internals.js";
import { coveralls } from "../public/pit-stop-lab/uniforms.js";
import { frontStructure } from "../public/pit-stop-lab/assembly.js";
it("keeps the rod, crank radius and bore axes constrained through a complete revolution", () => {
  let worst = 0;
  for (let i = 0; i < 3; i++)
    for (const side of [-1, 1])
      for (let a = 0; a <= 360; a++) {
        const { x, y, px, py, rod, travel } = linkage(a, i, side);
        worst = Math.max(
          worst,
          Math.abs(Math.hypot(x, y) - 0.024),
          Math.abs(px - side * py),
          Math.abs(x - 0.105 * Math.sin(rod) - px),
          Math.abs(y + 0.105 * Math.cos(rod) - py),
          -travel,
          travel - 0.048,
        );
      }
  expect(worst).toBeLessThan(1e-10);
  expect(linkage(0).travel).toBeCloseTo(0, 10);
  expect(linkage(180).travel).toBeCloseTo(0.048, 10);
});
it("keeps the engine clear of the floor at full separation and reassembles exactly", () => {
  const engine = buildEngine();
  const bounds = () => new T.Box3().setFromObject(engine.root, true);
  const before = bounds();
  for (const a of [0, 30, 135, 270, 325]) {
    engine.seek(a, 1);
    expect(bounds().min.y).toBeGreaterThan(0);
  }
  engine.seek(0, 0);
  expect(bounds()).toEqual(before);
});
it("spans the front suspension pickups from nose to bulkhead", () => {
  const car = new T.Group();
  frontStructure(car);
  const bounds = new T.Box3().setFromObject(car);
  expect(bounds.min.z).toBeLessThan(-2.25);
  expect(bounds.max.z).toBeGreaterThan(-0.61);
  expect(car.children.length).toBe(4);
});
it("produces finite continuous sleeves in straight and deeply flexed poses with repeatable bends", () => {
  const fabric = coveralls(
    new T.Group(),
    0xffffff,
    new T.MeshStandardMaterial(),
  );
  const a = new T.Vector3(0, 0, 0),
    b = new T.Vector3(0, 0.31, 0);
  function seek(c) {
    for (let i = 0; i < 4; i++) fabric.set(i, a, b, c);
    fabric.update();
    const { position, normal } = fabric.mesh.geometry.attributes;
    expect(normal.array.every(Number.isFinite)).toBe(true);
    expect(position.array.every(Number.isFinite)).toBe(true);
    return position.array.slice();
  }
  const start = seek(new T.Vector3(0, 0.61, 0));
  expect(seek(new T.Vector3(0.01, 0.01, 0))).not.toEqual(start);
  expect(seek(new T.Vector3(0, 0.61, 0))).toEqual(start);
});
