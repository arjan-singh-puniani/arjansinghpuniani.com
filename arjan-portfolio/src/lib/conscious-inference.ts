export type Gaussian = { mean: number; sd: number };

export const TAU = 2 * Math.PI;

export function gaussianDensity(x: number, { mean, sd }: Gaussian) {
  return Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(TAU));
}

export function combineGaussianCues(a: Gaussian, b: Gaussian): Gaussian {
  const precisionA = 1 / a.sd ** 2;
  const precisionB = 1 / b.sd ** 2;
  const precision = precisionA + precisionB;
  return {
    mean: (a.mean * precisionA + b.mean * precisionB) / precision,
    sd: 1 / Math.sqrt(precision),
  };
}

export function gaussianKL(q: Gaussian, p: Gaussian) {
  const logRatio = Math.log(q.sd / p.sd);
  const offset = (q.mean - p.mean) / p.sd;
  return (Math.expm1(2 * logRatio) + offset ** 2) / 2 - logRatio;
}

export function approachGaussianOptimum(q: Gaussian, p: Gaussian, progress: number): Gaussian {
  return {
    mean: (1 - progress) * q.mean + progress * p.mean,
    sd: Math.exp((1 - progress) * Math.log(q.sd) + progress * Math.log(p.sd)),
  };
}

export function interferometer(degrees: number, visibility: number) {
  const phase = degrees * TAU / 360;
  const real = visibility * Math.cos(phase);
  const imag = visibility * Math.sin(phase);
  return {
    real, imag,
    p0: (1 + real) / 2,
    p1: (1 - real) / 2,
    eigenvalues: [(1 + visibility) / 2, (1 - visibility) / 2],
  };
}

export function policyPrefixes(actions: number, horizon: number) {
  // Render at most 1 + 5 + 25 nodes, while counting all open-loop sequences.
  const depth = Math.min(horizon, 2);
  return { count: actions ** horizon, depth, levels: Array.from({ length: depth + 1 }, (_, i) => actions ** i) };
}

export function pathComparison(count: number, beta: number, degrees: number) {
  // Uniform reference measure and dimensionless costs Cj = j.
  const weights = Array.from({ length: count }, (_, i) => Math.exp(-beta * i));
  const partition = weights.reduce((sum, weight) => sum + weight, 0);
  const paths = weights.map((weight, i) => {
    const phase = i * degrees * TAU / 360;
    return { weight: weight / partition, real: Math.cos(phase) / count, imag: Math.sin(phase) / count };
  });
  const real = paths.reduce((sum, path) => sum + path.real, 0);
  const imag = paths.reduce((sum, path) => sum + path.imag, 0);
  return { paths, real, imag, outputProbability: real ** 2 + imag ** 2 };
}

export function resonantTransfer(timeMs: number, hz: number, gammaRatio: number) {
  const t = TAU * hz * timeMs / 1000;
  const damping = gammaRatio / 2;
  const discriminant = 1 - damping ** 2;
  let z: number;

  if (Math.abs(discriminant) < 1e-10) {
    z = Math.exp(-t) * (1 + t);
  } else if (discriminant > 0) {
    const frequency = Math.sqrt(discriminant);
    z = Math.exp(-damping * t) * (Math.cos(frequency * t) + damping / frequency * Math.sin(frequency * t));
  } else {
    const rate = Math.sqrt(-discriminant);
    z = Math.exp(-damping * t) * (Math.cosh(rate * t) + damping / rate * Math.sinh(rate * t));
  }
  return (1 - z) / 2;
}

export function resonantTimes(hz: number, gammaRatio: number) {
  return { coherenceMs: 1000 / (TAU * hz * gammaRatio), transferMs: 500 / hz };
}

export const HBAR = 1.054571817e-34;

export function reductionScale(milliseconds: number) {
  const frequency = 1000 / milliseconds;
  return { joules: HBAR * frequency, frequency };
}

export const PROTOFILAMENTS = 13;

export function projectTubulin(orbit: number, tilt: number) {
  const theta = orbit * TAU / 360;
  const pitch = tilt * TAU / 360;
  return Array.from({ length: PROTOFILAMENTS * 10 }, (_, index) => {
    const filament = Math.floor(index / 10);
    const subunit = index % 10;
    const angle = theta + filament * TAU / PROTOFILAMENTS;
    const axial = 4 * (subunit - 4.5) + (filament - 6) * 12 / PROTOFILAMENTS;
    const radial = 10.5 * Math.cos(angle);
    return {
      index, filament, subunit,
      x: axial * Math.cos(pitch) - radial * Math.sin(pitch),
      y: 10.5 * Math.sin(angle),
      depth: axial * Math.sin(pitch) + radial * Math.cos(pitch),
    };
  }).sort((a, b) => a.depth - b.depth);
}
