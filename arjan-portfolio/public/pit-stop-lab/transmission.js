import * as T from "./vendor/three.module.js";
import { buildEngine } from "./internals.js";

import { gearPair } from "./apex-models.js";
// Module 5 mm, pressure angle 25°. Sample each involute from the base
// circle (or root for larger wheels) to the tip. Straight root transitions
// omit the cutter trochoid. Relief holes are illustrative.
export function gearProfile(n, driven) {
  const pitch = 0.0025 * n,
    alpha = (25 * Math.PI) / 180,
    base = pitch * Math.cos(alpha);
  const root = pitch - 0.00565,
    tip = pitch + 0.0046,
    start = Math.max(root, base);
  function half(r) {
    const a = Math.acos(Math.min(1, base / r));
    return (
      (0.98 * Math.PI) / (2 * n) + Math.tan(alpha) - alpha - (Math.tan(a) - a)
    );
  }
  const points = [];
  const point = (r, a) =>
    points.push(new T.Vector2(r * Math.cos(a), r * Math.sin(a)));
  for (let j = 0; j < n; j++) {
    const center =
      (2 * Math.PI * j) / n +
      (driven ? -Math.PI / 2 + Math.PI / n : Math.PI / 2);
    if (root < base) point(root, center - half(base));
    for (let k = 0; k <= 5; k++) {
      const r = start + ((tip - start) * k) / 5;
      point(r, center - half(r));
    }
    point(tip, center);
    for (let k = 5; k >= 0; k--) {
      const r = start + ((tip - start) * k) / 5;
      point(r, center + half(r));
    }
    if (root < base) point(root, center + half(base));
    point(root, center + Math.PI / n);
  }
  const outline = new T.Shape(points);
  const hole = (x, y, r) =>
    outline.holes.push(new T.Path().absarc(x, y, r, 0, Math.PI * 2, true));
  hole(0, 0, 0.025);
  if (root > 0.041)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4,
        d = (root + 0.027) / 2;
      hole(
        d * Math.cos(a),
        d * Math.sin(a),
        Math.min(d * 0.26, (root - 0.032) * 0.42),
      );
    }
  return outline;
}
export function driveline(car, add, offset) {
  const bright = 0xc1c7c8,
    casework = 0x3a4249,
    brass = 0xc18f54,
    dark = 0x343a40;
  const shaft = (color, x, y, z, r, w, n = 32) =>
    add(
      new T.CylinderGeometry(r, r, w, n).rotateX(Math.PI / 2),
      color,
      x,
      y,
      z,
    );
  const block = (color, x, y, z, w, h, d) =>
    add(new T.BoxGeometry(w, h, d), color, x, y, z);
  const bore = (color, x, y, z, ri, ro, w) => {
    const h = w / 2;
    add(
      new T.LatheGeometry(
        [
          [ri, -h],
          [ro - 0.002, -h],
          [ro, 0.002 - h],
          [ro, h - 0.002],
          [ro - 0.002, h],
          [ri, h],
          [ri, -h],
        ].map((p) => new T.Vector2(...p)),
        40,
      ).rotateX(Math.PI / 2),
      color,
      x,
      y,
      z,
    );
  };
  const engine = buildEngine();
  engine.root.position.set(0, 0.245, 0.84);
  engine.seek(26, 0.36);
  engine.root.traverse((o) => {
    if (o.isMesh) {
      o.name = "Powertrain_crank";
      o.userData.internal = true;
    }
  });
  car.add(engine.root);
  offset([0, 0, 0]);
  block(dark, 0, 0.113, 0.84, 0.23, 0.043, 0.46);
  for (let i = 0; i < 14; i++)
    block(casework, 0, 0.088, 0.645 + i * 0.03, 0.21, 0.012, 0.011);
  for (const s of [-1, 1]) {
    block(casework, 0.105 * s, 0.15, 0.84, 0.024, 0.04, 0.46);
    for (let i = 0; i < 10; i++)
      add(
        new T.CylinderGeometry(0.009, 0.009, 0.012, 6),
        bright,
        s * 0.105,
        0.176,
        0.64 + i * 0.044,
      );
    offset([s * 0.19, 0.29, 0], 14);
    for (const x of [0.128, 0.215]) {
      shaft(casework, s * x, 0.49, 0.84, 0.012, 0.414);
      shaft(brass, s * x, 0.49, 0.62, 0.041, 0.019);
      shaft(dark, s * x, 0.49, 0.606, 0.03, 0.01);
      shaft(bright, s * x, 0.49, 0.598, 0.012, 0.011, 6);
      for (let i = 0; i < 3; i++) {
        const z = 0.84 + (i - 1) * 0.108 + s * 0.011;
        for (const pair of [-1, 1]) {
          const f = z + pair * 0.021;
          shaft(bright, s * x, 0.493, f, 0.02, 0.016);
          add(
            new T.CylinderGeometry(0.004, 0.004, 0.093, 12),
            bright,
            s * x,
            0.419,
            f,
          );
          add(
            new T.CylinderGeometry(0.014, 0.017, 0.007, 20),
            casework,
            s * x,
            0.37,
            f,
          );
          const points = Array.from(
            { length: 49 },
            (_, j) =>
              new T.Vector3(
                0.011 * Math.sin((j * Math.PI) / 4),
                j * 0.001,
                0.011 * Math.cos((j * Math.PI) / 4),
              ),
          );
          add(
            new T.TubeGeometry(
              new T.CatmullRomCurve3(points),
              48,
              0.0022,
              5,
              false,
            ),
            brass,
            s * x,
            0.41,
            f,
          );
          add(
            new T.CylinderGeometry(0.014, 0.014, 0.006, 16),
            bright,
            s * x,
            0.46,
            f,
          );
        }
      }
      for (let j = 0; j < 4; j++) {
        const z = 0.678 + j * 0.108 + s * 0.011;
        bore(bright, s * x, 0.49, z, 0.012, 0.023, 0.014);
        block(casework, s * x, 0.462, z, 0.042, 0.023, 0.014);
      }
    }
    offset([s * 0.19, 0.405, 0], 14);
    block(dark, s * 0.17, 0.523, 0.84, 0.157, 0.035, 0.456);
    block(0xd4400c, s * 0.17, 0.543, 0.84, 0.067, 0.008, 0.42);
    for (const k of [-1, 1])
      for (let i = 0; i < 7; i++)
        add(
          new T.CylinderGeometry(0.008, 0.008, 0.012, 6),
          bright,
          s * (0.17 + k * 0.06),
          0.547,
          0.64 + i * 0.066,
        );
    offset([0, 0, 0]);
  }
  // Clutch plates, splined input hub and two separated shaft axes.
  offset([0, 0, 0.059], 13);
  bore(casework, 0, 0.245, 1.092, 0.027, 0.108, 0.036);
  for (let j = 0; j < 7; j++)
    bore(
      j % 2 ? bright : dark,
      0,
      0.245,
      1.12 + j * 0.014,
      0.039,
      0.098,
      0.009,
    );
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5;
    shaft(
      brass,
      0.098 * Math.cos(a),
      0.245 + 0.098 * Math.sin(a),
      1.09,
      0.007,
      0.05,
      6,
    );
  }
  for (let k = 0; k < 2; k++) {
    const y = 0.245 + k * 0.11;
    offset([0, k * 0.165, 0.24], 13);
    shaft(casework, 0, y, 1.423, 0.024, 0.512);
    for (const z of [1.211, 1.632]) {
      bore(bright, 0, y, z, 0.024, 0.044, 0.026);
      bore(dark, 0, y, z, 0.029, 0.039, 0.029);
    }
    for (let i = 0; i < 8; i++) {
      offset([0, k * 0.165, 0.24], 13, i);
      const { input, output } = gearPair(i);
      const n = k ? output : input,
        z = 1.262 + i * 0.046;
      const gear = new T.ExtrudeGeometry(gearProfile(n, k), {
        depth: 0.022,
        curveSegments: 12,
        bevelSegments: 1,
        bevelThickness: 0.0005,
        bevelSize: 0.00025,
      });
      add(gear, bright, 0, y, z - 0.011);
      bore(brass, 0, y, z, 0.024, 0.025, 0.032);
      if (n >= 17) bore(brass, 0, y, z, 0.025, 0.03, 0.026);
      if (i % 2 === 0) {
        bore(casework, 0, y, z + 0.023, 0.024, 0.033, 0.011);
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3;
          add(
            new T.BoxGeometry(0.008, 0.008, 0.013),
            brass,
            0.033 * Math.cos(a),
            y + 0.033 * Math.sin(a),
            z + 0.023,
            a,
          );
        }
      }
    }
  }
}
