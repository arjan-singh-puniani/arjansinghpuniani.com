import { describe, expect, it } from "vitest";
import {
  approachGaussianOptimum, combineGaussianCues, gaussianDensity, gaussianKL, HBAR,
  interferometer, pathComparison, policyPrefixes, projectTubulin, reductionScale,
  resonantTimes, resonantTransfer, TAU,
} from "@/lib/conscious-inference";

describe("Gaussian perception and variational inference", () => {
  it("combines independent cues with the required default values, symmetrically", () => {
    const a = { mean: 35, sd: 12 };
    const b = { mean: 65, sd: 18 };
    const result = combineGaussianCues(a, b);
    expect(result.mean).toBeCloseTo(44.230769230769, 10);
    expect(result.sd).toBeCloseTo(9.984603532054, 10);
    expect(result).toEqual(combineGaussianCues(b, a));
    expect(1 / result.sd ** 2).toBeCloseTo(1 / a.sd ** 2 + 1 / b.sd ** 2, 12);
    expect(combineGaussianCues({ ...a, sd: 5 }, b).mean).toBeLessThan(result.mean);
  });

  it("averages equally precise cues and keeps all slider corners finite and sharper than either input", () => {
    const equal = combineGaussianCues({ mean: 10, sd: 5 }, { mean: 90, sd: 5 });
    expect(equal.mean).toBeCloseTo(50, 12);
    expect(equal.sd).toBeCloseTo(5 / Math.SQRT2, 12);
    for (const meanA of [10, 90]) for (const meanB of [10, 90]) {
      for (const sdA of [5, 30]) for (const sdB of [5, 30]) {
        const posterior = combineGaussianCues({ mean: meanA, sd: sdA }, { mean: meanB, sd: sdB });
        expect(posterior.mean).toBeGreaterThanOrEqual(Math.min(meanA, meanB) - 1e-10);
        expect(posterior.mean).toBeLessThanOrEqual(Math.max(meanA, meanB) + 1e-10);
        expect(posterior.sd).toBeLessThan(Math.min(sdA, sdB));
        expect(posterior.sd).toBeGreaterThan(0);
      }
    }
  });

  it("uses normalized densities and the exact Gaussian KL", () => {
    const p = { mean: 50, sd: 10 };
    const q = { mean: 27, sd: 19 };
    let mass = 0;
    let divergence = 0;
    for (let x = q.mean - 10 * q.sd; x <= q.mean + 10 * q.sd; x += .1) {
      const density = gaussianDensity(x, q);
      mass += .1 * density;
      divergence += .1 * density * Math.log(density / gaussianDensity(x, p));
    }
    expect(mass).toBeCloseTo(1, 10);
    expect(divergence).toBeCloseTo(gaussianKL(q, p), 10);
    expect(gaussianKL(p, p)).toBe(0);
    for (const mean of [10, 90]) for (const sd of [3, 30]) {
      let previous = gaussianKL({ mean, sd }, p);
      for (let frame = 1; frame <= 20; frame++) {
        const gap = gaussianKL(approachGaussianOptimum({ mean, sd }, p, frame / 20), p);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(previous);
        previous = gap;
      }
      expect(previous).toBeCloseTo(0, 12);
    }
  });
});

describe("Policy and path models", () => {
  it("counts all policies but only allocates bounded visual prefixes", () => {
    expect(policyPrefixes(2, 1)).toEqual({ count: 2, depth: 1, levels: [1, 2] });
    expect(policyPrefixes(5, 20)).toEqual({ count: 95367431640625, depth: 2, levels: [1, 5, 25] });
  });

  it("preserves the two-path trace and positivity through coherent and incoherent limits", () => {
    expect(interferometer(0, 1).p0).toBe(1);
    expect(interferometer(180, 1).p0).toBe(0);
    expect(interferometer(90, 1).p0).toBeCloseTo(.5, 12);
    expect(interferometer(360, 1).p0).toBe(1);
    for (const degrees of [0, 90, 180, 270, 360]) {
      expect(interferometer(degrees, 0).p0).toBe(.5);
      for (const visibility of [0, .4, 1]) {
        const { p0, p1, real, imag, eigenvalues } = interferometer(degrees, visibility);
        expect(p0 + p1).toBeCloseTo(1, 12);
        expect(eigenvalues[0] + eigenvalues[1]).toBeCloseTo(1, 12);
        expect(Math.min(p0, p1, ...eigenvalues)).toBeGreaterThanOrEqual(0);
        expect(Math.hypot(real, imag)).toBeCloseTo(visibility, 12);
      }
    }
  });

  it("normalizes classical weights and produces constructive and destructive quantum interference", () => {
    const aligned = pathComparison(5, 0, 0);
    expect(aligned.paths.every((path) => path.weight === .2)).toBe(true);
    expect(aligned.outputProbability).toBeCloseTo(1, 12);
    expect(pathComparison(5, 2, 72).outputProbability).toBeCloseTo(0, 12);
    const weighted = pathComparison(5, 2, 180);
    expect(weighted.paths[0].weight).toBeGreaterThan(.2);
    expect(weighted.paths.reduce((sum, path) => sum + path.weight, 0)).toBeCloseTo(1, 12);
    expect(weighted.outputProbability).toBeCloseTo(1 / 25, 12);
  });
});

