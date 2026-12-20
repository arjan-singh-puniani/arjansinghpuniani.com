import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DigitalECGScene } from "@/components/DigitalECGScene";

vi.mock("@/components/ECGConnections", () => ({ ECGConnections: () => null }));

const source = readFileSync("public/ecg-digitized/recording-b.json", "utf8");
const request = vi.fn();
const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
beforeEach(() => {
  request.mockReset().mockImplementation(async () => new Response(source));
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("matchMedia", () => media);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const button = (name: string) => screen.getByRole("button", { name });
const change = (name: string, value: number) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
async function load() {
  const view = render(<DigitalECGScene />);
  expect(button("Play the beat")).toBeDisabled();
  await screen.findByLabelText("Digital ECG time");
  return view;
}

it("rejects HTTP errors and altered bytes before recovering on retry", async () => {
  request.mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValueOnce(new Response(source + " "));
  render(<DigitalECGScene />);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be loaded");
  fireEvent.click(button("Retry source"));
  expect(await screen.findByRole("alert")).toHaveTextContent("checksum");
  expect(screen.queryByLabelText("Digital ECG time")).toBeNull();
  fireEvent.click(button("Retry source"));
  await screen.findByLabelText("Digital ECG time");
  expect(request).toHaveBeenCalledTimes(3);
});

it("cancels an outstanding recording request on unmount", () => {
  request.mockImplementationOnce(() => new Promise(() => {}));
  const view = render(<DigitalECGScene />);
  const signal = request.mock.calls[0][1].signal;
  expect(signal.aborted).toBe(false);
  view.unmount();
  expect(signal.aborted).toBe(true);
});

it("preserves the measured projection when changing the unobserved component", async () => {
  const { container } = await load();
  const data = container.querySelector("section")!.dataset;
  const { digitalVoltage, vectorX } = data;
  change("Unobserved perpendicular vector component", 1);
  expect(data.vectorX).not.toBe(vectorX);
  expect(data.digitalVoltage).toBe(digitalVoltage);
  expect(Number(data.compatibleProjection)).toBeCloseTo(Number(digitalVoltage), 6);
  fireEvent.click(button("Align with lead"));
  expect(data.sideways).toBe("0");
  const leads = within(screen.getByRole("navigation", { name: "Digitized ECG lead" }));
  for (const name of ["V1", "V6", "aVF", "II"]) {
    fireEvent.click(leads.getByText(name));
    expect(data.digitalLead).toBe(name);
    expect(Boolean(screen.queryByText("Align with lead"))).toBe(!name.startsWith("V"));
  }
});

it("jumps to annotated phases, resets interval markers and constrains manual entries", async () => {
  await load();
  const time = screen.getByLabelText<HTMLInputElement>("Digital ECG time");
  const peak = time.valueAsNumber;
  fireEvent.click(button("P"));
  expect(time.valueAsNumber).toBeLessThan(0);
  fireEvent.click(button("T"));
  expect(time.valueAsNumber).toBeGreaterThan(peak);
  const [jump, interval] = screen.getAllByRole("button", { name: "QRS" });
  fireEvent.click(jump);
  expect(time.valueAsNumber).toBe(peak);
  fireEvent.click(button("QT"));
  const marker = screen.getByLabelText<HTMLInputElement>("Digital time marker 2");
  expect(marker.valueAsNumber).toBeGreaterThan(300);
  change("Digital time marker 1", -10000);
  change("Digital time marker 2", 10000);
  expect(marker.valueAsNumber).toBeCloseTo(Number(time.max), 1);
  fireEvent.click(interval);
  expect(marker.valueAsNumber).toBeCloseTo(89, 0);
});

it("wraps playback at the end of the beat and pauses on manual repositioning", async () => {
  await load();
  const time = screen.getByLabelText<HTMLInputElement>("Digital ECG time");
  vi.useFakeTimers();
  change("Digital ECG time", 799);
  fireEvent.click(button("Play the beat"));
  act(() => vi.advanceTimersByTime(30));
  expect(time.valueAsNumber).toBe(800);
  act(() => vi.advanceTimersByTime(30));
  expect(time.valueAsNumber).toBeLessThan(0);
  change("Digital ECG time", 25);
  act(() => vi.advanceTimersByTime(90));
  expect(time.valueAsNumber).toBe(25);
  expect(button("Play the beat")).toBeEnabled();
});

it.each([false, true])("maps pointer movement to the trace and calipers, compact %s", async compact => {
  vi.stubGlobal("matchMedia", () => ({ ...media, matches: compact }));
  const { container } = await load();
  const plot = container.querySelector<SVGSVGElement>("svg[aria-label^='Digital lead']")!;
  Object.assign(plot, {
    getScreenCTM: () => ({ inverse: () => ({}) }),
    createSVGPoint: () => ({ x: 0, y: 0, matrixTransform() { return this; } }),
    setPointerCapture: vi.fn(),
  });
  const point = (x: number) => ({ clientX: x - (compact ? 440 : 0), clientY: compact ? 995 : 180, pointerId: 1 });
  const time = screen.getByLabelText<HTMLInputElement>("Digital ECG time");
  const peak = time.valueAsNumber;
  vi.spyOn(plot, "getScreenCTM").mockReturnValueOnce(null);
  fireEvent.pointerDown(plot, point(835));
  fireEvent.pointerDown(plot, point(250));
  fireEvent.pointerMove(plot, point(700));
  expect(time.valueAsNumber).toBe(peak);
  fireEvent.pointerDown(plot, point(835));
  expect(time.valueAsNumber).toBeCloseTo(310);
  fireEvent.pointerUp(plot);
  fireEvent.pointerMove(plot, point(900));
  expect(time.valueAsNumber).toBeCloseTo(310);
  for (const i of [0, 1]) {
    const marker = screen.getByLabelText<HTMLInputElement>("Digital time marker " + (i + 1));
    const before = marker.valueAsNumber;
    fireEvent.pointerDown(plot.querySelector('[data-digital-handle="' + i + '"]')!, point(620));
    fireEvent.pointerMove(plot, point(685));
    fireEvent.pointerCancel(plot);
    expect(marker.valueAsNumber).toBeCloseTo(before + 106, 0);
  }
  fireEvent.pointerDown(plot.querySelector('[data-digital-handle="vector"]')!, point(240));
  fireEvent.pointerMove(plot, point(420));
  fireEvent.pointerUp(plot);
  expect(screen.getByLabelText("Unobserved perpendicular vector component")).not.toHaveValue("-0.45");
});
