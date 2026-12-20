import { Blob as NodeBlob } from "node:buffer";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MathText, ReasonOSLab } from "@/components/ReasonOSLab";

function mount(reduced = false) {
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: vi.fn(),
  });
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const width = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", (query: string) =>
    query.includes("motion") ? motion : width,
  );
  const view = render(<ReasonOSLab />);
  const lab = view.container.querySelector<HTMLElement>("#reasonos-lab")!;
  return { ...view, lab, motion, width };
}

const click = (text: string) =>
  fireEvent.click(screen.getByText(text, { selector: "button" }));
const change = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { selector: "input,select" }), {
    target: { value },
  });
const trace = () =>
  JSON.parse(
    screen.getByLabelText("Recorded transformation trace").textContent!,
  );
const notice = () => document.querySelector('[role="status"]')!;

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("records rejected attempts without states, then calibrates, revises and replays the original evidence", () => {
  mount();
  fireEvent.click(screen.getByText(/Next: measure/, { selector: "summary" }));
  fireEvent.click(screen.getByText("Structured trace and replay integrity"));
  expect(screen.getByText("Record revision")).toBeDisabled();
  click("Record QRS measurement");
  expect(notice()).toHaveTextContent("Measurement rejected");
  expect(trace()[0]).toMatchObject({ operator: "Measure", accepted: false });
  expect(trace()[0].outputStateId).toBeFalsy();
  click("Record calibration");
  click("Record QRS measurement");
  click("Evaluate claim");
  expect(notice()).toHaveTextContent("Claim admitted");
  const [, source, calibration, measurement, claim] = trace();
  expect(calibration.inputStateIds).toEqual([source.outputStateId]);
  expect(measurement.inputStateIds).toEqual([calibration.outputStateId]);
  expect(claim.inputStateIds).toEqual([measurement.outputStateId]);
  click("Record revision");
  expect(trace().at(-1)).toMatchObject({
    operator: "Revise",
    actor: "learner",
    inputStateIds: [claim.outputStateId],
  });
  const before = trace();
  click("Verify an altered copy");
  expect(notice()).toHaveTextContent("Altered copy rejected");
  click("Verify replay");
  expect(notice()).toHaveTextContent(
    "Replay verified 6 states from 6 recorded attempts",
  );
  expect(trace()).toEqual(before);
  fireEvent.keyDown(screen.getByLabelText(/Inspect event 1:/), {
    key: "Enter",
  });
  expect(screen.getByText("No state added")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/Inspect event 2:/));
  expect(screen.getByText("Inspect · accepted")).toBeInTheDocument();
  click("Clear trace");
  expect(trace()).toEqual([]);
  expect(screen.getByText("Verify an altered copy")).toBeDisabled();
  expect(screen.getByText("No QRS record")).toBeInTheDocument();
});

it("checks the strict cutoff, persists recorded values across edits, and rejects reversed or stale measurements", () => {
  mount();
  click("Record calibration");
  change(/Caliper 2/, "316");
  click("Record QRS measurement");
  expect(screen.getByText("116 ± 4 ms")).toBeInTheDocument();
  change(/Caliper 2/, "315.4");
  click("Evaluate claim");
  expect(notice()).toHaveTextContent("Claim rejected");
  click("Record QRS measurement");
  click("Evaluate claim");
  expect(notice()).toHaveTextContent("Claim admitted");
  change(/Caliper 1/, "320");
  click("Record QRS measurement");
  expect(notice()).toHaveTextContent("end must follow");
  change("Paper speed", "50");
  click("Evaluate claim");
  expect(notice()).toHaveTextContent("Claim rejected");
  click("Record calibration");
  change("Voltage gain", "5");
  click("Record QRS measurement");
  expect(notice()).toHaveTextContent("Measurement rejected");
  click("Record calibration");
  change("Uncertainty per endpoint", "15");
  click("Record QRS measurement");
  expect(screen.getByText("90 ± 30 ms")).toBeInTheDocument();
  click("Evaluate claim");
  expect(notice()).toHaveTextContent("Claim rejected");
  change("QRS duration", "150");
  click("Record QRS measurement");
  expect(notice()).toHaveTextContent("Measurement rejected");
});

