import { driveline } from "./transmission.js";
import * as T from "./vendor/three.module.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
const V = (...xyz) => new T.Vector3(...xyz);

// Concept packaging in metres. +Z runs aft. Batch static parts by finish.
export function powertrain(car, sectional = false) {
  const alloy = 0x99a1a8,
    hot = 0xbf9263,
    dark = 0x343a40,
    red = 0xe44a16;
  const batches = new Map();
  let shift = [0, 0, 0],
    detail = 0,
    pair = -1;
  function add(g, color, x = 0, y = 0, z = 0, roll = 0) {
    const key = sectional
      ? [color, detail, pair, ...shift].join(",")
      : String(color);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(g.rotateZ(roll).translate(x, y, z));
  }
  const block = (c, x, y, z, w, h, d, r) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z, r);
  const pipe = (c, r, ...points) =>
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => V(...p))),
        points.length * 4,
        r,
        8,
        false,
      ),
      c,
    );
  if (sectional)
    driveline(car, add, (v, d = 0, i = -1) => {
      shift = v;
      detail = d;
      pair = i;
    });
  else block(dark, 0, 0.29, 0.86, 0.32, 0.22, 0.73);
  detail = 0;
  pair = -1;
  for (const s of [-1, 1]) {
    if (!sectional) {
      shift = [s * 0.1, 0.12, 0];
      block(alloy, s * 0.123, 0.407, 0.84, 0.163, 0.21, 0.62, -s * 0.57);
      shift = [s * 0.21, 0.28, 0];
      block(dark, s * 0.19, 0.506, 0.84, 0.17, 0.065, 0.64, -s * 0.57);
      block(red, s * 0.21, 0.538, 0.84, 0.065, 0.008, 0.6, -s * 0.57);
    }
    for (let i = 0; i < 3; i++) {
      const z = sectional ? 0.84 + (i - 1) * 0.108 + s * 0.011 : 0.64 + i * 0.2;
      shift = [s * 0.36, 0.02, 0];
      pipe(
        hot,
        0.028,
        [s * 0.19, 0.38, z],
        [s * (0.32 + 0.035 * i), 0.35, z],
        [s * (0.31 + 0.03 * i), 0.28 + i * 0.052, 1.12],
        [s * 0.095, 0.37, 1.36],
      );
      shift = [s * 0.06, 0.37, 0];
      pipe(
        alloy,
        0.044,
        [s * 0.14, 0.49, z],
        [s * 0.108, 0.585, z],
        [0, 0.59, z],
      );
      shift = [s * 0.21, 0.36, 0];
      if (!sectional)
        for (const side of [-1, 1])
          add(
            new T.CylinderGeometry(0.012, 0.012, 0.017, 6),
            alloy,
            s * (0.21 + side * 0.054),
            0.541 - side * 0.034,
            z,
            -s * 0.57,
          );
    }
    shift = [s * 0.36, -0.11, 0];
    pipe(
      dark,
      0.024,
      [s * 0.22, 0.31, 0.58],
      [s * 0.39, 0.315, 0.46],
      [s * 0.49, 0.29, 0.18],
      [s * 0.49, 0.32, -0.19],
    );
    for (let i = 0; i < 24; i++)
      block(
        alloy,
        s * 0.495,
        0.311,
        -0.26 + 0.027 * i,
        0.044,
        0.223,
        0.007,
        -s * 0.21,
      );
    for (const h of [0.2, 0.424])
      block(dark, s * 0.495, h, 0.05, 0.07, 0.03, 0.68);
    shift = [s * 0.12, -0.34, 0];
    pipe(
      alloy,
      0.024,
      [s * 0.1, 0.34, 1.65],
      [s * 0.42, 0.34, 1.65],
      [s * 0.66, 0.355, 1.65],
    );
  }
  shift = [0, 0.5, 0];
  block(dark, 0, 0.607, 0.84, 0.16, 0.11, 0.62);
  for (let i = 0; i < 9; i++)
    block(alloy, 0, 0.663, 0.6 + i * 0.06, 0.144, 0.008, 0.016);
  if (!sectional) {
    shift = [0, 0, 0.36];
    add(
      new T.CylinderGeometry(0.12, 0.155, 0.59, 12).rotateX(Math.PI / 2),
      dark,
      0,
      0.28,
      1.46,
    );
    for (let i = 0; i < 6; i++)
      add(
        new T.TorusGeometry(0.147 - 0.005 * i, 0.009, 6, 24),
        alloy,
        0,
        0.28,
        1.23 + i * 0.085,
      );
  }
  shift = [0, 0.18, 0.49];
  pipe(hot, 0.057, [0, 0.4, 1.32], [0, 0.486, 1.52], [0, 0.455, 1.94]);
  for (const [key, geos] of batches) {
    const [color, group, gear, ...delta] = key.split(",").map(Number);
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({
        color,
        metalness: color === dark ? 0.44 : 0.78,
        roughness: 0.32,
        side: T.DoubleSide,
      }),
    );
    mesh.name =
      "Powertrain_" +
      color +
      (sectional && delta.some(Boolean) ? "_" + delta.join("_") : "");
    if (sectional) {
      mesh.userData.delta = delta;
      mesh.userData.cooler = delta[1] === -0.11;
      mesh.userData.study = group;
    }
    if (gear >= 0) {
      mesh.userData.pair = gear;
      mesh.userData.output = delta[1] > 0;
      mesh.position.set(
        0,
        mesh.userData.output ? 0.355 : 0.245,
        1.262 + gear * 0.046,
      );
      mesh.geometry.translate(0, -mesh.position.y, -mesh.position.z);
    }
    car.add(mesh);
    geos.forEach((g) => g.dispose());
  }
}

