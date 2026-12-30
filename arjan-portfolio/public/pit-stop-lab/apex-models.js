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
