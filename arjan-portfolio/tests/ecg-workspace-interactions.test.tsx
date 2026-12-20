import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";
import { Blob as NodeBlob } from "node:buffer";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ECGWorkspace } from "@/components/ECGWorkspace";

const getDocument = vi.hoisted(() => vi.fn());
vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: {}, getDocument }));
const localFetch = vi.fn(async (path: string) => new Response(readFileSync("public" + path)));
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const upload = (...files: File[]) => fireEvent.change(screen.getByLabelText("Open local ECG files"), {
  target: { files },
});
function file(name: string, content = new TextEncoder().encode("sample")) {
  return Object.assign(new File([content], name), {
    arrayBuffer: async () => Uint8Array.from(content).buffer,
  });
}
const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("fetch", localFetch.mockClear());
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => { fn(0); return 1; });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { value: vi.fn(), configurable: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (scroll) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", scroll);
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});
async function workspace() {
  render(<ECGWorkspace />);
  await screen.findByText("Try the evidence demo");
}
const review = () => screen.getByRole("region", { name: "Evidence review" });
const save = () => screen.getAllByRole("button", { name: "Save measurement" })[0];

it("marks prepared evidence for review, exports both versions and restores fullscreen chrome", async () => {
  const chrome = document.createElement("header");
  chrome.className = "site-header";
  chrome.style.display = "flex";
  document.body.appendChild(chrome);
  vi.stubGlobal("Blob", NodeBlob);
  const blobs: Blob[] = [];
  class LocalURL extends URL {
    static createObjectURL(blob: Blob) { blobs.push(blob); return "blob:test"; }
    static revokeObjectURL = vi.fn();
  }
  vi.stubGlobal("URL", LocalURL);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const { unmount } = render(<ECGWorkspace fullScreen engineeringDemo />);
  try {
    expect(chrome.inert).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    await screen.findByText("Apply example revision");
    expect(review()).toHaveAttribute("data-review-needed", "false");
    click("Apply example revision");
    expect(review()).toHaveAttribute("data-review-needed", "true");
    expect(review()).toHaveTextContent("778");
    click("Download trace JSON");
    const trace = JSON.parse(await blobs[0].text());
    expect(trace.rawRecordingIncluded).toBe(false);
    expect(JSON.stringify(trace)).toContain("revisionOf");
    click("Restart example");
    await waitFor(() => expect(review()).toHaveAttribute("data-review-needed", "false"));
  } finally {
    unmount();
    chrome.remove();
  }
  expect(chrome.style.display).toBe("flex");
  expect(document.body.style.overflow).toBe("");
});

it("links an observation to saved samples and preserves its original evidence after a manual revision", async () => {
  await workspace();
  vi.stubGlobal("innerWidth", 390);
  expect(save()).toBeDisabled();
  click("Try the evidence demo");
  fireEvent.click(save());
  expect(save()).toBeDisabled();
  click(/Add a note/);
  expect(button("Save note")).toBeDisabled();
  click("Use the interval in my note");
  expect(screen.getByLabelText<HTMLTextAreaElement>("Observation and reasoning").value).toContain("838");
  click("Save note");
  expect(review()).toHaveAttribute("data-review-needed", "false");
  click("Revise this interval");
  click("Move A");
  click("Cancel");
  click("Revise this interval");
  change("Endpoint B seconds", "1.644");
  click("Save revision");
  expect(review()).toHaveAttribute("data-review-needed", "true");
  fireEvent.click(screen.getByLabelText("Overlays"));
  click("Show saved interval");
  click("View worksheet history");
  click("Write a note on revised interval");
  change("Observation and reasoning", "The new endpoints are 778 ms apart.");
  click("Save note");
  expect(review()).toHaveAttribute("data-review-needed", "false");
  click(/Note · based on 838/);
  expect(review()).toHaveAttribute("data-review-needed", "true");
});