describe("Resonant open-system dynamics", () => {
  it("matches coherent, critical and initial population limits", () => {
    for (const hz of [5, 20, 50]) {
      expect(resonantTransfer(500 / hz, hz, 0)).toBeCloseTo(1, 12);
      expect(resonantTimes(hz, 0).coherenceMs).toBe(Infinity);
      for (const ratio of [0, .4, 2 - 1e-7, 2, 2 + 1e-7, 3]) {
        expect(resonantTransfer(0, hz, ratio)).toBe(0);
        for (let ms = 0; ms <= 200; ms++) {
          const p = resonantTransfer(ms, hz, ratio);
          expect(p).toBeGreaterThanOrEqual(0);
          expect(p).toBeLessThanOrEqual(1);
        }
      }
    }
    const t = TAU * .02 * 20;
    const critical = (1 - Math.exp(-t) * (1 + t)) / 2;
    expect(resonantTransfer(20, 20, 2)).toBeCloseTo(critical, 12);
    expect(resonantTransfer(20, 20, 2 - 1e-7)).toBeCloseTo(critical, 7);
    expect(resonantTransfer(20, 20, 2 + 1e-7)).toBeCloseTo(critical, 7);
  });

  it("agrees with independent integration of the resonant Bloch equations", () => {
    const frequency = 20;
    const elapsed = .063;
    const step = elapsed / 2048;
    const omega = TAU * frequency;
    for (const ratio of [0, .4, 2, 3]) {
      let state = [0, 1];
      const rate = ([y, z]: number[]) => [-omega * (z + ratio * y), omega * y];
      const advance = (a: number[], d: number[], interval: number) => a.map((value, i) => value + d[i] * interval);
      for (let i = 0; i < 2048; i++) {
        const k1 = rate(state);
        const k2 = rate(advance(state, k1, step / 2));
        const k3 = rate(advance(state, k2, step / 2));
        const k4 = rate(advance(state, k3, step));
        state = state.map((value, j) => value + step * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]) / 6);
      }
      const [y, z] = state;
      expect(resonantTransfer(elapsed * 1000, frequency, ratio)).toBeCloseTo((1 - z) / 2, 9);
      expect(Math.hypot(y, z)).toBeLessThanOrEqual(1 + 1e-9);
      expect((1 + z) / 2 + (1 - z) / 2).toBeCloseTo(1, 12);
    }
  });
});

describe("Structure and proposed reduction", () => {
  it("projects 13 protofilaments of five dimers without changing topology during orbit", () => {
    const side = projectTubulin(0, 0);
    const turned = projectTubulin(180, 65);
    expect(side).toHaveLength(130);
    expect(new Set(side.map(({ filament }) => filament)).size).toBe(13);
    expect(turned.map(({ index }) => index).sort()).toEqual(side.map(({ index }) => index).sort());
    expect(turned.every(({ x, y, depth }) => [x, y, depth].every(Number.isFinite))).toBe(true);
    const filament = side.filter(({ filament }) => filament === 0);
    expect(filament).toHaveLength(10);
    expect(filament[2].x - filament[0].x).toBeCloseTo(8, 12);
  });

  it("converts milliseconds to seconds and reports the required energy and rate", () => {
    expect(reductionScale(25).joules / 1e-33).toBeCloseTo(4.218287268, 10);
    expect(reductionScale(25).frequency).toBe(40);
    for (const interval of [5, 500]) {
      const { joules, frequency } = reductionScale(interval);
      expect(joules * interval / 1000 / HBAR).toBeCloseTo(1, 12);
      expect(frequency * interval / 1000).toBeCloseTo(1, 12);
    }
  });

  it("checks diagonal correspondence and the dephasing penalty for a qubit", () => {
    const entropy = (p: number) => -p * Math.log(p) - (1 - p) * Math.log(1 - p);
    const population = .3;
    const reference = .4;
    const crossEntropy = -population * Math.log(reference) - (1 - population) * Math.log(1 - reference);
    const classical = population * Math.log(population / reference) + (1 - population) * Math.log((1 - population) / (1 - reference));
    const quantum = (coherence: number) => {
      const separation = Math.hypot(2 * population - 1, 2 * coherence);
      return crossEntropy - entropy((1 + separation) / 2);
    };
    expect(quantum(0)).toBeCloseTo(classical, 12);
    expect(quantum(.2)).toBeGreaterThan(quantum(0));
    expect(quantum(0)).toBeGreaterThanOrEqual(0);
  });
});
