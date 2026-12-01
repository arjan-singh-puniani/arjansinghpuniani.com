import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HandoffWorkbench } from "../src/app/work/motorsport-neurotrauma-toolkit/HandoffWorkbench";
import { handoffCase, caseHandoffText } from "../src/content/handoff-case";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function completeRecord() {
  handoffCase.forEach(packet => {
    fireEvent.click(screen.getByRole("button", { name: new RegExp(packet.title) }));
    fireEvent.click(screen.getByRole("radio", { name: packet.options[packet.faithful] }));
  });
}

describe("fictional source-wording exercise", () => {
  it("keeps unsupported claims out of the assembled handoff and allows revision", () => {
    render(<HandoffWorkbench/>);
    const record = screen.getByRole("complementary");
    fireEvent.click(screen.getByRole("radio", { name: /caused a concussion/ }));
    expect(screen.getByText("That wording goes beyond the source.")).toBeVisible();
    expect(record).not.toHaveTextContent("caused a concussion");
    expect(screen.getByRole("button", { name: /Copy fictional handoff/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: handoffCase[0].options[0] }));
    expect(record).toHaveTextContent(handoffCase[0].record);
    fireEvent.click(screen.getByRole("radio", { name: /caused a concussion/ }));
    expect(record).not.toHaveTextContent(handoffCase[0].record);
  });

  it("assembles only attributed accounts, retains unknowns and resets everything", () => {
    render(<HandoffWorkbench/>);
    completeRecord();
    const record = screen.getByRole("complementary");
    handoffCase.forEach(packet => expect(record).toHaveTextContent(packet.record));
    expect(record).toHaveTextContent("No clock times or intervals are supplied.");
    expect(record).toHaveTextContent("acceptance remain pending");
    expect(screen.getByRole("button", { name: /Copy fictional handoff/ })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Start again" }));
    expect(within(record).getAllByText("Source wording not yet preserved.")).toHaveLength(4);
    expect(screen.getByRole("button", { name: /Copy fictional handoff/ })).toBeDisabled();
  });

  it("copies the fictional record with provenance and limitations", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<HandoffWorkbench/>); completeRecord();
    fireEvent.click(screen.getByRole("button", { name: /Copy fictional handoff/ }));
    expect(writeText).toHaveBeenCalledWith(caseHandoffText());
    expect(await screen.findByText(/Fictional handoff copied/)).toBeVisible();
    vi.unstubAllGlobals();
  });

  it("provides selectable text when clipboard access is denied", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) } });
    render(<HandoffWorkbench/>); completeRecord();
    fireEvent.click(screen.getByRole("button", { name: /Copy fictional handoff/ }));
    expect(await screen.findByText(/Copy is unavailable/)).toBeVisible();
    expect(document.querySelector("pre")?.textContent).toBe(caseHandoffText());
    vi.unstubAllGlobals();
  });

  it("has a source-supported choice and rationale for every authored packet", () => {
    expect(handoffCase).toHaveLength(4);
    for (const packet of handoffCase) {
      expect(packet.options[packet.faithful]).toBeTruthy();
      expect(packet.reason).toBeTruthy();
      expect(packet.unknown).toBeTruthy();
    }
    expect(caseHandoffText()).toContain("FICTIONAL CASE M01");
    expect(caseHandoffText()).toContain("Not an approved clinical form");
    expect(caseHandoffText()).toContain("clock times not supplied");
  });
});