it("rejects unavailable and altered recordings, then retries with the packaged waveform", async () => {
  localFetch.mockResolvedValueOnce(new Response("", { status: 404 }));
  render(<ECGWorkspace />);
  expect(await screen.findByRole("alert")).toHaveTextContent("unavailable");
  localFetch.mockResolvedValueOnce(new Response("wrong header"));
  click("Reload reference");
  expect(await screen.findByRole("alert")).toHaveTextContent("digest mismatch");
  click("Reload reference");
  await screen.findByText("Try the evidence demo");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("clears endpoint confirmation when the view changes and restores the worksheet per recording", async () => {
  await workspace();
  click("Try the evidence demo");
  change("Focused lead", "I");
  expect(save()).toBeDisabled();
  change("Focused time span", "5");
  change("Display gain", "20");
  change("Interval type", "QT");
  click(/Return to exercise/);
  expect(screen.getByLabelText("Focused lead")).toHaveValue("II");
  expect(screen.getByLabelText("Focused time span")).toHaveValue("2.5");
  click("Try the evidence demo");
  fireEvent.click(save());
  change("Reference recording", "00012");
  await waitFor(() => expect(screen.getByLabelText("Reference recording")).toHaveValue("00012"));
  expect(button("Review")).toBeEnabled();
  change("Reference recording", "00010");
  await screen.findByText("Review 1");
  click("Review 1");
  click(/RR · lead II/);
  expect(screen.getByLabelText("Supporting measurement")).not.toHaveValue("");
});

it("handles unsupported imports, CSV and matching WFDB files without uploading them", async () => {
  await workspace();
  upload(new File([], "empty.csv"));
  expect(await screen.findByRole("alert")).toHaveTextContent("25 MB");
  upload(file("a.dat"), file("b.csv"));
  expect(await screen.findByRole("alert")).toHaveTextContent("matching WFDB");
  upload(file("a.xml"));
  expect(await screen.findByRole("alert")).toHaveTextContent("not supported");
  upload(file("bad.csv"));
  expect(await screen.findByRole("alert")).toHaveTextContent("CSV");
  upload(file("trace.csv", new TextEncoder().encode("time_ms,Test_mV\n0,0\n2,0.2\n4,0.1")));
  await waitFor(() => expect(screen.getByLabelText("Focused lead")).toHaveValue("Test"));
  upload(...["dat", "hea"].map(ext => {
    const name = "00010_hr." + ext;
    return file(name, Uint8Array.from(readFileSync("public/ecg-reference/ptb-xl-1.0.3/" + name)));
  }));
  await waitFor(() => expect(screen.getByLabelText("Focused lead")).toHaveValue("II"));
  expect(screen.getByLabelText("Reference recording")).toHaveValue("local");
  expect(localFetch).toHaveBeenCalledTimes(3);
});

function canvas() {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AQ==");
  return drawImage;
}

it("requires calibrated pixels and a confirmed lead before saving a local image measurement", async () => {
  await workspace();
  const close = vi.fn();
  const draw = canvas();
  vi.stubGlobal("createImageBitmap", vi.fn()
    .mockResolvedValueOnce({ width: 5000, height: 5000, close })
    .mockResolvedValueOnce({ width: 1000, height: 700, close }));
  upload(file("huge.jpg"));
  expect(await screen.findByRole("alert")).toHaveTextContent("20 megapixels");
  upload(file("page.png"));
  await screen.findByLabelText("Source image zoom");
  expect(close).toHaveBeenCalledTimes(2);
  expect(draw).toHaveBeenCalledOnce();
  change("Source image zoom", "2");
  click(/Check calibration/);
  click("Place grid A, then B");
  const surface = screen.getByLabelText(/^Imported original ECG page pixels/);
  vi.stubGlobal("PointerEvent", MouseEvent);
  vi.stubGlobal("DOMPoint", class {
    constructor(public x: number, public y: number) {}
    matrixTransform() { return this; }
  });
  Object.assign(surface, { getScreenCTM: () => ({ inverse: () => ({}) }) });
  fireEvent.pointerDown(surface, { clientX: 40, clientY: 25 });
  fireEvent.pointerUp(surface);
  fireEvent.pointerDown(surface, { clientX: 200, clientY: 25 });
  fireEvent.pointerUp(surface);
  expect(screen.getByLabelText("Grid A x")).toHaveValue(40);
  expect(screen.getByLabelText("Grid B x")).toHaveValue(200);
  change("Calibration span mm", "20");
  change("Paper speed mm per second", "50");
  change("Pixel endpoint bound", "2");
  fireEvent.click(screen.getByLabelText(/I checked the grid/));
  change("Grid A x", "100");
  expect(screen.getByLabelText(/I checked the grid/)).not.toBeChecked();
  change("Grid B x", "300");
  fireEvent.click(screen.getByLabelText(/I checked the grid/));
  click("Return to interval");
  click("Place A");
  change("Endpoint A x", "200");
  click("Place B");
  change("Endpoint B x", "400");
  change("Endpoint B y", "460");
  expect(save()).toBeDisabled();
  change("Image lead label", "V2");
  fireEvent.click(screen.getByLabelText(/Both endpoints/));
  expect(save()).toBeEnabled();
  fireEvent.click(save());
  click("Review 1");
  click("Revise endpoints");
  expect(screen.getByLabelText("Image lead label")).toHaveValue("V2");
  expect(screen.getByLabelText("Endpoint B x")).toHaveValue(400);
});

it("bounds PDF imports, reports page errors and releases the parser on source replacement", async () => {
  await workspace();
  canvas();
  const destroy = vi.fn();
  const page = {
    getViewport: ({ scale }: { scale: number }) => ({ width: 1000 * scale, height: 500 * scale }),
    render: vi.fn(() => ({ promise: Promise.resolve() })),
  };
  const getPage = vi.fn().mockResolvedValueOnce({ getViewport: () => ({ width: 0, height: 0 }) })
    .mockResolvedValueOnce(page).mockRejectedValueOnce(new Error("page unavailable")).mockResolvedValue(page);
  const task = (numPages: number) => ({
    promise: Promise.resolve({ numPages, getPage, loadingTask: { destroy } }),
  });
  getDocument.mockReturnValueOnce(task(101)).mockReturnValueOnce(task(2)).mockReturnValueOnce(task(2));
  upload(file("many.pdf"));
  expect(await screen.findByRole("alert")).toHaveTextContent("100 pages");
  upload(file("bad.pdf"));
  expect(await screen.findByRole("alert")).toHaveTextContent("invalid dimensions");
  expect(destroy).toHaveBeenCalledTimes(2);
  upload(file("valid.pdf"));
  await screen.findByLabelText("PDF page");
  change("PDF page", "2");
  expect(await screen.findByRole("alert")).toHaveTextContent("page unavailable");
  expect(screen.getByLabelText("PDF page")).toHaveValue("1");
  change("PDF page", "2");
  await waitFor(() => expect(screen.getByLabelText("PDF page")).toHaveValue("2"));
  expect(page.render).toHaveBeenCalledTimes(2);
  change("Reference recording", "00010");
  await screen.findByText("Try the evidence demo");
  expect(destroy).toHaveBeenCalledTimes(3);
});

it("focuses overview leads by keyboard and clears the previous window's marks", async () => {
  await workspace();
  click("Try the evidence demo");
  change("Recording time window", "1");
  expect(save()).toBeDisabled();
  const overview = screen.getByText(/12-lead overview/).closest("details")!;
  overview.open = true;
  fireEvent(overview, new Event("toggle"));
  fireEvent.keyDown(screen.getByLabelText("Focus lead V1"), { key: "Enter" });
  expect(screen.getByLabelText("Focused lead")).toHaveValue("V1");
  fireEvent.click(screen.getByLabelText("Focus lead II"));
  expect(screen.getByLabelText("Focused lead")).toHaveValue("II");
});

it("converts pointer placement and dragging into measured time and stops after cancellation", async () => {
  await workspace();
  const strip = screen.getByLabelText(/^Focused recorded ECG/);
  const capture = vi.fn();
  Object.assign(strip, { getScreenCTM: () => ({ inverse: () => ({}) }), setPointerCapture: capture });
  vi.stubGlobal("PointerEvent", class extends MouseEvent {
    readonly pointerId: number;
    constructor(type: string, init: PointerEventInit) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  });
  vi.stubGlobal("DOMPoint", class {
    constructor(public x: number, public y: number) {}
    matrixTransform() { return this; }
  });
  vi.spyOn(strip.closest("svg")!, "getScreenCTM").mockReturnValueOnce(null);
  fireEvent.pointerDown(strip, { clientX: 850 });
  fireEvent.pointerDown(strip, { clientX: 100, clientY: 80 });
  fireEvent.pointerDown(strip, { clientX: 500, clientY: 120 });
  expect(screen.getByLabelText("Endpoint A seconds")).toHaveValue(.25);
  expect(screen.getByLabelText("Endpoint B seconds")).toHaveValue(1.25);
  fireEvent.pointerDown(strip.querySelector('[data-caliper="1"]')!, { pointerId: 7 });
  expect(capture).toHaveBeenCalledWith(7);
  fireEvent.pointerMove(strip, { pointerId: 7, clientX: 600, clientY: 80 });
  fireEvent.pointerCancel(strip, { pointerId: 7 });
  fireEvent.pointerMove(strip, { pointerId: 7, clientX: 900, clientY: 80 });
  expect(screen.getByLabelText("Endpoint B seconds")).toHaveValue(1.5);
  fireEvent.click(screen.getByLabelText("Overlays"));
  fireEvent.pointerDown(strip, { clientX: 0, clientY: 20 });
  expect(screen.getByLabelText("Endpoint A seconds")).toHaveValue(.25);
});

it("reuses only the shared peak between consecutive intervals", async () => {
  await workspace();
  change("Reference recording", "08215");
  await waitFor(() => expect(screen.getByLabelText("Reference recording")).toHaveValue("08215"));
  fireEvent.click(screen.getByText("Show worked landmarks"));
  click("Mark example interval 1");
  fireEvent.click(save());
  click("Measure next interval");
  expect(save()).toBeDisabled();
  expect(screen.getByLabelText("Endpoint A seconds")).toHaveValue(.988);
  change("Endpoint B seconds", "1.59");
  fireEvent.click(save());
  expect(button("Review 2")).toBeEnabled();
  click("Choose another case");
  expect(screen.getByLabelText("Reference recording")).toHaveFocus();
  click(/Add a note/);
  const selector = screen.getByLabelText<HTMLSelectElement>("Supporting measurement");
  change("Supporting measurement", selector.options[1].value);
  expect(selector.value).toBe(selector.options[1].value);
});

it("disposes failed PDF loading tasks and leaves the existing measurement intact", async () => {
  await workspace();
  click("Try the evidence demo");
  const destroy = vi.fn();
  getDocument.mockImplementationOnce(() => ({
    promise: Promise.reject(new Error("corrupt document")), destroy,
  }));
  upload(file("broken.pdf"));
  expect(await screen.findByRole("alert")).toHaveTextContent("corrupt document");
  expect(destroy).toHaveBeenCalledOnce();
  expect(save()).toBeEnabled();
  expect(screen.getByLabelText("Endpoint B seconds")).toHaveValue(1.704);
});

it("keeps the previous source when the browser cannot render image and PDF imports", async () => {
  await workspace();
  const open = vi.spyOn(HTMLInputElement.prototype, "click");
  click(/Open local/);
  expect(open).toHaveBeenCalledOnce();
  upload();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 500, height: 500, close }));
  upload(file("page.png"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Image rendering unavailable/);
  expect(close).toHaveBeenCalledOnce();
  const destroy = vi.fn();
  const getPage = async () => ({ getViewport: () => ({ width: 500, height: 500 }) });
  getDocument.mockReturnValueOnce({ promise: Promise.resolve({ numPages: 1, getPage, loadingTask: { destroy } }) });
  upload(file("page.pdf"));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/Canvas rendering is unavailable/));
  expect(destroy).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("Reference recording")).toHaveValue("00010");
});

