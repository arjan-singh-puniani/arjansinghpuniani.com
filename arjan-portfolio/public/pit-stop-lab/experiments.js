import * as T from "./vendor/three.module.js";
const v = (...xyz) => new T.Vector3(...xyz);
const amber = 0xff794a,
  blue = 0x65daf7;
function arrow(group, origin, direction, length, color) {
  if (length < 0.001) return;
  const head = Math.min(0.084, length * 0.32);
  group.add(
    new T.ArrowHelper(
      direction.normalize(),
      origin,
      length,
      color,
      head,
      head * 0.48,
    ),
  );
}
function oval(group, position, scale, color) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(1, 36, 24),
    new T.MeshStandardMaterial({ color, roughness: 0.35 }),
  );
  mesh.scale.set(...scale);
  mesh.position.copy(position);
  group.add(mesh);
}
export function overlays(scene, car) {
  const group = new T.Group();
  scene.add(group);
  const wheels = ["FL", "FR", "RL", "RR"].map((k) =>
    car.getObjectByName("Wheel_" + k),
  );
  function clear() {
    group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    group.clear();
    wheels.forEach((w) => {
      w.rotation.y = 0;
    });
  }
  function flow({ speed, height, angle }, r) {
    clear();
    if (!speed) return;
    // Schematic paths, displaced around the envelope. Not a velocity solution.
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.226,
        y = 1.25 - 0.098 * Math.abs(i),
        kick = 0.15 + angle * 0.014;
      const path = new T.CatmullRomCurve3([
        v(x, 0.4, -3.28),
        v(x, 0.42 + kick, -2.31),
        v(x, Math.max(y, 0.835), -1.48),
        v(x, y, 0.24),
        v(x, Math.max(y, 0.87), 1.41),
        v(x, Math.abs(i) < 4 ? 1.26 : 0.92, 2.45),
        v(x * 1.1, 1.12 + kick, 3.25),
      ]);
      const material = new T.LineBasicMaterial({
        color: blue,
        transparent: true,
        opacity: 0.22 + speed / 600,
      });
      group.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints(path.getPoints(80)),
          material,
        ),
      );
      arrow(
        group,
        path.getPoint(0.32),
        path.getTangent(0.32),
        speed / 1050,
        blue,
      );
      if (Math.abs(i) < 3) {
        const under = new T.CatmullRomCurve3([
          v(x, 0.032, -2.92),
          v(x, height / 900, -0.55),
          v(x, height / 900, 1.18),
          v(x, 0.185, 2.25),
          v(x, 0.36, 3.28),
        ]);
        group.add(
          new T.Line(
            new T.BufferGeometry().setFromPoints(under.getPoints(60)),
            material,
          ),
        );
      }
    }
    const front = (r.load * r.balance) / 100;
    for (const [z, f] of [
      [-1.65, front],
      [1.65, r.load - front],
    ])
      arrow(group, v(0, 1.95, z), v(0, -1, 0), f / 10000, amber);
    arrow(group, v(0, 1.55, -1), v(0, 0, 1), r.resistance / 2900, amber);
  }
  function suspension(inputs, r) {
    clear();
    wheels.forEach((wheel, i) => {
      if (i < 2)
        wheel.rotation.y = ((i === 0 ? r.outer : r.inner) * Math.PI) / 180;
      const length = r.wheels[i] / 2900;
      arrow(
        group,
        wheel.position.clone().add(v(0, 0.45 + length, 0)),
        v(0, -1, 0),
        length,
        amber,
      );
    });
  }
  function driver({ braking, lateral }, r) {
    clear();
    const head = v(0, 0.754, 0.075);
    oval(group, v(0, 0.535, 0.098), [0.192, 0.115, 0.181], 0x414750);
    oval(group, v(0, 0.636, 0.097), [0.063, 0.105, 0.073], 0x242429);
    oval(group, head, [0.128, 0.147, 0.148], 0xf0eee8);
    oval(group, v(0, 0.684, 0.042), [0.118, 0.073, 0.144], 0xef5325);
    const visor = new T.Mesh(
      new T.SphereGeometry(
        1,
        48,
        14,
        Math.PI + 0.19,
        Math.PI - 0.38,
        1.21,
        0.58,
      ),
      new T.MeshStandardMaterial({
        color: 0x23344c,
        metalness: 0.74,
        roughness: 0.12,
        side: T.DoubleSide,
      }),
    );
    visor.position.copy(head);
    visor.scale.set(0.134, 0.155, 0.157);
    group.add(visor);
    for (const side of [-1, 1]) {
      oval(
        group,
        v(side * 0.13, 0.767, 0.044),
        [0.006, 0.014, 0.014],
        0x616770,
      );
      oval(
        group,
        v(side * 0.131, 0.767, 0.044),
        [0.007, 0.007, 0.007],
        0x121314,
      );
    }
    for (const side of [-1, 1]) {
      oval(
        group,
        v(side * 0.094, 0.585, 0.057),
        [0.035, 0.041, 0.155],
        0xff4e22,
      );
      const arm = new T.CatmullRomCurve3([
        v(side * 0.145, 0.559, 0.07),
        v(side * 0.192, 0.526, -0.164),
        v(side * 0.125, 0.585, -0.326),
      ]);
      group.add(
        new T.Mesh(
          new T.TubeGeometry(arm, 18, 0.034, 10),
          new T.MeshStandardMaterial({ color: 0x343a45 }),
        ),
      );
    }
    const d = v(lateral, 0, -braking).normalize();
    arrow(
      group,
      head.clone().addScaledVector(d, 0.15),
      d,
      r.force / 680,
      amber,
    );
  }
  function replay(input, { acc }) {
    clear();
    if (acc !== null)
      arrow(
        group,
        v(0, 1.36, 0),
        v(0, 0, -Math.sign(acc)),
        Math.abs(acc) / 22,
        amber,
      );
  }
  function station({ criticalCorner }) {
    clear();
    const wheel = car.getObjectByName("Wheel_" + criticalCorner);
    if (wheel)
      arrow(
        group,
        wheel.position.clone().add(v(0, 0.88, 0)),
        v(0, -1, 0),
        0.45,
        amber,
      );
  }
  return { clear, flow, suspension, driver, replay, station };
}
