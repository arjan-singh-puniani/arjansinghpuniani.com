import * as T from "./vendor/three.module.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";

import { catalog } from "./apex-models.js";
const tau = 2 * Math.PI,
  steel = 0xbfc6ca,
  edge = 0x717c86,
  black = 0x21262b,
  bronze = 0xc0874d,
  red = 0xd93b0c;
function buildBuffers() {
  const groups = catalog;
  const batches = groups.map(() => new Map());
  let part = 0;
  function add(g, c, x = 0, y = 0, z = 0, spin = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    g.rotateZ(spin).translate(x, y, z);
    const color = new T.Color(c),
      a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) color.toArray(a, i);
    g.setAttribute("color", new T.BufferAttribute(a, 3));
    const finish = c === black || c === red ? 0 : 1,
      b = batches[part];
    if (!b.has(finish)) b.set(finish, []);
    b.get(finish).push(g);
  }
  function ring(c, r, R, z, w, x = 0, y = 0, n = 64) {
    const bevel = Math.min(1.2, w / 4, (R - r) / 4),
      h = w / 2;
    const path = [
      [r, -h + bevel],
      [r + bevel, -h],
      [R - bevel, -h],
      [R, -h + bevel],
      [R, h - bevel],
      [R - bevel, h],
      [r + bevel, h],
      [r, h - bevel],
      [r, -h + bevel],
    ];
    add(
      new T.LatheGeometry(
        path.map((a) => new T.Vector2(...a)),
        n,
      ).rotateX(Math.PI / 2),
      c,
      x,
      y,
      z,
    );
  }
  function pin(c, r, z, w, x = 0, y = 0, n = 12) {
    add(new T.CylinderGeometry(r, r, w, n).rotateX(Math.PI / 2), c, x, y, z);
  }
  function repeat(n, r, f) {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      f(r * Math.cos(a), r * Math.sin(a), a);
    }
  }
  function plate(c, points, z, w, holes = [], bevel = 1) {
    const s = new T.Shape(points.map((p) => new T.Vector2(...p)));
    for (const [x, y, r] of holes)
      s.holes.push(new T.Path().absarc(x, y, r, 0, tau, true));
    add(
      new T.ExtrudeGeometry(s, {
        depth: w - 2 * bevel,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 8,
      }),
      c,
      0,
      0,
      z - w / 2 + bevel,
    );
  }
  function perforated(c, r, R, z, w, holes) {
    const s = new T.Shape();
    s.absarc(0, 0, R, 0, tau, false);
    for (const [x, y, d] of [[0, 0, r], ...holes])
      s.holes.push(new T.Path().absarc(x, y, d, 0, tau, true));
    add(
      new T.ExtrudeGeometry(s, {
        depth: w,
        bevelEnabled: false,
        curveSegments: 10,
      }),
      c,
      0,
      0,
      z - w / 2,
    );
  }
  const circle = (n, r, d) => {
    const h = [];
    repeat(n, r, (x, y) => h.push([x, y, d]));
    return h;
  };
  const cube = (c, w, h, d, x, y, z, a = 0) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z, a);
  // Forged carrier and double-shear pickup lugs.
  ring(edge, 57, 76, -72, 54);
  for (const s of [-1, 1]) {
    for (const z of [-91, -57])
      plate(
        edge,
        [
          [-57, s * 48],
          [-14, s * 155],
          [14, s * 155],
          [57, s * 48],
          [0, s * 72],
        ],
        z,
        12,
        [
          [0, 132 * s, 10],
          [0, s * 93, 12],
        ],
      );
    ring(steel, 7, 10, -74, 48, 0, 132 * s, 20);
    for (const z of [-100, -48]) pin(bronze, 12, z, 5, 0, 132 * s, 6);
    plate(
      edge,
      [
        [s * 43, 45],
        [s * 80, 132],
        [s * 107, 127],
        [s * 66, 22],
      ],
      -62,
      20,
      [[s * 89, 115, 7]],
    );
  }
  part = 1;
  ring(steel, 48, 57, -72, 34);
  ring(edge, 50, 58, -89, 3);
  part = 2;
  perforated(bronze, 36.5, 47.5, -76, 1.2, circle(16, 42, 4.6));
  repeat(16, 42, (x, y) =>
    add(new T.SphereGeometry(6, 16, 10), steel, x, y, -72),
  );
  part = 3;
  ring(steel, 28, 36, -72, 34);
  ring(edge, 28, 36, -55, 2);
  part = 4;
  ring(edge, 19, 28, 3, 188);
  ring(steel, 28, 38, -43, 9);
  perforated(edge, 28, 82, -31, 13, circle(6, 70, 8));
  repeat(6, 55, (x, y) => {
    pin(steel, 6, 6, 67, x, y);
    pin(bronze, 9, -41, 7, x, y, 6);
  });
  for (let i = 0; i < 9; i++) ring(steel, 27, 29, 66 + i * 3, 1.6);
  part = 5;
  perforated(edge, 29, 108, -17, 13, [
    ...circle(6, 55, 7),
    ...circle(6, 77, 13),
    ...circle(12, 101, 4.5),
  ]);
  ring(steel, 30, 39, -9, 4);
  ring(black, 92, 99, -8, 6);
  part = 6;
  repeat(12, 101, (x, y) => {
    ring(bronze, 4, 10, 0, 16, x, y, 16);
    pin(steel, 4, -3, 39, x, y);
    pin(steel, 7, 14, 5, x, y, 6);
    pin(black, 3, 16.6, 1, x, y, 6);
  });
  part = 7;
  for (const s of [-1, 1]) {
    ring(black, 109, 181, s * 13, 10);
    repeat(12, 110, (x, y) => ring(black, 5, 9, s * 13, 10, x, y, 16));
    for (let i = 0; i < 7; i++)
      ring(0x41464a, 121 + i * 8, 121.45 + i * 8, s * 18, 0.16);
  }
  repeat(48, 145, (x, y, a) => cube(black, 67, 4, 16, x, y, 0, a));
  const shoe = [
    [-76, 101],
    [-54, 108],
    [0, 120],
    [54, 108],
    [76, 101],
    [85, 148],
    [48, 166],
    [0, 173],
    [-48, 166],
    [-85, 148],
  ];
  for (const s of [-1, 1]) {
    part = 8;
    plate(black, shoe, 24 * s, 11);
    plate(edge, shoe, 32 * s, 5);
    part = 9;
    for (const x of [-53, 0, 53]) {
      const y = x ? 134 : 146;
      ring(steel, 14, 19, s * 46, 22, x, y, 32);
      ring(bronze, 14, 19.5, s * 37, 3, x, y, 32);
      pin(edge, 14, s * 56, 3, x, y, 32);
    }
    part = 10;
    plate(
      red,
      [
        [-92, 100],
        [-64, 96],
        [0, 113],
        [64, 96],
        [92, 100],
        [95, 151],
        [66, 181],
        [22, 192],
        [-22, 192],
        [-66, 181],
        [-95, 151],
      ],
      s * 64,
      32,
      [
        [-53, 134, 20],
        [0, 146, 20],
        [53, 134, 20],
      ],
      2,
    );
    for (const x of [-53, 0, 53]) {
      const y = x ? 134 : 146;
      ring(edge, 18, 22, s * 80, 5, x, y, 24);
      pin(black, 18, s * 82, 4, x, y, 24);
      pin(steel, 7, s * 85, 4, x, y, 6);
    }
    for (const x of [-79, 79]) {
      pin(steel, 8, s * 82, 5, x, 114, 6);
      pin(black, 4, s * 85, 3, x, 114, 6);
    }
    plate(
      red,
      [
        [s * 40, 179],
        [s * 67, 172],
        [s * 70, 183],
        [s * 42, 194],
      ],
      0,
      133,
    );
    part = 11;
    pin(steel, 4, 0, 171, s * 51, 182);
    pin(bronze, 7, 88, 6, s * 51, 182, 6);
  }
  cube(edge, 110, 2, 24, 0, 187, 0);
  return batches.flatMap((batch, item) =>
    Array.from(batch, ([metal, parts]) => {
      const geometry = mergeGeometries(parts);
      geometry.computeBoundingSphere();
      const { position, normal, color } = geometry.attributes;
      return {
        item,
        sphere: geometry.boundingSphere,
        metal,
        position: position.array,
        normal: normal.array,
        color: color.array,
      };
    }),
  );
}