it("warns about clipped peaks and allows inspecting source metadata before measurements", async () => {
  await workspace();
  upload(file("peaks.csv", new TextEncoder().encode("time_ms,Test_mV\n0,0\n2,10\n4,0.1")));
  await screen.findByText(/Some recorded peaks exceed/);
  change("Display gain", "20");
  for (const value of ["10", "5", "1"]) {
    click("Lower display gain");
    expect(screen.getByLabelText("Display gain")).toHaveValue(value);
  }
  click(/Source & calibration/);
  expect(screen.getByText("Local import · no upload")).toBeInTheDocument();
  click("Review");
  click(/Start with a measurement/);
  expect(save()).toBeDisabled();
});

it("exports an empty worksheet as text or JSON without raw recording data", async () => {
  await workspace();
  vi.stubGlobal("Blob", NodeBlob);
  const blobs: Blob[] = [];
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL(blob: Blob) { blobs.push(blob); return "blob:worksheet"; }
    static revokeObjectURL = vi.fn();
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  click("Review");
  click("Export summary");
  click("Export full trace");
  expect(await blobs[0].text()).toContain("No measurements saved.");
  expect(await blobs[0].text()).toContain("Original recording excluded.");
  expect(JSON.parse(await blobs[1].text()).rawRecordingIncluded).toBe(false);
});

it.each(["loading", "rendering"])("releases a PDF on unmount while %s", async phase => {
  const { unmount } = render(<ECGWorkspace />);
  await screen.findByText("Try the evidence demo");
  canvas();
  const destroy = vi.fn();
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const renderPage = vi.fn(() => ({ promise: pending }));
  const pdf = {
    numPages: 1, loadingTask: { destroy },
    getPage: async () => ({ getViewport: () => ({ width: 500, height: 500 }), render: renderPage }),
  };
  const load = vi.fn(() => ({ promise: phase === "loading" ? pending.then(() => pdf) : Promise.resolve(pdf) }));
  getDocument.mockImplementationOnce(load);
  upload(file("pending.pdf"));
  await waitFor(() => expect(phase === "loading" ? load : renderPage).toHaveBeenCalledOnce());
  unmount();
  finish();
  await waitFor(() => expect(destroy).toHaveBeenCalledOnce());
});
