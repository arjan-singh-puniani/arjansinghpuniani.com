import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ECGConnections } from "@/components/ECGConnections";
import { RecordedECG } from "@/components/RecordedECG";
import { ReferenceECGs } from "@/components/ReferenceECGs";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.getByText(name, { selector: "button" });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const set = (name: string, value: number | string) =>
  fireEvent.change(field(name), { target: { value } });

function identityViewport(element: Element) {
  vi.stubGlobal("PointerEvent", MouseEvent);
  Object.assign(element, {
    createSVGPoint: () => ({ x: 0, y: 0, matrixTransform() { return this; } }),
    getScreenCTM: () => ({ inverse: () => ({}) }),
    setPointerCapture: vi.fn(),
  });
}

function referenceFiles() {
  vi.stubGlobal("crypto", webcrypto);
  const fetchFile = vi.fn(async (path: string, options: RequestInit) => {
    options.signal?.throwIfAborted();
    return new Response(readFileSync("public" + path));
  });
  vi.stubGlobal("fetch", fetchFile);
  return fetchFile;
}

function verifyExport(name: string, filename: string) {
  vi.useFakeTimers();
  const create = vi.fn(() => "blob:practice");
  const revoke = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = create;
    static revokeObjectURL = revoke;
  });
  const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  click(name);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ type: "application/json" }));
  expect(download.mock.instances[0]).toHaveAttribute("download", filename);
  act(() => vi.advanceTimersByTime(1000));
  expect(revoke).toHaveBeenCalledWith("blob:practice");
}

it("refuses a damaged recording and verifies real file digests on retry", async () => {
  const files = referenceFiles();
  files.mockResolvedValueOnce(new Response("truncated"));
  render(<ReferenceECGs />);
  expect(screen.getByRole("status")).toHaveTextContent(/Loading/);
  expect(await screen.findByRole("alert")).toHaveTextContent(/source provenance/);
  expect(screen.queryByLabelText("Native caliper 1")).toBeNull();
  files.mockResolvedValueOnce(new Response(null, { status: 404 }));
  click("Retry recording");
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not be loaded/);
  click("Retry recording");
  expect(await screen.findByLabelText("Native caliper 1")).toHaveValue(500);
});

