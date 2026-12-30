import * as T from "./vendor/three.module.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
import { parts, joints, hardwareIndex } from "./systems.js";

const V = (...a) => new T.Vector3(...a),
  up = V(0, 1, 0),
  axis = (a) => new T.Quaternion().setFromUnitVectors(up, V(...a).normalize());
const smooth = (v, d = 0) => T.MathUtils.smoothstep(v, d, 1);
function panel(points, depth, r = 0, holes = []) {
  const shape = new T.Shape(points.map((p) => new T.Vector2(...p)));
  for (const [x, y, R] of holes)
    shape.holes.push(new T.Path().absarc(x, y, R, 0, Math.PI * 2, true));
  return new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * r,
    bevelEnabled: r > 0,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
    curveSegments: 8,
  }).translate(0, 0, r - depth / 2);
}
function sweep(rows) {
  const geometry = new T.BufferGeometry(),
    faces = [],
    points = [];
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const k = points.length / 3,
        n = rows[j].length;
      points.push(...rows[j][i]);
      if (i && j) faces.push(k - n - 1, k - 1, k, k, k - n, k - n - 1);
    }
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}
function tube(points, r, n = 8) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points),
    Math.max(8, points.length * 4),
    r,
    n,
    false,
  );
}
function helix(r, pitch, turns, w, steps = 15) {
  const points = Array.from({ length: turns * steps + 1 }, (_, i) =>
    V(
      r * Math.cos((i * 2 * Math.PI) / steps),
      (pitch * i) / steps,
      -r * Math.sin((i * 2 * Math.PI) / steps),
    ),
  );
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points),
    points.length - 1,
    w,
    5,
    false,
  );
}
function form([code, , p, a, r, h, n]) {
  switch (code) {
    case "shaft":
      return new T.CylinderGeometry(r, r, h, n)
        .applyQuaternion(axis(a))
        .translate(...p);
    case "ring":
      return new T.TorusGeometry(r, h, 6, 24)
        .rotateX(Math.PI / 2)
        .applyQuaternion(axis(a))
        .translate(...p);
    case "tube":
      return tube(
        a.map((q) => V(...q)),
        p,
      );
    case "coil":
      return helix(r, h, n, 1.5)
        .applyQuaternion(axis(a))
        .translate(...p);
    case "shell":
      return new T.LatheGeometry(
        [
          [a, -h / 2],
          [r, -h / 2],
          [r, h / 2],
          [a, h / 2],
          [a, -h / 2],
        ].map((q) => new T.Vector2(...q)),
        28,
        2.83,
        1.43 * Math.PI,
      )
        .rotateX(Math.PI / 2)
        .translate(...p);
    case "dome":
      return new T.SphereGeometry(1, 22, 14).scale(...a).translate(...p);
    case "plate":
      return panel(p, r, 0.75, h).translate(0, 0, a);
    case "box": {
      const [x, y, z] = a.map((k) => k / 2),
        b = Math.min(x * 0.6, y * 0.6, z * 0.6, r);
      const g =
        b > 1
          ? panel(
              [
                [-x + 2 * b, -y + b],
                [x - 2 * b, -y + b],
                [x - b, -y + 2 * b],
                [x - b, y - 2 * b],
                [x - 2 * b, y - b],
                [-x + 2 * b, y - b],
                [-x + b, y - 2 * b],
                [-x + b, -y + 2 * b],
              ],
              z * 2,
              b,
            )
          : new T.BoxGeometry(...a);
      return g
        .rotateX(h[0])
        .rotateY(h[1])
        .rotateZ(h[2])
        .translate(...p);
    }
    case "seat":
      return sweep(
        p.map(([z, y, w, h]) =>
          Array.from({ length: 23 }, (_, i) => {
            const t = i / 11 - 1;
            return [
              t * w,
              y + h * t ** 4,
              z - Math.max(0, z - 110) * t ** 4 * 0.36,
            ];
          }),
        ),
      );
    case "flange":
      return panel(
        Array.from({ length: 64 }, (_, i) => [
          r * Math.sin((i * Math.PI) / 32),
          r * Math.cos((i * Math.PI) / 32),
        ]),
        h,
        0.5,
        n,
      )
        .rotateX(-Math.PI / 2)
        .applyQuaternion(axis(a))
        .translate(...p);
    case "stitch": {
      const curve = new T.CatmullRomCurve3(a.map((q) => V(...q)));
      return tube(
        curve.getPoints(25).map((v, i) => {
          const d = curve.getTangent(i / 25);
          return v
            .addScaledVector(
              V(1, 0, 0).addScaledVector(d, -d.x).normalize(),
              p * 0.415,
            )
            .add(V(0, 1.1, 0));
        }),
        0.65,
        4,
      );
    }
    case "webbing": {
      const curve = new T.CatmullRomCurve3(a.map((q) => V(...q))),
        points = curve.getPoints(30);
      return sweep(
        points.map((q, i) => {
          const d = curve.getTangent(i / 30),
            w = V(1, 0, 0)
              .addScaledVector(d, -d.x)
              .normalize()
              .multiplyScalar(p * 0.5);
          return [-1, -0.87, 0.87, 1].map((k, j) =>
            q
              .clone()
              .addScaledVector(w, k)
              .add(V(0, j === 0 || j === 3 ? -2 : 1, 0))
              .toArray(),
          );
        }),
      );
    }
    default:
      throw Error(code);
  }
}
// The same packet can be built in a module worker or during offline fallback.
export function packets(input = parts) {
  return input.flatMap((part) => {
    const batches = [[], []];
    for (const op of part.ops) {
      const g = form(op),
        color = new T.Color(op[1]),
        pos = g.attributes.position;
      const c = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) color.toArray(c, i * 3);
      g.setAttribute("color", new T.BufferAttribute(c, 3));
      g.deleteAttribute("uv");
      if (!g.index) g.setIndex(Array.from({ length: pos.count }, (_, i) => i));
      batches[+[0xbac1c6, 0x646e79, 0xd39848].includes(op[1])].push(g);
    }
    return batches.flatMap((gs, metal) => {
      if (!gs.length) return [];
      const g = mergeGeometries(gs),
        { position, normal, color } = g.attributes;
      // Precompute culling bounds before transferring the buffers.
      g.computeBoundingSphere();
      return [
        {
          sphere: g.boundingSphere,
          id: part.id,
          metal,
          index: g.index.array,
          position: position.array,
          normal: normal.array,
          color: color.array,
        },
      ];
    });
  });
}
if (typeof WorkerGlobalScope !== "undefined" && self.name === "apex-install") {
  const data = packets(parts.filter((p) => p.section >= 2));
  self.postMessage(
    data,
    data.flatMap((p) => [
      p.index.buffer,
      p.position.buffer,
      p.normal.buffer,
      p.color.buffer,
    ]),
  );
  self.close();
}
function material(color, metalness = 0.68, roughness = 0.32) {
  return new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: T.DoubleSide,
  });
}
function lathe(profile, n = 64) {
  return new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    n,
  );
}
function boltMesh() {
  // Unified unit shank and external hex with a recessed drive and flange.
  return mergeGeometries([
    new T.CylinderGeometry(0.46, 0.41, 3, 10).translate(0, -1.5, 0),
    new T.CylinderGeometry(0.99, 0.99, 0.17, 16).translate(0, 0.085, 0),
    lathe(
      [
        [0.34, 0.43],
        [0.34, 0.83],
        [0.79, 0.83],
        [0.86, 0.76],
        [0.86, 0.17],
      ],
      6,
    ),
    new T.CylinderGeometry(0.35, 0.35, 0.4, 6).translate(0, 0.31, 0),
  ]);
}
const silver = 0xa8b5be,
  bronze = 0xc68847,
  graphite = 0x3a4551;
