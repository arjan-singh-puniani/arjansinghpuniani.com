import * as T from "./vendor/three.module.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
const V = (...v) => new T.Vector3(...v),
  tau = 2 * Math.PI;
const ink = 0x151922,
  seam = 0x393e47,
  tape = 0xffeee0,
  hot = 0xf14b19;

// Elliptical tailoring stations. Front faces -Z. Radii, height, offset in metres.
function loft(rows, count = 24, start = 0, arc = tau) {
  const pos = [],
    colors = [],
    indices = [];
  rows.forEach(([y, w, d, z, c], j) => {
    for (let i = 0; i <= count; i++) {
      const a = start + (arc * i) / count;
      pos.push(w * Math.sin(a), y, z - d * Math.cos(a));
      colors.push(...new T.Color(typeof c === "function" ? c(a) : c).toArray());
      const k = j * (count + 1) + i;
      if (i && j)
        indices.push(k - count - 2, k - 1, k, k - count - 2, k, k - count - 1);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function oval(color, x, y, z, w, h, d) {
  const g = new T.SphereGeometry(1, 12, 8).scale(w, h, d).translate(x, y, z);
  g.deleteAttribute("uv");
  const attr = new T.Float32BufferAttribute(
    new Float32Array(g.attributes.position.count * 3),
    3,
  );
  const col = new T.Color(color);
  for (let i = 0; i < attr.count; i++) attr.setXYZ(i, col.r, col.g, col.b);
  g.setAttribute("color", attr);
  return g;
}
function join(...parts) {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}
const add = (parent, g, m) => {
  const mesh = new T.Mesh(g, m);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

// Each limb is a single surface. Blend the two bone tangents across the joint,
// preserving a cross-section through flexion. Independent of playback history.
const rings = [
  [-0.19, 0.04],
  [-0.14, 0.74],
  [-0.045, 1],
  [0.08, 1.1],
  [0.23, 1.07],
  [0.35, 1.01],
  [0.41, 0.96],
  [0.44, 1.01],
  [0.57, 0.95],
  [0.68, 0.89],
  [0.73, 0.94],
  [0.81, 0.85],
  [0.86, 0.92],
  [0.92, 0.89],
  [1, 0.91],
  [1.07, 0.88],
  [1.13, 0.83],
  [1.17, 0.91],
  [1.25, 0.93],
  [1.4, 0.88],
  [1.58, 0.77],
  [1.64, 0.83],
  [1.69, 0.73],
  [1.75, 0.72],
  [1.78, 0.71],
  [1.81, 0.69],
  [1.95, 0.62],
  [2, 0.58],
  [2.03, 0],
];
const sides = 10;
const circle = Array.from({ length: sides }, (_, i) => [
  Math.cos((tau * i) / sides),
  Math.sin((tau * i) / sides),
]);
const folds = rings.map((_, j) =>
  circle.map((_, i) => {
    const phase = 2.4 * i + 1.5 * j;
    return [
      1 + 0.043 * Math.sin(phase) + 0.017 * Math.sin(i + 2 * j),
      0.19 * Math.cos(phase),
    ];
  }),
);
export function coveralls(group, fabric, material) {
  const geometry = new T.BufferGeometry(),
    index = [],
    colors = [];
  const vertices = new T.BufferAttribute(
    new Float32Array(4 * rings.length * sides * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  for (let limb = 0; limb < 4; limb++) {
    const leg = limb >= 2;
    rings.forEach(([t], j) => {
      for (let i = 0; i < sides; i++) {
        const k = (limb * rings.length + j) * sides + i,
          n = i === sides - 1 ? k - sides + 1 : k + 1;
        if (j) index.push(k - sides, n - sides, k, k, n - sides, n);
        const guard = leg && t > 0.81 && t < 1.18;
        const color =
          t > 1.8 || guard || t < 0.08
            ? ink
            : t === 1.78 || (!leg && t === 0.41)
              ? tape
              : i === 3
                ? seam
                : fabric;
        colors.push(...new T.Color(color).toArray());
      }
    });
  }
  geometry.setAttribute("position", vertices);
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.boundingSphere = new T.Sphere(V(0, 0.84, 0), 1.8);
  const normals = new T.BufferAttribute(
    new Float32Array(vertices.array.length),
    3,
  ).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("normal", normals);
  const mesh = add(group, geometry, material);
  const points = Array.from({ length: 4 }, () => [V(), V(), V()]);
  const u = V(),
    v = V(),
    tangent = V(),
    normal = V(),
    binormal = V(),
    center = V();
  let dirty = false;
  function set(limb, a, b, c) {
    const [start, bend, end] = points[limb];
    start.copy(a);
    bend.copy(b);
    end.copy(c);
    dirty = true;
  }
  function update() {
    if (!dirty) return;
    dirty = false;
    points.forEach(([a, b, c], limb) => {
      u.subVectors(b, a).normalize();
      v.subVectors(c, b).normalize();
      normal.crossVectors(u, v);
      if (normal.lengthSq() < 1e-7)
        normal.crossVectors(u, Math.abs(u.x) < 0.95 ? V(1, 0, 0) : V(0, 0, 1));
      normal.normalize();
      const leg = limb >= 2;
      rings.forEach(([t, scale], j) => {
        if (t <= 1) center.lerpVectors(a, b, t);
        else center.lerpVectors(b, c, t - 1);
        tangent
          .lerpVectors(u, v, T.MathUtils.smoothstep(t, 0.73, 1.25))
          .normalize();
        if (tangent.lengthSq() < 1e-7) tangent.copy(u);
        binormal.crossVectors(tangent, normal).normalize();
        const radius = scale * (leg ? 0.091 - 0.012 * Math.min(t, 1) : 0.063);
        const taper = T.MathUtils.clamp(
          (rings[Math.max(0, j - 1)][1] -
            rings[Math.min(j + 1, rings.length - 1)][1]) *
            1.6,
          -1,
          1,
        );
        for (let i = 0; i < sides; i++) {
          const cos = circle[i][0],
            sin = circle[i][1];
          const pleat = folds[j][i][0],
            slope = taper + folds[j][i][1];
          normals.setXYZ(
            (limb * rings.length + j) * sides + i,
            normal.x * cos + binormal.x * sin + tangent.x * slope,
            normal.y * cos + binormal.y * sin + tangent.y * slope,
            normal.z * cos + binormal.z * sin + tangent.z * slope,
          );
          const x = radius * cos * pleat,
            y = radius * sin * pleat * (leg ? 1.09 : 1);
          vertices.setXYZ(
            (limb * rings.length + j) * sides + i,
            center.x + normal.x * x + binormal.x * y,
            center.y + normal.y * x + binormal.y * y,
            center.z + normal.z * x + binormal.z * y,
          );
        }
      });
    });
    vertices.needsUpdate = normals.needsUpdate = true;
  }
  return { mesh, set, update };
}
export function uniformFactory() {
  const cloth = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.83,
    side: T.DoubleSide,
  });
  const shell = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.27,
    metalness: 0.22,
    side: T.DoubleSide,
  });
  const glass = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.81,
    roughness: 0.16,
    side: T.DoubleSide,
  });
  const kit = new Map(),
    patches = new Map();
  function badge(role) {
    if (!patches.has(role)) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.textAlign = "center";
      ctx.fillStyle = "#fffff5";
      ctx.font = "italic 900 112px Arial";
      ctx.fillText("APEX", 256, 108);
      ctx.fillStyle = "#ff682d";
      ctx.fillRect(60, 129, 392, 11);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 54px monospace";
      ctx.fillText(role.toUpperCase(), 256, 210);
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      patches.set(
        role,
        new T.MeshStandardMaterial({ map, alphaTest: 0.35, roughness: 0.7 }),
      );
    }
    return patches.get(role);
  }
  const boots = loft([
    [-0.06, 0.053, 0.128, -0.014, ink],
    [-0.052, 0.059, 0.14, -0.017, seam],
    [-0.038, 0.061, 0.14, -0.017, ink],
    [-0.03, 0.061, 0.141, -0.017, hot],
    [-0.023, 0.061, 0.14, -0.017, ink],
    [0.012, 0.06, 0.132, -0.012, ink],
    [0.036, 0.056, 0.094, 0.016, seam],
    [0.077, 0.052, 0.069, 0.042, ink],
    [0.122, 0.05, 0.064, 0.042, ink],
    [0.124, 0, 0, 0.042, ink],
  ]);
  boots.translate(0, 0, -0.042);
  const gloves = [-1, 1].map((s) =>
    join(
      oval(ink, 0, 0, 0, 0.048, 0.039, 0.068),
      oval(seam, s * 0.036, -0.018, -0.01, 0.019, 0.023, 0.042),
      ...[-0.03, -0.01, 0.01, 0.03].map((x) =>
        oval(ink, x, -0.009, -0.041, 0.013, 0.029, 0.04),
      ),
    ),
  );
  const visor = loft(
    [
      [-0.041, 0.108, 0.126, -0.011, 0x10151a],
      [-0.033, 0.111, 0.129, -0.01, 0x35211b],
      [-0.01, 0.114, 0.132, -0.006, 0x794128],
      [0.021, 0.115, 0.132, -0.001, 0x28445d],
      [0.038, 0.113, 0.131, 0, 0xabc6d3],
      [0.043, 0.111, 0.129, 0, ink],
    ],
    28,
    -1.42,
    2.84,
  );
  const patch = new T.PlaneGeometry(0.216, 0.108, 12, 1);
  const p = patch.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setZ(i, -0.028 * (p.getX(i) / 0.108) ** 2);
  patch.computeVertexNormals();
  return (role, fabric) => {
    if (!kit.has(fabric)) {
      const panel = (a) => (Math.abs(Math.sin(a)) > 0.86 ? ink : fabric);
      const torso = loft(
        [
          [-0.112, 0, 0, 0, ink],
          [-0.088, 0.136, 0.081, 0.012, ink],
          [-0.038, 0.157, 0.11, 0.018, ink],
          [0.005, 0.15, 0.11, 0.014, fabric],
          [0.02, 0.156, 0.108, 0.012, ink],
          [0.053, 0.153, 0.106, 0.012, ink],
          [0.06, 0.15, 0.103, 0.012, seam],
          [0.079, 0.145, 0.101, 0.012, panel],
          [0.094, 0.15, 0.107, 0.011, panel],
          [0.11, 0.141, 0.101, 0.011, panel],
          [0.135, 0.147, 0.107, 0.011, panel],
          [0.191, 0.158, 0.111, 0.009, panel],
          [0.261, 0.184, 0.121, 0.006, panel],
          [0.293, 0.196, 0.119, 0.008, panel],
          [0.329, 0.195, 0.109, 0.009, ink],
          [0.344, 0.185, 0.097, 0.009, ink],
          [0.35, 0.169, 0.092, 0.009, tape],
          [0.36, 0.146, 0.087, 0.008, fabric],
          [0.376, 0.084, 0.074, 0, ink],
          [0.41, 0.078, 0.073, 0, ink],
          [0.413, 0, 0, 0, ink],
        ],
        32,
      );
      // A little extra fabric at the waist with asymmetric compression folds.
      const pos = torso.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i),
          x = pos.getX(i),
          z = pos.getZ(i);
        if (y > 0.06 && y < 0.19) {
          const pinch = Math.sin(47 * x + 27 * y + 4 * z) * 0.009;
          pos.setXYZ(i, x + pinch * x * 2, y + pinch, z + pinch * z * 4);
        }
      }
      torso.computeVertexNormals();
      const stripe = (a) => (Math.abs(Math.sin(a)) < 0.24 ? tape : fabric);
      const helmet = join(
        loft(
          [
            [-0.115, 0, 0, 0, ink],
            [-0.107, 0.082, 0.099, -0.014, ink],
            [-0.096, 0.099, 0.132, -0.017, ink],
            [-0.087, 0.104, 0.138, -0.017, fabric],
            [-0.071, 0.107, 0.139, -0.015, fabric],
            [-0.062, 0.108, 0.136, -0.012, tape],
            [-0.054, 0.108, 0.129, -0.009, ink],
            [-0.03, 0.109, 0.119, -0.004, ink],
            [0.036, 0.108, 0.122, 0.005, ink],
            [0.049, 0.112, 0.131, 0.001, fabric],
            [0.056, 0.11, 0.126, 0.004, stripe],
            [0.084, 0.102, 0.109, 0.011, stripe],
            [0.105, 0.082, 0.088, 0.012, stripe],
            [0.121, 0.052, 0.058, 0.013, stripe],
            [0.128, 0, 0, 0.013, fabric],
          ],
          32,
        ),
        ...[-1, 1].flatMap((s) => [
          oval(ink, s * 0.109, -0.004, 0.014, 0.012, 0.036, 0.038),
          oval(0x85929d, s * 0.119, -0.004, 0.014, 0.005, 0.014, 0.014),
        ]),
        oval(ink, 0, -0.076, -0.153, 0.035, 0.009, 0.004),
        ...[-1, 1].flatMap((s) => [
          oval(ink, s * 0.058, 0.085, -0.084, 0.013, 0.006, 0.019),
          oval(seam, s * 0.072, -0.067, -0.101, 0.014, 0.008, 0.014),
          oval(ink, s * 0.072, 0.033, 0.092, 0.025, 0.006, 0.019),
        ]),
      );
      kit.set(fabric, { torso, helmet });
    }
    const group = new T.Group(),
      upper = new T.Group(),
      head = new T.Group();
    group.add(upper);
    upper.scale.setScalar(1.2);
    const { torso, helmet } = kit.get(fabric);
    add(upper, torso, cloth);
    add(head, helmet, shell);
    add(head, visor, glass);
    head.position.set(0, 0.486, -0.029);
    upper.add(head);
    for (const s of [-1, 1]) {
      const logo = add(upper, patch, badge(role));
      logo.position.set(0, 0.245, s === 1 ? 0.132 : -0.116);
      logo.rotation.y = s === 1 ? 0 : Math.PI;
    }
    const feet = gloves.map(() => {
        const anchor = new T.Group();
        group.add(anchor);
        const shoe = add(anchor, boots, cloth);
        shoe.position.z = 0.042;
        return anchor;
      }),
      hands = gloves.map((g) => add(group, g, cloth));
    const bones = Array.from({ length: 8 }, () => new T.Object3D());
    group.userData = {
      role,
      upper,
      head,
      feet,
      hands,
      bones,
      skeleton: coveralls(group, fabric, cloth),
    };
    return group;
  };
}
