import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CueFusion, PerceptionLoop, CounterfactualTree, VariationalFit, Interference,
  PathComparison, OpenDynamics, ObjectiveReduction } from "@/components/qai/experiments";

const set = (name: string, value: number) =>
  fireEvent.change(screen.getByRole("slider", { name }), { target: { value } });
const result = () => screen.getByRole("status").textContent;
afterEach(() => vi.unstubAllGlobals());

it("weights equal noise equally and restores the starting estimates", () => {
  render(<CueFusion />);
  const initial = result();
  set("Cue A estimate", 10);
  set("Cue B estimate", 90);
  set("Cue A noise (SD)", 10);
  set("Cue B noise (SD)", 10);
  expect(result()).toMatch(/^50(\.00)?Posterior mean/);
  fireEvent.click(screen.getByText("Reset cues"));
  expect(result()).toBe(initial);
});

it("wraps from the final stage back to the first", () => {
  render(<PerceptionLoop />);
  const stages = screen.getAllByRole("button").slice(0, -1);
  fireEvent.click(stages.at(-1)!);
  expect(stages.at(-1)).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByText("Advance the loop"));
  expect(stages[0]).toHaveAttribute("aria-pressed", "true");
});

it("counts all sequences while bounding the rendered tree", () => {
  render(<CounterfactualTree />);
  set("Actions per step", 5);
  set("Planning horizon", 20);
  expect(result()).toContain("95,367,431,640,625");
  expect(screen.getByRole("img")).toHaveAccessibleName(/First [1-5] of 20/);
});

it.each([true, false])("fits the target with reduced motion %s", reduced => {
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  let frame: FrameRequestCallback;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => { frame = fn; return 1; });
  render(<VariationalFit />);
  const fit = screen.getByRole("button");
  fireEvent.click(fit);
  if (!reduced) {
    expect(fit).toBeDisabled();
    act(() => frame(performance.now() + 700));
  }
  expect(fit).toBeEnabled();
  expect(screen.getByLabelText("Approximate mean")).toHaveValue("50");
  expect(screen.getByLabelText("Approximate SD")).toHaveValue("10");
  set("Approximate SD", 20);
  set("Approximate mean", 80);
  expect(result()).not.toMatch(/^0(\.000)?Free/);
});

it("splits probability equally at zero visibility", () => {
  render(<Interference />);
  set("Relative phase", 180);
  set("Visibility", 0);
  expect(result()?.match(/50(?:\.0+)?%/g)).toHaveLength(2);
});

it("highlights the same path in both panels", () => {
  render(<PathComparison />);
  set("Classical cost sensitivity", 0);
  set("Phase increment", 0);
  fireEvent.click(screen.getAllByRole("button")[3]);
  expect(screen.getAllByRole("img", { name: /Path 4 is highlighted/ })).toHaveLength(2);
  expect(result()).toMatch(/100(\.0+)?%/);
});

it("handles the infinite coherence limit and resets", () => {
  render(<OpenDynamics />);
  const initial = result();
  set("Coupling frequency", 50);
  set("Relative dephasing", 0);
  expect(result()).toContain("∞");
  fireEvent.click(screen.getByText("Reset dynamics"));
  expect(result()).toBe(initial);
});

it("reports reciprocal seconds for a millisecond interval", () => {
  render(<ObjectiveReduction />);
  set("Hypothesized interval", 500);
  expect(result()).toMatch(/2(\.0)? Hz/);
});
