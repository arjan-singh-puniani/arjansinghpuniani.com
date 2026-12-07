import { describe, expect, it } from "vitest";
import { blueprint, forms } from "@/lib/preventive-medicine/assessment";
import { cases } from "@/lib/preventive-medicine/cases";
import { labs, therapies } from "@/lib/preventive-medicine/curriculum";
import { absoluteDifference, evidence, evidenceLinks, remainingFraction, trials, type Source } from "@/lib/preventive-medicine/evidence";

function verifySources(ids: readonly Source[]) {
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(evidence[id]?.url).toMatch(/^https:\/\//);
}

describe("Modern Preventive Medicine curriculum", () => {
  it("links each lab, therapy and numerical model to evidence", () => {
    expect(labs.map(lab => lab.number)).toEqual(["01", "02", "03", "04", "05"]);
    for (const lab of labs) {
      verifySources(evidenceLinks.figures[lab.id]);
      if ("lessons" in lab) for (const lesson of lab.lessons) verifySources(lesson.sources);
    }
    for (const therapy of therapies) verifySources([therapy.source]);
    verifySources(evidenceLinks.model.elimination.parameters[0].sources);
  });

  it("keeps non-overlapping assessment forms on a common source-linked blueprint", () => {
    const items = forms.flatMap(form => form.items);
    expect(forms).toHaveLength(3);
    expect(items).toHaveLength(24);
    expect(new Set(items.map(item => item.prompt)).size).toBe(items.length);
    for (const form of forms) {
      expect(form.items).toHaveLength(blueprint.length);
      for (const item of form.items) {
        expect(item.choices[item.answer]).toBeDefined();
        expect(item.choices.every(choice => choice.explanation.length > 0)).toBe(true);
        verifySources(item.sources);
      }
    }
  });

  it("provides a valid route to completion in each fictional case", () => {
    expect(cases.length).toBeGreaterThanOrEqual(5);
    for (const item of cases) {
      verifySources(item.sources);
      const options = item.decisions.map(decision => decision.choices.filter(choice => choice.correct));
      for (const [index, choices] of options.entries()) {
        expect(choices).toHaveLength(1);
        expect(choices[0].next).toBe(index === options.length - 1 ? undefined : index + 1);
      }
    }
  });

  it("preserves published effect types and confidence intervals", () => {
    for (const trial of trials) {
      verifySources([trial.id]);
      expect(trial.registry).toMatch(/^NCT\d{8}$/);
      expect(trial.ci[0]).toBeLessThan(trial.effect);
      expect(trial.ci[1]).toBeGreaterThan(trial.effect);
    }
    const select = trials.find(trial => trial.id === "select")!;
    expect(select.metric).toBe("events");
    expect(select.effect).toBe(0.80);
    expect(absoluteDifference(select.counts, select.denominators)).toBeCloseTo(1.501, 3);
  });

  it("returns the closed-form elimination boundary values", () => {
    for (const halfLife of evidenceLinks.model.elimination.parameters[0].values) {
      expect(remainingFraction(0, halfLife)).toBe(1);
      expect(remainingFraction(halfLife, halfLife)).toBe(0.5);
      expect(remainingFraction(2 * halfLife, halfLife)).toBe(0.25);
    }
  });
});