export function explodedView(car, scene) {
  const tracks = [];
  const crank = car.getObjectByName("Slider crank study");
  if (crank)
    tracks.push({
      o: crank,
      offset: V(0, 0.34, 0),
      delay: 0.37,
      home: crank.position.clone(),
    });
  function track(o, offset, delay = 0) {
    tracks.push({ o, offset, delay, home: o.position.clone() });
  }
  car.traverse((o) => {
    const n = o.name;
    if (/^(Wheel|Brake)_[FR][LR]$/.test(n)) {
      const wheel = n.startsWith("Wheel");
      track(
        o,
        V(Math.sign(o.position.x) * (wheel ? 1.32 : 0.46), 0, 0),
        wheel ? 0 : 0.25,
      );
    }
    if (o.isMesh && /^Wheel_[FR][LR]$/.test(o.parent.name) && !/Tire/.test(n))
      track(o, V(-Math.sign(o.parent.position.x) * 0.47, 0, 0), 0.4);
    if (
      o.userData.internal ||
      !o.isMesh ||
      /^(Wheel|Brake)_/.test(o.parent.name)
    )
      return;
    const sign = n.includes("-1") ? -1 : 1;
    if (/^Front_endplate/.test(n)) track(o, V(sign * 0.36, 0.16, -1.12), 0.25);
    else if (/^Rear_endplate/.test(n)) track(o, V(sign * 0.38, 0.48, 1), 0.25);
    else if (n === "Front_wing_3") track(o, V(0, 0.45, -1.03), 0.12);
    else if (n === "Rear_wing_2") track(o, V(0, 0.79, 1.08), 0.12);
    else if (/^Mirror/.test(n)) track(o, V(sign * 1.05, 0.8, 0), 0.18);
    else if (/^Radiator/.test(n)) track(o, V(sign * 0.19, 0.14, 0), 0.25);
    else if (/^Floor_fence/.test(n)) track(o, V(sign * 0.32, 0, 0), 0.25);
    else if (/^Diffuser/.test(n)) track(o, V(0, 0, 0.46), 0.28);
    else if (/Sidepod|PodTrim|^Intake|^Cooling|^Mirror/.test(n))
      track(o, V(n.includes("-1") ? -1.08 : 1.08, 0.59, 0), 0.12);
    else if (/Engine|Airbox/.test(n)) track(o, V(0, 1.29, 0.14));
    else if (/Halo/.test(n)) track(o, V(0, 0.92, -0.18), 0.15);
    else if (/Front_wing|Front_endplate/.test(n)) track(o, V(0, 0.04, -1.12));
    else if (/Rear_wing|Rear_endplate|swan/.test(n)) track(o, V(0, 0.33, 1));
    else if (/Nose/.test(n)) track(o, V(0, 0.72, -0.48), 0.2);
    else if (n === "Suspension_core_" + 0xdf4513) track(o, V(0, 0.21, 0), 0.55);
    else if (/Powertrain/.test(n))
      track(o, V(0, 0.34, 0).add(V(...(o.userData.delta || []))), 0.37);
  });
  const points = [];
  for (const { o, offset } of tracks) {
    if (!/^(Wheel_[FR][LR]|Engine_cover|Sidepod_-?1|Nose)$/.test(o.name))
      continue;
    const p = new T.Box3().setFromObject(o).getCenter(V());
    points.push(p, p.clone().add(offset));
  }
  const guides = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(points),
    new T.LineDashedMaterial({
      color: 0xb64012,
      dashSize: 0.046,
      gapSize: 0.03,
    }),
  );
  guides.computeLineDistances();
  scene.add(guides);
  return (amount, brakes, solo) => {
    guides.visible = amount > 0.97 && !solo;
    for (const { o, home, offset, delay } of tracks) {
      const t = T.MathUtils.smoothstep(amount, delay, 1);
      o.position.copy(home).addScaledVector(offset, t);
      if (brakes && o.name.startsWith("Wheel_"))
        o.position.x += Math.sign(home.x) * 0.56 * (1 - t);
    }
    car.updateMatrixWorld(true);
  };
}