// Load this module as a dedicated worker to prepare the first separation.
// Transfer the backing buffers, keeping all Three.js scene objects on the main thread.
if (typeof WorkerGlobalScope !== "undefined" && self.name === "apex-corner") {
  const buffers = buildBuffers();
  self.postMessage(
    buffers,
    buffers.flatMap((b) => [
      b.position.buffer,
      b.normal.buffer,
      b.color.buffer,
    ]),
  );
  self.close();
}
export function cornerModel(buffers = buildBuffers()) {
  const root = new T.Group();
  const groups = catalog.map(([name]) => {
    const g = new T.Group();
    g.name = name;
    root.add(g);
    return g;
  });
  for (const { item: i, metal, sphere, ...attributes } of buffers) {
    const geometry = new T.BufferGeometry();
    geometry.boundingSphere = new T.Sphere().copy(sphere);
    for (const [key, data] of Object.entries(attributes))
      geometry.setAttribute(key, new T.BufferAttribute(data, 3));
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: metal ? 0.31 : 0.48,
        metalness: metal ? 0.8 : 0.22,
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.item = i;
    groups[i].add(mesh);
  }
  root.scale.setScalar(0.001);
  root.rotation.y = Math.PI / 2;
  return root;
}
export function arrange(root, t, compact = false) {
  root.children.forEach((g, i) => {
    const u = T.MathUtils.smoothstep(t, i < 5 ? 0.32 : i < 8 ? 0.16 : 0, 1);
    const [x, y, z] = catalog[i][1];
    g.position.set(x, y, z).multiplyScalar(u);
    if (compact) g.position.z = (z + 400) * u * 0.79;
  });
}

