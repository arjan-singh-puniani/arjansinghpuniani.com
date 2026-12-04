import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FiaMedicalReview } from "@/app/work/motorsport-neurotrauma-toolkit/FiaMedicalReview";
import { readSceneEvidence, reviewBrief, reviewFocuses } from "@/content/fia-medical-review";

afterEach(() => { cleanup(); vi.restoreAllMocks(); delete document.body.dataset.printFia; });

const receipt = { capturedAt: "2026-12-03T18:00:00.000Z", observations: ["Virtual front-fork geometry changed."] };

describe("FIA medical evidence demonstration", () => {
  it("accepts only bounded, dated scene observations and discards extra properties", () => {
    expect(readSceneEvidence({ ...receipt, diagnosis: "invented", stale: true })).toEqual({ ...receipt, stale: false });
    for (const value of [null, {}, { ...receipt, capturedAt: "yesterday" }, { ...receipt, capturedAt: "2026-02-30T18:00:00.000Z" }, { ...receipt, observations: [] }, { ...receipt, observations: [" "] }, { ...receipt, observations: [23] }, { ...receipt, observations: ["x".repeat(401)] }, { ...receipt, observations: Array(33).fill("x") }]) {
      expect(readSceneEvidence(value)).toBeNull();
    }
  });

  it("never turns complete documentation into medical clearance and preserves source uncertainty in plain text", () => {
    for (const focus of reviewFocuses) {
      const statuses = Object.fromEntries(focus.items.map(item => [focus.id + ":" + item.id, "supplied" as const]));
      const brief = reviewBrief(focus, statuses, { ...receipt, stale: true });
      expect(brief).toContain("MEDICAL DECISION: not issued");
      expect(brief).toContain("STALE:");
      expect(brief).toContain("require confirmation");
      expect(brief).toContain("nonbinding guidance");
      expect(brief).toContain("#page=" + focus.page);
      expect(brief).toContain("\nDEMONSTRATION EVIDENCE STATUSES:\n");
      expect(brief).not.toContain("\\n");
      expect(brief.match(/Evidence noted · demo/g)).toHaveLength(5);
    }
  });

  it("keeps each focus and scene source independent, with no patient input or fitness output", () => {
    const { rerender } = render(<FiaMedicalReview scene={null} onClearScene={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Load fictional example" }));
    expect(screen.getByText("2 of 5")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Review focus"), { target: { value: "vision" } });
    expect(screen.getByText("0 of 5")).toBeInTheDocument();
    for (const select of screen.getAllByRole("combobox").slice(1)) fireEvent.change(select, { target: { value: "supplied" } });
    expect(screen.getByText("5 of 5")).toBeInTheDocument();
    expect(screen.getByText("Medical decision: not issued.")).toBeInTheDocument();
    rerender(<FiaMedicalReview scene={{ ...receipt, stale: true }} onClearScene={vi.fn()} />);
    expect(screen.getByText(/The viewer changed after this receipt/)).toBeInTheDocument();
    expect(screen.getByText("5 of 5")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Review focus"), { target: { value: "head" } });
    expect(screen.getByText("2 of 5")).toBeInTheDocument();
    expect(document.querySelectorAll("input,textarea,form")).toHaveLength(0);
    const index = screen.getByText("Browse the full 2027 guidance by section").closest("details")!;
    expect(within(index as HTMLElement).getAllByRole("link", { hidden: true })).toHaveLength(15);
  });

  it("provides a complete copy fallback and cleans up print mode after print preview closes", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) } });
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<FiaMedicalReview scene={null} onClearScene={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy evidence brief" }));
    expect(await screen.findByText(/Clipboard unavailable/)).toBeInTheDocument();
    expect(document.querySelector("pre")).toHaveTextContent("MEDICAL DECISION: not issued");
    fireEvent.click(screen.getByRole("button", { name: "Print this review" }));
    expect(print).toHaveBeenCalledOnce();
    expect(document.body.dataset.printFia).toBe("true");
    window.dispatchEvent(new Event("afterprint"));
    expect(document.body.dataset.printFia).toBeUndefined();
  });
});