function jointDetail(j) {
  const root = new T.Group(),
    pin = j.style === "pin",
    nut = j.style === "nut",
    bobbin = j.style === "bobbin";
  const d = j.d,
    l = j.length,
    pitch = d * 0.15;
  function add(g, c, travel) {
    const m = new T.Mesh(g, material(c));
    m.castShadow = m.receiveShadow = true;
    m.userData.travel = travel;
    root.add(m);
  }
  const cylinder = (r, h, y, c, t, n = 56) =>
    add(new T.CylinderGeometry(r, r, h, n).translate(0, y, 0), c, t);
  const sleeve = (r, R, h, base, c, t, n = 64) => {
    const k = Math.min((R - r) * 0.23, h * 0.16);
    add(
      lathe(
        [
          [r, 0],
          [R - k, 0],
          [R, k],
          [R, h - k],
          [R - k, h],
          [r, h],
          [r, 0],
        ].map(([x, y]) => [x, y + base]),
        n,
      ),
      c,
      t,
    );
  };
  const lift = l * 0.53;
  if (j.source === "terminal") {
    // Section through an annular coupling. Electrical contacts are inside a
    // socket insert. A fluid union instead retains a through bore.
    const electric = j.style === "collar";
    sleeve(0.43 * d, 0.6 * d, 1.12 * d, -0.62 * d, graphite, -0.34 * lift);
    sleeve(0.6 * d, 0.82 * d, 0.39 * d, -0.38 * d, silver, -0.34 * lift, 6);
    add(
      helix(0.613 * d, 0.088 * d, 5, 0.039 * d, 24).translate(0, 0.028 * d, 0),
      bronze,
      -0.34 * lift,
    );
    sleeve(
      0.68 * d,
      0.89 * d,
      0.83 * d,
      0,
      silver,
      0.76 * lift,
      electric ? 48 : 6,
    );
    sleeve(0.61 * d, 0.94 * d, 0.12 * d, 0.83 * d, bronze, 0.76 * lift);
    sleeve(0.44 * d, 0.64 * d, 0.13 * d, 0.52 * d, 0x27211e, 0.21 * lift);
    sleeve(0.44 * d, 0.59 * d, 0.68 * d, 0.95 * d, graphite, 1.16 * lift);
    if (electric) {
      cylinder(0.43 * d, 0.41 * d, 0.24 * d, 0x22282d, -0.34 * lift);
      for (let i = 0; i < 7; i++) {
        const a = (i * 2 * Math.PI) / 7;
        add(
          new T.CylinderGeometry(0.055 * d, 0.055 * d, 0.54 * d, 12).translate(
            0.26 * d * Math.cos(a),
            0.69 * d,
            0.26 * d * Math.sin(a),
          ),
          bronze,
          -0.34 * lift,
        );
      }
    }
    root.scale.setScalar(0.001);
    root.position.y = 0.45;
    return root;
  }

  if (!pin) {
    const turns = Math.max(3, Math.floor((l * 0.76) / pitch));
    add(
      helix(0.457 * d, pitch, turns, 0.046 * d, 26).translate(
        0,
        -l + 0.07 * d,
        0,
      ),
      silver,
      lift,
    );
    cylinder(0.432 * d, l - 0.06 * d, -l / 2, graphite, lift);
    cylinder(0.5 * d, 0.19 * l, -0.095 * l, silver, lift);
  } else cylinder(0.5 * d, l, -l / 2, silver, lift);
  if (nut) {
    sleeve(0.54 * d, 0.94 * d, 0.68 * d, -0.52 * d, silver, -lift * 0.55, 6);
    sleeve(0.53 * d, 1.04 * d, 0.14 * d, -0.66 * d, 0xd94719, -lift * 0.55);
    cylinder(0.76 * d, 0.24 * d, 0.12 * d, graphite, lift);
  } else if (j.style === "socket") {
    sleeve(0.34 * d, 0.84 * d, 0.84 * d, 0, silver, lift);
    sleeve(0.292 * d, 0.399 * d, 0.49 * d, 0.32 * d, graphite, lift, 6);
    cylinder(0.34 * d, 0.36 * d, 0.18 * d, graphite, lift);
  } else cylinder(0.89 * d, 0.65 * d, 0.325 * d, silver, lift, pin ? 64 : 6);
  if (!nut)
    sleeve(0.52 * d, 1.09 * d, 0.15 * d, -0.15 * d, bronze, lift * 0.32);
  if (!bobbin && !nut) {
    const grip = l - (pin ? 0.61 : 1.1) * d;
    if (grip > 0) {
      const section = grip * 0.48;
      for (const [i, c] of [0x545e65, 0x283440].entries()) {
        const r = d * 1.48;
        const tab = panel(
          [
            [-r, -r],
            [r, -r],
            [r, r],
            [0, r * 1.18],
            [-r, r],
          ],
          section,
          0.05 * d,
          [[0, 0, d * 0.58]],
        );
        tab
          .rotateX(-Math.PI / 2)
          .translate(0, -0.16 * d - (i + 0.5) * section, 0);
        add(tab, c, -lift * (0.05 + i * 0.31));
      }
    }
  }
  if (bobbin) {
    sleeve(0.53 * d, 1.01 * d, 1.76 * d, -2.08 * d, bronze, 0);
    sleeve(0.51 * d, 1.29 * d, 0.19 * d, -2.24 * d, silver, -lift * 0.34);
  }
  if (pin) {
    const points = Array.from({ length: 40 }, (_, i) =>
      V(
        0.61 * d * Math.cos(i * 0.14),
        -l + 0.25 * d,
        0.61 * d * Math.sin(i * 0.14),
      ),
    );
    add(tube(points, 0.086 * d), bronze, -lift * 0.68);
  } else if (!nut) {
    sleeve(
      0.52 * d,
      0.96 * d,
      0.71 * d,
      -l + 0.17 * d,
      graphite,
      -lift * 0.76,
      6,
    );
    sleeve(0.52 * d, 0.75 * d, 0.14 * d, -l + 0.03 * d, bronze, -lift * 0.76);
  }
  root.scale.setScalar(0.001);
  root.position.y = 0.45;
  return root;
}

