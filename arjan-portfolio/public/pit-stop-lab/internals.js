import * as T from "./vendor/three.module.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
// Illustrative 90 degree V6, dimensions in metres. +Z is the crank axis.
// Angle zero places the first right-hand pin at top dead centre.
const r = 0.024,
  l = 0.105,
  pitch = 0.108,
  turn = 2 * Math.PI;
export function linkage(degrees, throwIndex = 0, side = 1) {
  const a = (degrees * Math.PI) / 180 + (throwIndex * turn) / 3 + Math.PI / 4;
  const x = r * Math.sin(a),
    y = r * Math.cos(a);
  const b = (side * Math.PI) / 4,
    along = x * Math.sin(b) + y * Math.cos(b);
  const reach = along + Math.sqrt(l * l - r * r + along * along);
  const px = reach * Math.sin(b),
    py = reach * Math.cos(b);
  return {
    x,
    y,
    px,
    py,
    rod: -Math.atan2(px - x, py - y),
    travel: r + l - reach,
  };
}
const silver = 0xb0bac0,
  charcoal = 0x29303a,
  brass = 0xb67b3e,
  verm = 0xeb4311;
const V = (...a) => new T.Vector3(...a);
function barrel(radius, length, x, y, z, angle = 0, sides = 32) {
  return new T.CylinderGeometry(radius, radius, length, sides)
    .rotateX(angle)
    .translate(x, y, z);
}
function ring(radius, thickness, y) {
  return new T.TorusGeometry(radius, thickness, 6, 36)
    .rotateX(Math.PI / 2)
    .translate(0, y, 0);
}
function box(w, h, d, x, y, z) {
  return new T.BoxGeometry(w, h, d).translate(x, y, z);
}
function build(parts) {
  const group = new T.Group();
  for (const [color, items] of parts) {
    const geometry = mergeGeometries(items);
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        color,
        metalness: color === verm ? 0.35 : 0.84,
        roughness: color === charcoal ? 0.41 : 0.29,
        side: T.DoubleSide,
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    items.forEach((item) => item.dispose());
  }
  return group;
}
function crankshaft() {
  const pins = [],
    webs = [],
    trim = [];
  for (let j = 0; j < 3; j++) {
    const { x, y } = linkage(0, j),
      z = (j - 1) * pitch;
    pins.push(barrel(0.014, 0.054, x, y, z, Math.PI / 2));
    for (const s of [-1, 1]) {
      const depth = z + s * 0.03;
      webs.push(
        barrel(0.021, 0.012, x, y, depth, Math.PI / 2),
        barrel(0.029, 0.012, -x * 0.44, -y * 0.44, depth, Math.PI / 2),
      );
      trim.push(barrel(0.007, 0.014, x, y, depth, Math.PI / 2));
    }
  }
  for (let j = 0; j <= 3; j++)
    pins.push(barrel(0.02, 0.038, 0, 0, (j - 1.5) * pitch, Math.PI / 2));
  // Toothed starter ring, flywheel bosses and retaining bolts.
  webs.push(barrel(0.072, 0.014, 0, 0, 0.185, Math.PI / 2, 64));
  pins.push(
    barrel(0.067, 0.004, 0, 0, 0.194, Math.PI / 2, 64),
    barrel(0.027, 0.013, 0, 0, 0.2, Math.PI / 2),
  );
  for (let i = 0; i < 64; i++) {
    const a = (turn * i) / 64;
    pins.push(box(0.0036, 0.006, 0.012, 0, 0.074, 0.185).rotateZ(a));
    if (i % 8 === 0) {
      webs.push(
        barrel(
          0.011,
          0.004,
          0.049 * Math.sin(a),
          0.049 * Math.cos(a),
          0.197,
          Math.PI / 2,
        ),
      );
      trim.push(
        barrel(
          0.004,
          0.005,
          0.021 * Math.sin(a),
          0.021 * Math.cos(a),
          0.208,
          Math.PI / 2,
          6,
        ),
      );
    }
  }
  return build([
    [charcoal, webs],
    [silver, pins],
    [brass, trim],
  ]);
}
function piston() {
  return build([
    [
      silver,
      [
        barrel(0.039, 0.042, 0, 0.008, 0),
        barrel(0.0397, 0.006, 0, 0.032, 0),
        barrel(0.009, 0.081, 0, 0, 0, Math.PI / 2),
      ],
    ],
    [
      charcoal,
      [
        ring(0.039, 0.001, 0.017),
        ring(0.039, 0.001, 0.022),
        ring(0.039, 0.001, 0.027),
        barrel(0.006, 0.082, 0, 0, 0, Math.PI / 2),
      ],
    ],
    [brass, [ring(0.033, 0.001, 0.035)]],
  ]);
}
function connectingRod() {
  return build([
    [
      charcoal,
      [
        box(0.022, 0.096, 0.008, 0, 0.052, 0),
        barrel(0.02, 0.017, 0, 0, 0, Math.PI / 2),
        barrel(0.013, 0.014, 0, l, 0, Math.PI / 2),
      ],
    ],
    [
      silver,
      [-1, 1].flatMap((s) => [
        box(0.003, 0.088, 0.015, s * 0.009, 0.054, 0),
        barrel(0.003, 0.018, s * 0.017, -0.009, 0, 0, 6),
      ]),
    ],
    [brass, [barrel(0.015, 0.018, 0, 0, 0, Math.PI / 2)]],
  ]);
}
function sleeve() {
  const jacket = new T.CylinderGeometry(
    0.045,
    0.044,
    0.083,
    36,
    1,
    true,
    Math.PI * 1.4,
    Math.PI * 1.12,
  );
  const fins = [-0.041, -0.034, 0.032, 0.041].map((y) =>
    new T.TorusGeometry(0.045, 0.002, 6, 36, Math.PI * 1.12)
      .rotateZ(-Math.PI * 2.02)
      .rotateX(Math.PI / 2)
      .translate(0, y, 0),
  );
  const inside = new T.CylinderGeometry(
    0.041,
    0.041,
    0.083,
    36,
    1,
    true,
    Math.PI * 1.4,
    Math.PI * 1.12,
  );
  const edges = [1.4, 2.52].map((a) =>
    box(0.004, 0.083, 0.004, 0, 0, 0.043).rotateY(Math.PI * a),
  );
  return build([
    [charcoal, [jacket]],
    [silver, [...fins, ...edges]],
    [brass, [inside]],
  ]);
}
export function buildEngine() {
  const root = new T.Group(),
    shaft = crankshaft(),
    cylinders = [];
  root.position.y = 0.132;
  root.name = "Slider crank study";
  root.add(shaft);
  const crown = piston(),
    rod = connectingRod(),
    bore = sleeve();
  for (let i = 0; i < 3; i++)
    for (const side of [-1, 1]) {
      const p = crown.clone(),
        link = rod.clone(),
        liner = bore.clone(),
        z = (i - 1) * pitch + side * 0.011;
      root.add(p, link, liner);
      p.rotation.z = liner.rotation.z = (-side * Math.PI) / 4;
      cylinders.push({ p, link, liner, i, side, z });
    }
  function seek(degrees, separation) {
    shaft.rotation.z = (-degrees * Math.PI) / 180;
    for (const { p, link, liner, i, side, z } of cylinders) {
      const { x, y, px, py, rod } = linkage(degrees, i, side);
      link.position.set(x, y, z);
      link.rotation.z = rod;
      const gap = 0.056 * separation;
      p.position.set(px + side * gap, py + gap, z);
      const travel = 0.086 + 0.131 * separation;
      liner.position.set(side * travel, travel, z);
    }
    return linkage(degrees).travel;
  }
  seek(0, 0);
  return { root, seek };
}