it("aborts outstanding source requests on navigation and unmount", () => {
  const files = referenceFiles();
  files.mockImplementation(() => new Promise<Response>(() => {}));
  const view = render(<ReferenceECGs />);
  click("Case 2");
  expect(files.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(files.mock.calls[3][1].signal?.aborted).toBe(false);
  view.unmount();
  expect(files.mock.calls[3][1].signal?.aborted).toBe(true);
});

it("uses native samples, requires distinct leads and preserves attempts across cases", async () => {
  referenceFiles();
  render(<ReferenceECGs />);
  const lead = await screen.findByLabelText("Reference ECG lead");
  set("Reference ECG window", 1);
  set("Native caliper 1", -1);
  set("Native caliper 2", 6000);
  expect(field("Native caliper 1")).toHaveValue(0);
  expect(field("Native caliper 2")).toHaveValue(4999);
  const strip = screen.getByLabelText(/Focused recorded lead II with/);
  identityViewport(strip);
  fireEvent.pointerDown(strip, { clientX: 45 });
  fireEvent.pointerMove(strip, { clientX: 65 });
  fireEvent.pointerUp(strip);
  expect(field("Native caliper 1")).toHaveValue(600);
  fireEvent.pointerDown(strip, { clientX: 145 });
  fireEvent.pointerCancel(strip);
  expect(field("Native caliper 2")).toHaveValue(1000);
  fireEvent.click(screen.getByLabelText(/Sinus pattern/));
  set("Reference ECG confidence", 80);
  set("Reference ECG reasoning", "Compare II and V1");
  click("Pin reference lead II");
  click("Pin reference lead II");
  expect(button(/Commit interpretation/)).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Focus reference lead V1"));
  expect(lead).toHaveValue("V1");
  fireEvent.keyDown(screen.getByLabelText("Focus reference lead V2"), { key: "Enter" });
  expect(lead).toHaveValue("V2");
  fireEvent.keyDown(screen.getByLabelText("Focus reference lead V1"), { key: " " });
  click("Pin reference lead V1");
  click(/Commit interpretation/);
  expect(screen.getByText("Reference annotation matched")).toBeVisible();
  expect(field("Reference ECG reasoning")).toBeDisabled();
  click("Revise interpretation");
  fireEvent.click(screen.getByLabelText("Atrial fibrillation pattern"));
  click(/Commit interpretation/);
  expect(screen.getByText(/2 attempts · 1 annotation matches/)).toBeVisible();
  click("Case 2");
  expect(await screen.findByLabelText("Reference ECG lead")).toHaveValue("II");
  expect(field("Reference ECG reasoning")).toHaveValue("");
  expect(field("Reference ECG confidence")).toHaveValue("60");
  expect(button(/Commit interpretation/)).toBeDisabled();
  set("Reference ECG lead", "III");
  expect(button("Pin reference lead III")).toBeVisible();
  verifyExport("Export practice attempts", "ecg-reference-practice.json");
});

it("records calibrated image measurements, compares both QT bases and replays the trace", () => {
  render(<RecordedECG />);
  click("Record image measurement");
  expect(screen.getByText(/Measurement rejected/)).toBeInTheDocument();
  click("Confirm grid span and record calibration");
  expect(screen.getByText(/Grid calibration recorded/)).toBeInTheDocument();
  click("Record image measurement");
  expect(screen.getByText(/RR saved/)).toBeInTheDocument();
  set("Recorded interval kind", "QT");
  click("Record image measurement");
  expect(screen.getByText(/QT saved/)).toBeInTheDocument();
  const tab = screen.getByRole("tab", { name: "Calculations" });
  fireEvent.keyDown(screen.getByRole("tablist"), { key: "End" });
  expect(tab).toHaveFocus();
  click("Record this calculation");
  fireEvent.click(screen.getByLabelText("Use my saved RR and QT measurements"));
  expect(screen.getByText(/Inputs: two admitted measurements/)).toBeInTheDocument();
  click("Record this calculation");
  click("Verify recorded trace");
  expect(screen.getByText("Recorded-image trace replay verified.")).toBeVisible();
  set("Image endpoint uncertainty", 2);
  expect(screen.getByLabelText("Use my saved RR and QT measurements")).toBeDisabled();
  set("Known grid span in millimetres", 0);
  expect(button("Confirm grid span and record calibration")).toBeDisabled();
  verifyExport("Export recorded evidence", "recorded-ecg-trace.json");
});

it("preserves source edits on reselect and clears placement mode on recording changes", () => {
  render(<RecordedECG />);
  click("Full 12-lead ECG");
  expect(screen.getByText("Recording A · 12-lead sheet")).toBeVisible();
  set("Recorded ECG lead", "V1");
  expect(button("Rhythm strip")).toHaveAttribute("aria-pressed", "false");
  click("Rhythm strip");
  set("ECG image zoom", 2);
  const image = screen.getByLabelText(/Actual recording A/);
  identityViewport(image);
  const initial = field("Marker 1 x").value;
  vi.spyOn(image.closest("svg")!, "getScreenCTM").mockReturnValueOnce(null);
  fireEvent.pointerDown(image, { clientX: 130 });
  expect(field("Marker 1 x").value).toBe(initial);
  fireEvent.pointerDown(image, { clientX: 205, clientY: 110 });
  fireEvent.pointerMove(image, { clientX: 215, clientY: 110 });
  fireEvent.pointerUp(image);
  expect(field("Marker 1 x")).toHaveValue(215);
  click("Recording A");
  expect(field("Marker 1 x")).toHaveValue(215);
  click("Place grid ruler");
  expect(screen.getByText(/Next image click places grid point 1/)).toBeVisible();
  fireEvent.pointerDown(image, { clientX: 250, clientY: 100 });
  fireEvent.pointerCancel(image);
  expect(field("Grid 1 x")).toHaveValue(250);
  click("Place interval markers");
  set("Marker 1 x", 220);
  expect(field("Marker 1 x")).toHaveValue(220);
  expect(field("Grid 1 x")).toHaveValue(250);
  click("Recording B");
  expect(screen.getByText(/Next image click places marker 1/)).toBeVisible();
  expect(field("ECG image zoom")).toHaveValue("1");
});

it("requires pinned evidence, records feedback and restores the learner's draft", () => {
  render(<RecordedECG />);
  const commit = "Commit answer and compare";
  fireEvent.click(screen.getByLabelText("200 ms"));
  set("ECG study observations", "One large square");
  set("Interpretation confidence", 85);
  expect(button(commit)).toBeDisabled();
  click("Pin this source view");
  fireEvent.click(screen.getByLabelText("Remove pin A II-rhythm"));
  expect(button(commit)).toBeDisabled();
  click("Inspect lead II rhythm");
  click("Confirm grid span and record calibration");
  click("Record image measurement");
  click("Pin this source view");
  click(commit);
  expect(screen.getByText("Method check matched")).toBeVisible();
  expect(field("ECG study observations")).toBeDisabled();
  click("Next step");
  expect(field("ECG study observations")).toHaveValue("");
  click("Scale & rate");
  expect(field("Interpretation confidence")).toHaveValue("85");
  click("Revise response");
  expect(field("ECG study observations")).toHaveValue("One large square");
  fireEvent.click(screen.getByLabelText("40 ms"));
  click(commit);
  expect(screen.getByText("Revisit the method")).toBeVisible();
  click("Verify recorded trace");
  expect(screen.getByText("Recorded-image trace replay verified.")).toBeVisible();
});

it("scans the real source beat, pauses for manual movement and releases the timer", () => {
  vi.useFakeTimers();
  const view = render(<ECGConnections />);
  const cursor = field("Recorded beat position");
  const start = Number(cursor.value);
  click("Scan source beat");
  act(() => vi.advanceTimersByTime(90));
  expect(Number(cursor.value)).toBeGreaterThan(start);
  set("Recorded beat position", cursor.min);
  expect(button("Scan source beat")).toHaveAttribute("aria-pressed", "false");
  click("V1");
  expect(screen.getByLabelText(/Unchanged recorded lead V1/)).toBeInTheDocument();
  fireEvent.keyDown(screen.getByLabelText("Select chest lead V2"), { key: "Enter" });
  expect(button("V2")).toHaveAttribute("aria-pressed", "true");
  click("II");
  fireEvent.keyDown(screen.getByLabelText("Select limb lead III"), { key: " " });
  expect(button("III")).toHaveAttribute("aria-pressed", "true");
  click("Measure PR");
  expect(screen.getByText("Measure PR from these pixels")).toBeInTheDocument();
  click("Source A");
  expect(button("Measure QRS")).toHaveAttribute("aria-pressed", "true");
  const timers = vi.getTimerCount();
  click("Scan source beat");
  view.unmount();
  expect(vi.getTimerCount()).toBeLessThanOrEqual(timers);
});

it("limits claims to the confirmed source and invalidates them when the grid changes", () => {
  render(<ECGConnections embedded />);
  click("Record source measurement");
  expect(screen.getByText(/^Not admitted:/)).toBeVisible();
  fireEvent.click(screen.getByLabelText(/I checked the grid/));
  click("Record source measurement");
  expect(screen.getByText(/^Source measurement recorded/)).toBeVisible();
  click("Test QRS < 120 ms");
  expect(screen.getByText(/^Supported:/)).toBeVisible();
  set("Connected endpoint bound", 1);
  expect(screen.queryByText(/^Supported:/)).toBeNull();
  click(/Test “ECG is normal”/);
  expect(screen.getByText(/^Not admitted. A QRS-duration rule/)).toBeVisible();
  set("Connected endpoint bound", 3);
  expect(screen.getByLabelText(/I checked the grid/)).not.toBeChecked();
  click("Test QRS < 120 ms");
  expect(screen.getByText(/^Not admitted. Check the current source/)).toBeVisible();
  set("Connected grid span", 101);
  expect(field("Connected grid span")).toHaveValue(100);
  set("Connected grid 2 x", 0);
  click("Test QRS < 120 ms");
  expect(screen.getByText("A valid paper ruler is required.")).toBeVisible();
  click("Verify source trace");
  expect(screen.getByText(/^Replay verified:/)).toBeInTheDocument();
  verifyExport("Export connected evidence", "reasonos-connected-ecg.json");
});


it.each([
  [/Source beat from recording/, "Connected QRS 1 x"],
  [/Local source-image paper ruler/, "Connected grid 1 x"],
] as const)("moves only a grabbed handle and stops on cancellation for %s", (label, coordinate) => {
  render(<ECGConnections />);
  const svg = screen.getByLabelText(label);
  identityViewport(svg);
  const x = Number(field(coordinate).value);
  fireEvent.pointerDown(svg, { clientX: 2, clientY: 1 });
  fireEvent.pointerMove(svg, { clientX: 7, clientY: 1 });
  expect(field(coordinate)).toHaveValue(x);
  const handle = svg.querySelector('[data-source-handle="0"]')!;
  fireEvent.pointerDown(handle, { clientX: 2, clientY: 1 });
  fireEvent.pointerMove(svg, { clientX: 7, clientY: 1 });
  expect(field(coordinate)).toHaveValue(x + 5);
  fireEvent.pointerCancel(svg);
  fireEvent.pointerMove(svg, { clientX: 9, clientY: 1 });
  expect(field(coordinate)).toHaveValue(x + 5);
  fireEvent.pointerDown(handle, { clientX: 5, clientY: 1 });
  fireEvent.pointerMove(svg, { clientX: 0, clientY: 1 });
  fireEvent.pointerUp(svg);
  expect(field(coordinate)).toHaveValue(x);
});

it("returns from calculations to the guided calibration panel without animation", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  render(<RecordedECG />);
  const tabs = screen.getByRole("tablist");
  fireEvent.keyDown(tabs, { key: "Tab" });
  click("Calculations");
  expect(button("Calculations")).toHaveAttribute("aria-selected", "true");
  click("Guided interpretation");
  const panel = screen.getByText("Calibrate the grid and record a measurement").closest("details")!;
  panel.scrollIntoView = vi.fn();
  set("Recorded interval kind", "QT");
  click("Measure RR");
  expect(panel.open).toBe(true);
  expect(field("Recorded interval kind")).toHaveValue("RR");
  expect(panel.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "instant" });
});