export function installation(scene, car) {
  const root = new T.Group();
  root.scale.setScalar(0.001);
  scene.add(root);
  const nodes = parts.map((p) => {
    const g = new T.Group();
    g.name = p.name;
    root.add(g);
    return g;
  });
  const bolts = new T.InstancedMesh(
    boltMesh(),
    material(silver),
    joints.length,
  );
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 9, 6),
    material(0xffffff, 0.15),
    joints.length,
  );
  root.add(bolts, dots);
  bolts.visible = dots.visible = false;
  let worker,
    ready = false,
    custom,
    filtered = [],
    mode = -1;
  const focus = new T.Group();
  scene.add(focus);
  const ghost = new T.Group();
  scene.add(ghost);
  const veil = new T.MeshBasicMaterial({
    color: 0x434c55,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    side: T.FrontSide,
  });
  car.updateMatrixWorld(true);
  car.traverse((o) => {
    if (
      !o.isMesh ||
      /Powertrain|Suspension_core|Trim|Brake|Caliper|disc|panel|strake|Suspension/.test(
        o.name,
      )
    )
      return;
    const m = new T.Mesh(o.geometry, veil);
    m.matrixAutoUpdate = false;
    m.matrix.copy(o.matrixWorld);
    ghost.add(m);
  });
  ghost.visible = false;
  const anchors = joints.map((j) =>
    j.mount ? car.getObjectByName(j.mount) : null,
  );
  function stop() {
    worker?.terminate();
    worker = null;
  }
  function init(data) {
    if (ready) return;
    stop();
    populate(data || packets(parts.filter((p) => p.section >= 2)));
    ready = true;
  }
  function populate(data) {
    for (const { id, index, metal, sphere, ...attrs } of data) {
      const geom = new T.BufferGeometry();
      geom.boundingSphere = new T.Sphere().copy(sphere);
      geom.setIndex(new T.BufferAttribute(index, 1));
      for (const [key, array] of Object.entries(attrs))
        geom.setAttribute(key, new T.BufferAttribute(array, 3));
      const mat = material(0xffffff, metal ? 0.79 : 0.21, metal ? 0.31 : 0.47);
      mat.vertexColors = true;
      const m = new T.Mesh(geom, mat);
      m.userData.component = id;
      m.castShadow = m.receiveShadow = true;
      nodes[id].add(m);
    }
  }
  populate(packets(parts.filter((p) => p.section < 2)));
  try {
    worker = new Worker(import.meta.url, {
      type: "module",
      name: "apex-install",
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
  function disposeDetail() {
    if (!custom) return;
    custom.children.forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    focus.remove(custom);
    custom = null;
  }
  const base = joints.map((j) => V(...j.p)),
    rot = joints.map((j) => axis(j.a)),
    tmp = new T.Matrix4();
  function hardware(t, full, bare = false) {
    filtered = [];
    for (const [i, j] of joints.entries()) {
      if (j.source === "terminal") continue;
      const node = nodes[j.part];
      if (
        !node?.visible &&
        !(
          full &&
          j.source === "attachment" &&
          (!bare || j.system === "Suspension")
        )
      )
        continue;
      const pos = base[i].clone();
      if (node) pos.add(node.position);
      else if (anchors[i]) pos.addScaledVector(anchors[i].position, 1000);
      pos.addScaledVector(
        V(...j.a),
        smooth(t, 0.5) * (full ? 42 : Math.max(j.length * 1.35, 30)),
      );
      bolts.setMatrixAt(
        filtered.length,
        tmp.compose(pos, rot[i], V(j.d, j.length / 3, j.d)),
      );
      filtered.push(i);
    }
    bolts.visible = !!filtered.length;
    bolts.count = filtered.length;
    bolts.instanceMatrix.needsUpdate = true;
    bolts.boundingSphere = bolts.boundingBox = null;
  }
  function clear() {
    mode = -1;
    ghost.visible = dots.visible = root.visible = bolts.visible = false;
    disposeDetail();
  }
  clear();
  function whole(t, enabled, bare = false) {
    if (!enabled) {
      if (mode === -1) root.visible = false;
      return;
    }
    const closed = !t && !bare;
    if (!closed) init();
    root.visible = true;
    const u = smooth(t, 0.13);
    for (const p of parts) {
      const n = nodes[p.id];
      n.visible = !closed || p.section <= 1;
      n.position.set(...p.home).multiplyScalar(u);
      if (bare) {
        const [x, y, z] = [
          [550, 395, -300],
          [597, 391, -598],
          [-795, 560, 0],
          [156, 315, -229],
          [-627, 290, 11],
          [533, 100, 391],
          [514, 84, -201],
        ][p.section];
        n.position.addScaledVector(V(x, y, z), u);
      }
      n.children.forEach((m) => m.material.emissive.setHex(0));
    }
    hardware(t, !closed, bare);
  }
  function show({ section, item, only, t, category, route }) {
    mode = section;
    const map = section === hardwareIndex;
    ghost.visible = dots.visible = map && !only;
    root.visible = !map || !only;
    bolts.visible = false;
    const bounds = new T.Box3();
    if (map && only) {
      if (custom?.name !== joints[item].id) {
        disposeDetail();
        custom = jointDetail(joints[item]);
        custom.name = joints[item].id;
        focus.add(custom);
      }
      for (const m of custom.children)
        m.position.y = m.userData.travel * smooth(t);
      return bounds.setFromObject(custom);
    }
    disposeDetail();
    nodes.forEach((n) => (n.visible = false));
    if (map) {
      filtered = [];
      for (const [i, j] of joints.entries()) {
        if (category && category !== j.system) continue;
        const d = i === item ? 58 : Math.max(16, Math.min(31, j.d * 2.8));
        dots.setMatrixAt(
          filtered.length,
          tmp.makeScale(d, d, d).setPosition(base[i]),
        );
        dots.setColorAt(
          filtered.length,
          new T.Color(i === item ? 0xff3e02 : category ? 0x166778 : 0x555f68),
        );
        filtered.push(i);
      }
      dots.count = filtered.length;
      dots.instanceMatrix.needsUpdate = true;
      dots.instanceColor.needsUpdate = true;
      dots.boundingSphere = dots.boundingBox = null;
      return bounds.setFromObject(ghost);
    }
    init();
    if (route) {
      const line = new T.Group();
      custom = line;
      focus.add(line);
      const g = tube(
        route.points.map((p) => V(...p)),
        route.radius,
        14,
      );
      line.add(new T.Mesh(g, material(route.color, 0.31)));
      for (const pts of [route.points, [...route.points].reverse()]) {
        const v = V(...pts[0]),
          dir = V(...pts[1])
            .sub(v)
            .normalize();
        for (const [radius, l, x, c, n] of [
          [1.9, 1.4, 0, silver, 6],
          [1.42, 1.6, 1.5, bronze, 16],
          [1.14, 1.4, 3, graphite, 20],
        ]) {
          const geo = new T.CylinderGeometry(
            radius * route.radius,
            radius * route.radius,
            l * route.radius,
            n,
          );
          geo.applyQuaternion(axis(dir.toArray())).translate(
            ...v
              .clone()
              .addScaledVector(dir, x * route.radius)
              .toArray(),
          );
          line.add(new T.Mesh(geo, material(c)));
        }
      }
      line.scale.setScalar(0.001);
      return bounds.setFromObject(line);
    }
    for (const p of parts) {
      if (p.section !== section || (only && item !== p.id)) continue;
      const n = nodes[p.id];
      n.visible = true;
      n.position.set(...p.move).multiplyScalar(smooth(t));
      for (const mesh of n.children)
        mesh.material.emissive.setHex(p.id === item && !only ? 0x792509 : 0);
      bounds.expandByObject(n);
    }
    hardware(t, false);
    if (bolts.visible) bounds.expandByObject(bolts);
    return bounds;
  }
  function hit(ray) {
    if (!root.visible) return;
    const all = [];
    root.traverseVisible((m) => {
      if (m.isMesh) all.push(m);
    });
    const result = ray.intersectObjects(all, false)[0];
    if (!result) return;
    const { object, instanceId, distance } = result;
    const id = object.userData.component;
    return {
      distance,
      section: id == null ? hardwareIndex : parts[id].section,
      item: id ?? filtered[instanceId],
    };
  }
  return {
    show,
    clear,
    whole,
    hit,
    dispose() {
      stop();
      disposeDetail();
      dots.dispose();
      bolts.dispose();
    },
  };
}
