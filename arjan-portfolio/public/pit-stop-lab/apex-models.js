import { telemetryAt } from "./pit-wall.js";
export const gravity = 9.80665;
// All coefficients below are authored classroom assumptions. SI except UI inputs.
export function aero({ speed, density, angle, height }) {
  const v = speed / 3.6,
    q = (density * v * v) / 2;
  const front = 0.75 + 0.045 * angle,
    floor = 1.65 * Math.exp(-((height - 25) ** 2) / 3200);
  const lift = front + floor + 0.95,
    drag = 0.81 + 0.0014 * angle ** 2;
  const load = q * lift,
    resistance = q * drag;
  return {
    q,
    load,
    resistance,
    power: (resistance * v) / 1000,
    balance: (100 * (front + 0.43 * floor)) / lift,
    floor: q * floor,
    front: q * front,
  };
}
export function dynamics({ braking, lateral, speed, radius }) {
  const mass = 800,
    weight = mass * gravity,
    h = 0.32,
    L = 3.3,
    t = 1.6;
  const longitudinal = (weight * braking * h) / L,
    side = (weight * lateral * h) / t;
  const front = weight * 0.46 + longitudinal,
    rear = weight - front;
  const wheels = [
    front / 2 + side * 0.46,
    front / 2 - side * 0.46,
    rear / 2 + side * 0.54,
    rear / 2 - side * 0.54,
  ];
  const v = speed / 3.6,
    angle = (d) => (Math.atan(L / d) * 180) / Math.PI;
  return {
    longitudinal,
    side,
    wheels,
    energy: (mass * v * v) / 2000,
    rise: (mass * v * v) / 2 / (4 * 1.5 * 800),
    power: (weight * braking * v) / 1000,
    grip: Math.hypot(braking, lateral) / 1.6,
    inner: angle(radius - t / 2),
    outer: angle(radius + t / 2),
    ratio: (radius + t / 2) / (radius - t / 2),
    travel: longitudinal / 2 / 90,
  };
}
export function occupant({ mass, braking, lateral, delay, speed }) {
  const force = mass * gravity * Math.hypot(braking, lateral);
  return {
    force,
    moment: 0.18 * force,
    distance: ((speed / 3.6) * delay) / 1000,
  };
}
export function acceleration(driver, time) {
  const lo = Math.max(time - 0.4, driver.samples[0].time),
    hi = Math.min(time + 0.4, driver.samples.at(-1).time);
  const a = telemetryAt(driver, lo),
    b = telemetryAt(driver, hi);
  if (
    !a ||
    !b ||
    hi <= lo ||
    driver.samples.some(
      (s, i, r) =>
        i && s.time > lo && r[i - 1].time < hi && s.time - r[i - 1].time > 1.5,
    )
  )
    return null;
  return (b.speed - a.speed) / 3.6 / (hi - lo);
}

// Illustrative front corner. Dimensions in mm, +Z outboard until installation.
// Each row is a removable group with a local exploded displacement, not a service order.
export const catalog = [
  [
    "Upright",
    [-32, 0, -400],
    "The upright locates the bearing housing between the suspension pickups. The carrier takes radial load and the reaction from the fixed caliper.",
  ],
  [
    "Outer race",
    [0, 0, -295],
    "The stationary ring seats in the upright. Local rolling contact concentrates stress into a small patch.",
  ],
  [
    "Balls and cage",
    [0, 0, -196],
    "The separator spaces the rolling elements around the pitch circle. This single row illustrates rolling contact and omits raceway curvature and preload.",
  ],
  [
    "Inner race",
    [0, 0, -123],
    "This ring turns with the hub. The rolling elements transmit load to the stationary outer ring.",
  ],
  [
    "Drive flange",
    [0, 0, -48],
    "Six drive pins transmit torque through the wheel centre. The hollow stub projects through the bell and wheel.",
  ],
  [
    "Disc bell",
    [0, 0, 140],
    "The bell carries torque from the friction ring to the hub. A relieved web reduces rotating mass.",
  ],
  [
    "Floating bobbins",
    [0, 0, 212],
    "Twelve shouldered fasteners couple the bell and ring. A floating attachment allows differential thermal expansion. Joint clearance is schematic.",
  ],
  [
    "Vented rotor",
    [0, 0, 314],
    "Two carbon faces bound 48 radial passages. Air can move from the inner edge outwards. This is illustrative cooling geometry, without a flow or temperature prediction.",
  ],
  [
    "Friction pads",
    [0, 144, 314],
    "The pair bears on opposite faces. Friction torque is approximately μ × total normal force × effective rubbing radius. Lining and backing plate separate the hot face from the pistons.",
  ],
  [
    "Opposed pistons",
    [0, 258, 314],
    "Three pistons per side press on the backing plates. In the ideal static model each piston delivers hydraulic pressure times its face area.",
  ],
  [
    "Caliper bridge",
    [0, 376, 314],
    "The fixed bridge spans the rotor and resists spreading. Stiffness competes with mass and wheel clearance. Hydraulic galleries and seals are simplified.",
  ],
  [
    "Retention hardware",
    [0, 490, 314],
    "Two cross pins locate the pads in the bridge. The spring limits rattle when clamping force falls.",
  ],
];

// The inspection model retains the same crank geometry as the moving study.
// Ideal external spur ratio. The upper wheels freewheel independently.
export function gearPair(index) {
  const input = 13 + index * 2,
    output = 44 - input;
  return { input, output, ratio: -input / output };
}