it("shares time across leads, aligns the modeled vector and clamps QT when RR shortens", () => {
  const { lab } = mount(true);
  click("Next phase");
  expect(screen.getByText("T · recovery")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  click("P · atria");
  change("Shared ECG time", "235");
  click("aVR");
  expect(lab).toHaveAttribute("data-time", "235");
  for (const [name, sign] of [
    ["Toward", 1],
    ["Away from", -1],
    ["Across", 0],
  ] as const) {
    fireEvent.click(screen.getByLabelText(name + " the lead"));
    expect(Math.sign(Number(lab.dataset.voltage))).toBe(sign);
  }
  fireEvent.click(screen.getByLabelText("Inspect lead aVF"));
  expect(lab).toHaveAttribute("data-lead", "aVF");
  fireEvent.click(screen.getByLabelText("Show electrodes and all lead axes"));
  change("Cycle length RR", "600");
  expect(JSON.parse(lab.dataset.model!).qt).toBe(360);
  for (const [name, ms] of [
    ["QT", 360],
    ["PR", 160],
    ["RR", 600],
  ] as const) {
    click(name);
    expect(lab.querySelector("[data-interval]")).toHaveAttribute(
      "data-interval",
      String(ms),
    );
  }
});

it("honors reduced motion changes and unregisters frame and media listeners", () => {
  const frames = new Map<number, FrameRequestCallback>();
  let n = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.set(++n, cb);
    return n;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  const { lab, motion, width, unmount } = mount();
  const off = vi.spyOn(motion, "removeEventListener");
  click("Play cycle");
  const tick = frames.get(n)!;
  frames.delete(n);
  act(() => tick(performance.now() + 100));
  expect(Number(lab.dataset.time)).toBe(250);
  click("Pause");
  expect(frames.size).toBe(0);
  click("Play cycle");
  motion.matches = true;
  act(() => {
    motion.dispatchEvent(new Event("change"));
  });
  expect(frames.size).toBe(0);
  expect(screen.getByText("Next phase")).toBeEnabled();
  width.matches = true;
  act(() => {
    width.dispatchEvent(new Event("change"));
  });
  expect(
    screen.getByLabelText(/Synthetic lead II/).getAttribute("viewBox"),
  ).toContain("400 370");
  unmount();
  expect(off).toHaveBeenCalledWith("change", expect.any(Function));
});

it("keeps the quadrant and angle previews separate and records the chosen comparison", () => {
  const { lab } = mount();
  const score = (name: string) =>
    Number(
      lab
        .querySelector('[data-path-id="' + name + '"]')
        ?.getAttribute("data-score"),
    );
  fireEvent.click(screen.getByLabelText("Lead I polarity"));
  expect(score("quadrant-method")).toBe(0.5);
  expect(score("vector-angle-method")).toBe(0);
  fireEvent.click(screen.getByLabelText("aVF polarity"));
  expect(score("quadrant-method")).toBe(1);
  click("Record path comparison");
  expect(trace()[0].summary).toContain("quadrant method");
  expect(trace()[0].operator).toBe("AttachEvidence");
});

it("keeps a readable math fallback, handles a late renderer and detaches it on unmount", () => {
  const { unmount } = render(<MathText tex="v=0" reading="Zero volts" />);
  const node = screen.getByRole("math", { name: "Zero volts" });
  expect(node).toHaveTextContent("Zero volts");
  const typeset = vi.fn();
  vi.stubGlobal("katex", { render: typeset });
  window.dispatchEvent(new Event("reasonos-math-ready"));
  expect(typeset).toHaveBeenCalledWith(
    "v=0",
    node,
    expect.objectContaining({ output: "htmlAndMathml" }),
  );
  unmount();
  window.dispatchEvent(new Event("reasonos-math-ready"));
  expect(typeset).toHaveBeenCalledTimes(1);
});

it("links a QRS claim to its last accepted QRS even after recording another interval", () => {
  mount();
  click("Record calibration");
  click("Record QRS measurement");
  const qrs = trace().at(-1);
  click("PR");
  click("Record PR measurement");
  expect(notice()).toHaveTextContent("PR measurement recorded");
  expect(screen.getByText("90 ± 4 ms")).toBeInTheDocument();
  click("Evaluate claim");
  expect(trace().at(-1)).toMatchObject({
    operator: "Hypothesize",
    accepted: true,
    inputStateIds: [qrs.outputStateId],
  });
});

it("edits the two calipers by pointer only when practice is open and stops on cancellation", () => {
  const { lab } = mount();
  vi.stubGlobal("PointerEvent", MouseEvent);
  const svg = screen.getByLabelText(/^Synthetic lead/);
  const practice = lab.querySelector<HTMLDetailsElement>("#reasonos-measurement")!;
  expect(svg.querySelector("[data-endpoint]")).toBeNull();
  practice.open = true;
  fireEvent(practice, new Event("toggle"));
  Object.assign(svg, {
    setPointerCapture: vi.fn(),
    createSVGPoint: () => ({ x: 0, y: 0, matrixTransform() { return this; } }),
    getScreenCTM: () => ({ inverse: () => ({}) }),
  });
  const a = screen.getByLabelText<HTMLInputElement>(/Caliper 1/);
  const b = screen.getByLabelText<HTMLInputElement>(/Caliper 2/);
  fireEvent.pointerDown(svg, { clientX: 0 });
  expect(a.valueAsNumber).toBe(200);
  vi.spyOn(svg.closest("svg")!, "getScreenCTM").mockReturnValueOnce(null);
  fireEvent.pointerDown(svg.querySelector('[data-endpoint="0"]')!, { clientX: 130 });
  expect(a.valueAsNumber).toBe(200);
  fireEvent.pointerCancel(svg);
  fireEvent.pointerDown(svg.querySelector('[data-endpoint="0"]')!, { clientX: -25 });
  expect(a.valueAsNumber).toBe(0);
  fireEvent.pointerMove(svg, { clientX: 150 });
  const last = a.valueAsNumber;
  expect(last).toBeGreaterThan(0);
  fireEvent.pointerCancel(svg);
  fireEvent.pointerMove(svg, { clientX: 400 });
  expect(a.valueAsNumber).toBe(last);
  fireEvent.pointerDown(svg.querySelector('[data-endpoint="1"]')!, { clientX: 5000 });
  fireEvent.pointerUp(svg);
  expect(b.valueAsNumber).toBe(Number(b.max));
  change(/Caliper 2/, "");
  expect(b.valueAsNumber).toBe(Number(b.max));
});

it("exports a replayable trace and releases the download URL", async () => {
  mount();
  vi.useFakeTimers();
  try {
    vi.stubGlobal("Blob", NodeBlob);
    let captured: Blob;
    const revoke = vi.fn();
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL(blob: Blob) { captured = blob; return "blob:trace"; }
      static revokeObjectURL = revoke;
    });
    let filename = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      filename = this.download;
    });
    click("Record calibration");
    click("Record QRS measurement");
    click("Export JSON");
    expect(filename).toBe("reasonos-trace.json");
    expect(captured!.type).toBe("application/json");
    const saved = JSON.parse(await captured!.text());
    expect(saved.modelVersion).toBe("ECG-FRONTAL-1");
    expect(saved.snapshot.trace).toEqual(trace());
    expect(revoke).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(revoke).toHaveBeenCalledWith("blob:trace");
  } finally {
    vi.useRealTimers();
  }
});

it("pauses the synthetic cycle when the tab becomes hidden", () => {
  mount();
  click("Play cycle");
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(screen.getByText("Play cycle")).toBeEnabled();
});