// Attach annotations to local mesh centroids. Suppress labels when their
// projected footprints collide, leave the viewport or fall behind another part.
export function callouts(car, canvas, meshes, select) {
  const ray = new T.Raycaster();
  const entries = [
    ["Powertrain_" + 0x343a40, 9, "Powertrain", -1, -1],
    ["Wheel_FL", 4, "Front wheel", -1, 1],
    ["Brake_FL", 12, "Wheel corner", 1, 1],
    ["Engine_cover", 8, "Engine cover", 1, -1],
    ["Sidepod_1", 1, "Sidepod", -1, 1],
    ["Nose", 0, "Nose", 1, -1],
    ["Bodywork_Rear_wing_Carbon_twill", 7, "Rear wing", -1, -1],
  ].map(([name, section, label, dx, dy]) => {
    const o = car.getObjectByName(name);
    const point = o.worldToLocal(new T.Box3().setFromObject(o).getCenter(V()));
    if (section === 7) point.y += 0.235;
    if (section === 12) point.x += 0.106;
    const el = document.createElement("button");
    el.hidden = true;
    el.className = "leader";
    el.textContent = label;
    el.onclick = () => select(section);
    el.style.setProperty("--dx", dx);
    el.style.setProperty("--dy", dy);
    canvas.after(el);
    return { o, point, el, section, dx, dy };
  });
  return (camera, enabled) => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      occupied = [];
    const layers = document.querySelector("#layers");
    if (!layers.hidden) {
      const r = layers.getBoundingClientRect(),
        b = canvas.getBoundingClientRect();
      for (let i = r.left; i < r.right; i += 50)
        for (let j = r.top; j < r.bottom; j += 25)
          occupied.push([i - b.left, j - b.top]);
    }
    for (const { o, point, el, section, dx, dy } of entries) {
      el.hidden = true;
      if (!enabled || w < 660 || h < 440) continue;
      const p = o.localToWorld(point.clone()).project(camera);
      const x = ((1 + p.x) * w) / 2 + dx * 96,
        y = ((1 - p.y) * h) / 2 + dy * 60;
      if (
        p.z > 1 ||
        x < 67 ||
        x > w - 67 ||
        y < 48 ||
        y > h - 105 ||
        occupied.some(([a, b]) => Math.abs(a - x) < 135 && Math.abs(b - y) < 54)
      )
        continue;
      ray.setFromCamera(p, camera);
      const hit = ray.intersectObjects(
        meshes.filter((m) => m.visible),
        false,
      )[0];
      if (section !== 12 && hit && hit.object.userData.section !== section)
        continue;
      occupied.push([x, y]);
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.hidden = false;
    }
  };
}