// A single master supplies the four mirrored installations and the bench.
// Dynamic groups share GPU buffers. The bench is the only highlighted copy.
export function serviceStudy(scene, car) {
  let master,
    installed = [],
    bench,
    mode = false;
  const lines = new T.LineSegments(
    new T.BufferGeometry().setFromPoints([
      new T.Vector3(-0.54, 0.32, 0),
      new T.Vector3(0.55, 0.32, 0),
      new T.Vector3(0.314, 0.44, 0),
      new T.Vector3(0.314, 1.01, 0),
    ]),
    new T.LineDashedMaterial({
      color: 0xa33a12,
      dashSize: 0.014,
      gapSize: 0.012,
    }),
  );
  lines.computeLineDistances();
  lines.visible = false;
  scene.add(lines);
  let worker;
  function stop() {
    worker?.terminate();
    worker = null;
  }
  try {
    worker = new Worker(import.meta.url, {
      type: "module",
      name: "apex-corner",
    });
    worker.onmessage = (e) => {
      if (worker) init(e.data);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      stop();
    };
  } catch {
    stop();
  }
  function init(buffers) {
    if (master) return;
    stop();
    master = cornerModel(buffers);
    for (const id of ["FL", "FR", "RL", "RR"]) {
      const mount = car.getObjectByName("Brake_" + id);
      const model = installed.length ? master.clone() : master;
      const side = id.endsWith("L") ? 1 : -1;
      model.rotation.y = (side * Math.PI) / 2;
      model.position.copy(mount.position);
      model.visible = false;
      scene.add(model);
      installed.push({ mount, model, side });
    }
    bench = master.clone();
    bench.position.set(0, 0.32, 0);
    bench.traverse((o) => {
      if (o.isMesh) o.material = o.material.clone();
    });
    scene.add(bench);
  }
  function spread(t, enabled, bare = false) {
    if ((bare || t > 0) && enabled) init();
    if (!master) return;
    for (const { mount, model, side } of installed) {
      mount.visible = !(model.visible = enabled && (bare || t > 0));
      if (model.visible) {
        model.position.x =
          mount.position.x - side * 0.46 * T.MathUtils.smoothstep(t, 0.25, 1);
        arrange(model, t, true);
      }
    }
    bench.visible = mode;
    lines.visible = false;
  }
  function study(t, id, only) {
    init();
    mode = bench.visible = true;
    arrange(bench, t);
    bench.children.forEach((g, i) => {
      g.visible = !only || id < 0 || i === id;
      g.children.forEach((m) =>
        m.material.emissive.setHex(i === id && !only ? 0x9e2700 : 0),
      );
    });
    lines.visible = !only && t > 0.98;
    bench.updateMatrixWorld(true);
    return new T.Box3().setFromObject(
      only && id >= 0 ? bench.children[id] : bench,
    );
  }
  return {
    dispose: stop,
    spread,
    study,
    close() {
      mode = false;
      lines.visible = false;
      if (bench) bench.visible = false;
    },
    hit(ray) {
      const targets = [];
      for (const root of mode ? [bench] : installed.map((o) => o.model))
        root.traverseVisible((o) => {
          if (o.isMesh) targets.push(o);
        });
      return ray.intersectObjects(targets, false)[0];
    },
  };
}