// Front service insert exposed by removing the nose. Tapered load path,
// bulkheads, two horizontal spring/damper units, steering rack and tie rods.
// Packaging study only. No spring-rate, strength or homologation claim.
export function frontStructure(car) {
  const batch = new Map();
  const carbon = 0x272d36,
    alloy = 0xa4afbb,
    spring = 0xdf4513,
    steel = 0x5b6573;
  function add(color, g) {
    if (!batch.has(color)) batch.set(color, []);
    batch.get(color).push(g);
  }
  function bar(color, a, b, r, n = 12) {
    const dir = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5);
    add(
      color,
      new T.CylinderGeometry(r, r, dir.length(), n)
        .applyQuaternion(
          new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()),
        )
        .translate(...mid.toArray()),
    );
  }
  const span = (z, radius) => radius * (1 + 0.48 * (z + 1.8));
  const beam = new T.CylinderGeometry(0.194, 0.052, 1.88, 12)
    .rotateX(Math.PI / 2)
    .scale(1, 0.61, 1)
    .translate(0, 0.335, -1.48);
  add(carbon, beam);
  for (const z of [-1.88, -1.42, -0.61]) {
    const w = span(z, 0.126);
    add(steel, new T.BoxGeometry(w * 2, 0.198, 0.046).translate(0, 0.364, z));
    for (const s of [-1, 1])
      for (const y of [0.298, 0.387]) {
        bar(alloy, V(s * 0.062, y, z), V(s * (w + 0.015), y, z), 0.026);
        bar(carbon, V(s * w, y, z), V(s * (w + 0.024), y, z), 0.014, 6);
      }
  }
  bar(steel, V(-0.39, 0.36, -1.75), V(0.39, 0.36, -1.75), 0.023);
  bar(alloy, V(0, 0.384, -1.74), V(0, 0.566, -0.35), 0.014);
  for (const s of [-1, 1]) {
    const x = 0.089 * s;
    bar(carbon, V(0.04 * s, 0.34, -2.24), V(0.08 * s, 0.152, -2.32), 0.024);
    for (const y of [0.18, 0.27]) {
      bar(
        alloy,
        V(s * 0.075, y, -2.32),
        V(s * 0.075, y + 0.016, -2.32),
        0.024,
        6,
      );
    }
    for (const y of [0.31, 0.43]) {
      for (let j = 0; j < 6; j++) {
        const z = -1.34 + j * 0.117;
        const dx = s * span(z, 0.101);
        bar(alloy, V(dx, y, z), V(dx + s * 0.013, y, z), 0.012, 6);
      }
    }
    bar(steel, V(x, 0.47, -1.36), V(x, 0.47, -0.64), 0.014);
    bar(alloy, V(x, 0.47, -1.24), V(x, 0.47, -0.88), 0.026);
    const path = [];
    for (let i = 0; i <= 120; i++) {
      const phase = (i / 120) * Math.PI * 20;
      path.push(
        V(
          x + 0.039 * Math.cos(phase),
          0.47 + 0.039 * Math.sin(phase),
          -1.28 + (i / 120) * 0.45,
        ),
      );
    }
    add(
      spring,
      new T.TubeGeometry(new T.CatmullRomCurve3(path), 140, 0.005, 6, false),
    );
    for (const z of [-1.3, -1.275, -0.83, -0.805]) {
      bar(steel, V(x, 0.47, z), V(x, 0.47, z + 0.017), 0.05);
      bar(alloy, V(x, 0.47, z), V(x, 0.47, z + 0.006), 0.051);
    }
    for (const z of [-1.36, -0.695]) {
      bar(steel, V(x, 0.392, z), V(x, 0.47, z), 0.031);
      bar(alloy, V(x - 0.04, 0.47, z), V(x + 0.04, 0.47, z), 0.02, 6);
    }
    const hose = [
      V(x, 0.411, -0.64),
      V(s * 0.174, 0.405, -1.09),
      V(s * 0.154, 0.385, -1.54),
      V(s * 0.31, 0.364, -1.69),
      V(s * 0.615, 0.355, -1.66),
    ];
    add(
      carbon,
      new T.TubeGeometry(new T.CatmullRomCurve3(hose), 26, 0.008, 6, false),
    );
  }
  for (const [color, parts] of batch) {
    const o = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({
        color,
        metalness: color === carbon ? 0.3 : 0.73,
        roughness: 0.36,
      }),
    );
    o.name = "Suspension_core_" + color;
    o.userData.part = [
      "Front bulkhead",
      "The wishbones and pushrods meet the front structure. Coil springs and dampers show an illustrative inboard layout.",
    ];
    o.castShadow = o.receiveShadow = true;
    car.add(o);
    parts.forEach((g) => g.dispose());
  }
}
