"use client";

import Link from "next/link";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { REFERENCE_CASES } from "@/lib/reasonos/reference-ecg";
import { INTERVAL_EXERCISES, type IntervalExercise } from "@/lib/reasonos/interval-exercises";
import { type ImagePoint } from "@/lib/reasonos/recordings";
import {
  MAX_FILE_BYTES, STRIP_WIDTH, STRIP_HEIGHT, calculateWorkspaceInterval, decodeWorkspaceWFDB, decodeWorkspaceCSV, createWorkspaceTrace,
  appendWorkspaceState, workspaceStates, claimNeedsReview, type DigitalECG,
} from "@/lib/reasonos/workspace";
import type { JsonObject, State, Trace } from "@/lib/reasonos/core/browser";
import s from "./ECGWorkspace.module.css";
const SignalOrigin = dynamic(() => import("./ECGSignalOrigin").then(m => m.ECGSignalOrigin));

type Source = {
  id: string; name: string; sha: string; headerSha?: string; local: boolean; referenceId?: string;
  signal?: DigitalECG; image?: string; width: number; height: number; page?: number;
};
type PointPair = [ImagePoint, ImagePoint];
const DEMO_RECORD = "00010";
const DEMO_ENDPOINTS = [433, 852] as const;
const DEMO_REVISED_B = 822;
const evidenceDemoPath = "/work/vector-ekg-reasonos/demo";
const pair = (a: number, b: number, y = 110): PointPair => [{ x: a, y }, { x: b, y }];
const round = (v: number, digits = 1) => Number(v.toFixed(digits));
const leadLabel = (v: string) => v.replace(/^AV/, "aV");
function samplePoint(signal: DigitalECG, view: Pick<IntervalExercise, "lead" | "start" | "seconds" | "gain">, sample: number): ImagePoint {
  const values = signal.millivolts[signal.leads.indexOf(view.lead)];
  return {
    x: (sample / signal.sampleRate - view.start) / view.seconds * STRIP_WIDTH,
    y: STRIP_HEIGHT / 2 - values[sample] * view.gain * 4,
  };
}
function intervalPayload(basis: JsonObject, label: string, result: ReturnType<typeof calculateWorkspaceInterval>, endpointBasis: string): JsonObject {
  return { ...basis, label, durationMs: result.duration, uncertaintyMs: result.uncertainty,
    lowerMs: result.low, upperMs: result.high, sampleIndices: result.sampleIndices, endpointBasis };
}
const hash = async (bytes: BufferSource) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).map(b => b.toString(16).padStart(2, "0")).join("");
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ECGWorkspace({ fullScreen = false, engineeringDemo = false }: { fullScreen?: boolean; engineeringDemo?: boolean }) {
  const [source, setSource] = useState<Source | null>(null), [trace, setTrace] = useState<Trace | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [caseId, setCaseId] = useState("00010"), [lead, setLead] = useState("II"), [windowStart, setWindowStart] = useState(0);
  const [panel, setPanel] = useState<"measure" | "reason" | "review" | "source">("measure");
  const [placed, setPlaced] = useState<[boolean, boolean]>([false, false]), [imageLeadConfirmed, setImageLeadConfirmed] = useState(false);
  const inspector = useRef<HTMLElement>(null), stripFrame = useRef<HTMLDivElement>(null);
  const traceAndActions = useRef<HTMLDivElement>(null);
  const evidenceReview = useRef<HTMLElement>(null);
  const [overlays, setOverlays] = useState(true), [zoom, setZoom] = useState(1), [gain, setGain] = useState(10);
  const [points, setPoints] = useState<PointPair>(() => pair(250, 350)), [grid, setGrid] = useState<PointPair>(() => pair(150, 350));
  const [tool, setTool] = useState<"measure" | "calibrate">("measure"), [nextPoint, setNextPoint] = useState<0 | 1>(0);
  const [mm, setMm] = useState(25), [speed, setSpeed] = useState(25), [errorPx, setErrorPx] = useState(1), [confirmed, setConfirmed] = useState(false);
  const [kind, setKind] = useState("Other"), [imageLead, setImageLead] = useState("II"), [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null);
  const [overviewOpen, setOverviewOpen] = useState(false), [windowSeconds, setWindowSeconds] = useState(10);
  const [pageCount, setPageCount] = useState(0), [page, setPage] = useState(1);
  const pdf = useRef<PDFDocumentProxy | null>(null), pdfInfo = useRef<{ name: string; sha: string; local: boolean } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null), casePicker = useRef<HTMLSelectElement>(null);
  const serial = useRef(0), drag = useRef<0 | 1 | null>(null);
  const worksheets = useRef(new Map<string, Trace>());
  const states = useMemo(() => trace ? workspaceStates(trace) : [], [trace]);
  const saved = states.filter(st => st.role === "measurement" || st.role === "claim");
  const selectedState = saved.find(st => st.id === selected);
  const signal = source?.signal;
  const selectedMeasurement = selectedState?.role === "measurement" ? selectedState : undefined;
  const selectedNote = selectedState?.role === "claim" ? selectedState : undefined;
  const reviewedMeasurement = selectedNote
    ? saved.find(st => st.role === "measurement" && (selectedNote.payload.measurementIds as string[]).includes(st.id))
    : selectedMeasurement;
  const originalMeasurement = saved.find(st => st.id === editing);
  const nextRevision = reviewedMeasurement && saved.findLast(st =>
    st.role === "measurement" && st.payload.revisionOf === reviewedMeasurement.id);
  const revisedMeasurement = nextRevision ?? (reviewedMeasurement?.payload.revisionOf ? reviewedMeasurement : undefined);
  const reviewOriginal = revisedMeasurement
    ? saved.find(st => st.id === revisedMeasurement.payload.revisionOf)
    : reviewedMeasurement;
  const revisionDelta = revisedMeasurement && reviewOriginal
    ? round(Number(revisedMeasurement.payload.durationMs) - Number(reviewOriginal.payload.durationMs), 2)
    : null;
  const reviewedNote = selectedNote ?? saved.findLast(st => st.role === "claim" &&
    (st.payload.measurementIds as string[]).includes(reviewOriginal?.id ?? ""));
  const noteNeedsReview = Boolean(reviewedNote && claimNeedsReview(reviewedNote, states));
  const showEvidenceReview = Boolean(signal && panel === "review" && reviewedMeasurement &&
    (reviewedNote || revisedMeasurement));
  const displayedEvidence = revisedMeasurement ?? reviewedMeasurement;
  const exercise = !engineeringDemo && source?.referenceId ? INTERVAL_EXERCISES[source.referenceId] : undefined;
  function matchesLandmarks(state: State, [first, last]: readonly [number, number]) {
    const indices = state.payload.sampleIndices;
    return exercise && state.role === "measurement" && state.payload.lead === exercise.lead && state.payload.label === exercise.kind &&
      Array.isArray(indices) && typeof indices[0] === "number" && typeof indices[1] === "number" &&
      Math.abs(indices[0] - first) <= exercise.tolerance && Math.abs(indices[1] - last) <= exercise.tolerance;
  }
  const exerciseMeasurements = exercise?.pairs.map(pair => saved.findLast(state =>
    matchesLandmarks(state, pair) && !saved.some(revision => revision.payload.revisionOf === state.id)));
  const nextInterval = exerciseMeasurements?.findIndex(state => !state) ?? -1;
  const previousEndpoints = exerciseMeasurements?.[nextInterval - 1]?.payload.sampleIndices;
  const sharedPeak = exercise && nextInterval > 0 &&
    exercise.pairs[nextInterval - 1][1] === exercise.pairs[nextInterval][0] &&
    Array.isArray(previousEndpoints) && typeof previousEndpoints[1] === "number" ? previousEndpoints[1] : null;
  const traceActions = panel === "measure" && Boolean(exercise);
  const latestUnmatched = exercise && selectedState?.role === "measurement" &&
    !exercise.pairs.some(pair => matchesLandmarks(selectedState, pair)) ? selectedState : null;
  const activeLead = signal ? lead : imageLead;
  const duration = signal ? (signal.sampleCount - 1) / signal.sampleRate : 0;
  const span = Math.min(windowSeconds, duration);
  const panelSpan = Math.min(2.5, span);
  const stripWidth = STRIP_WIDTH, stripHeight = STRIP_HEIGHT;
  const coordWidth = signal ? stripWidth : source?.width ?? 1000;
  const coordHeight = signal ? stripHeight : source?.height ?? 700;
  const visibleOriginal = originalMeasurement ?? (showEvidenceReview && revisedMeasurement ? reviewOriginal : undefined);
  const originalIndices = visibleOriginal?.payload.sampleIndices;
  const originalTimes = signal && visibleOriginal?.payload.lead === lead && Array.isArray(originalIndices)
    ? originalIndices.map(index => Number(index) / signal.sampleRate)
    : [];
  const originalMarkers = originalTimes.length === 2 && originalTimes.every(time => time >= windowStart && time <= windowStart + span)
    ? originalTimes.map(time => (time - windowStart) / span * stripWidth)
    : [];
  const calibrationKey = signal ? JSON.stringify({ source: source.id, sampleRate: signal.sampleRate, units: "mV" }) :
    JSON.stringify({ source: source?.id, grid, mm, speed, errorPx });
  const measurementBasis: JsonObject = { sourceId: source?.id ?? "", lead: activeLead,
    points: points.map(p => [p.x, p.y]), calibrationKey, windowStart, span, windowSeconds,
    calibrationConfirmed: Boolean(signal || confirmed), leadConfirmed: Boolean(signal || imageLeadConfirmed), endpointsConfirmed: placed.every(Boolean), coordinateSystem: signal ? "focused-strip" : "source-image",
    calibration: signal ? { sampleRateHz: signal.sampleRate } : { grid: grid.map(p => [p.x, p.y]), mm, speedMmPerSecond: speed, errorPx } };
  let measured: ReturnType<typeof calculateWorkspaceInterval> | null = null;
  try {
    const metadata = states.find(st => st.role === "source")?.payload;
    if (metadata) measured = calculateWorkspaceInterval(measurementBasis, metadata);
  } catch { /* Incomplete or invalid draft endpoints remain unmeasurable. */ }
  const canSave = Boolean(measured) && placed.every(Boolean) && Boolean(signal || imageLeadConfirmed);




  useEffect(() => {
    if (!fullScreen) return;
    const old = document.body.style.overflow; document.body.style.overflow = "hidden";
    const chrome = Array.from(document.querySelectorAll<HTMLElement>(".site-header, .footer, .skip-link"));
    const previous = chrome.map(element => ({ element, display: element.style.display, inert: element.inert }));
    chrome.forEach(element => { element.inert = true; element.style.display = "none"; });
    return () => { document.body.style.overflow = old; previous.forEach(({ element, display, inert }) => { element.style.display = display; element.inert = inert; }); };
  }, [fullScreen]);

  function install(next: Source) {
    if (!next.page) void closePDF();
    const lesson = next.referenceId ? INTERVAL_EXERCISES[next.referenceId] : undefined;
    setSource(next); setLead(lesson?.lead ?? (next.signal?.leads.includes("II") ? "II" : next.signal?.leads[0] ?? "II"));
    setWindowStart(lesson?.start ?? 0); setWindowSeconds(lesson?.seconds ?? (next.local ? 10 : 2.5)); setOverviewOpen(false); setPlaced([false, false]); setImageLeadConfirmed(false); setZoom(1); setSelected(null); setEditing(null); setDraft(""); setConfirmed(false); setNextPoint(0); setTool("measure"); setGain(lesson?.gain ?? 10);
    setKind(lesson?.kind ?? "Other");
    if (lesson) { setPanel("measure"); setOverlays(true); }
    setPoints(next.signal ? pair(250, 350) : pair(next.width * .25, next.width * .5, next.height * .65));
    setGrid(pair(next.width * .15, next.width * .35, next.height * .8));
    const sourceMetadata: JsonObject = {
      format: next.signal ? "digital-waveform" : "source-image", sha256: next.sha, headerSha256: next.headerSha ?? null,
      localFile: next.local, page: next.page ?? null, width: next.width, height: next.height,
      sampleRateHz: next.signal?.sampleRate ?? null, sampleCount: next.signal?.sampleCount ?? null,
      leads: next.signal?.leads ?? [], sourceDescription: next.local ? "Local file; contents excluded from worksheet" : next.name,
    };
    let nextTrace = worksheets.current.get(next.id) ?? createWorkspaceTrace(next.id, sourceMetadata);
    if (engineeringDemo && next.signal && lesson) {
      const recorded = next.signal;
      const endpoints: PointPair = [samplePoint(recorded, lesson, DEMO_ENDPOINTS[0]), samplePoint(recorded, lesson, DEMO_ENDPOINTS[1])];
      const basis: JsonObject = { sourceId: next.id, lead: lesson.lead, points: endpoints.map(p => [p.x, p.y]),
        calibrationKey: JSON.stringify({ source: next.id, sampleRate: recorded.sampleRate, units: "mV" }),
        windowStart: lesson.start, span: lesson.seconds, windowSeconds: lesson.seconds, coordinateSystem: "focused-strip",
        calibrationConfirmed: true, leadConfirmed: true, endpointsConfirmed: true, calibration: { sampleRateHz: recorded.sampleRate } };
      const measured = calculateWorkspaceInterval(basis, { ...sourceMetadata, sourceId: next.id });
      const measurement = appendWorkspaceState(nextTrace, "measurement", intervalPayload(basis, lesson.kind, measured, "Prepared sample endpoints"), ["source"], undefined, true);
      const measurementId = measurement.transformation.outputStateId;
      const note = measurementId && appendWorkspaceState(measurement.trace, "claim", {
        sourceId: next.id, lead: lesson.lead, measurementIds: [measurementId], status: "proposed; not clinically validated",
        text: `The selected lead II endpoints are ${round(measured.duration, 2)} ms apart.`,
      }, [measurementId], undefined, true);
      if (!measurement.transformation.accepted || !note || !note.transformation.accepted) throw new Error("The prepared trace could not be validated.");
      nextTrace = note.trace;
      setPoints(endpoints); setPlaced([true, true]);
      setSelected(note.transformation.outputStateId); setPanel("review");
    }
    worksheets.current.set(next.id, nextTrace); setTrace(nextTrace); setLoading(false);
  }
  async function closePDF() {
    const old = pdf.current; pdf.current = null; pdfInfo.current = null; setPageCount(0);
    if (old) await old.loadingTask.destroy();
  }
  async function reference(id: string) {
    const token = ++serial.current; setLoading(true); setError(""); setMessage(""); setCaseId(id);
    try {
      const root = "/ecg-reference/ptb-xl-1.0.3";
      const responses = await Promise.all([fetch(`${root}/${id}_hr.hea`), fetch(`${root}/${id}_hr.dat`), fetch(`${root}/provenance.json`)]);
      if (responses.some(r => !r.ok)) throw new Error("Reference recording unavailable. Retry or open a local file.");
      const [headerBytes, buffer, manifest] = await Promise.all([responses[0].arrayBuffer(), responses[1].arrayBuffer(), responses[2].json()]);
      const header = new TextDecoder("utf-8", { fatal: true }).decode(headerBytes);
      const [sha, headerSha] = await Promise.all([hash(buffer), hash(headerBytes)]);
      const entry = manifest.records.find((item: { id: string }) => item.id === id);
      if (!entry || sha !== entry.sha256.dat || headerSha !== entry.sha256.hea) throw new Error("Reference digest mismatch. This recording was not opened.");
      const decoded = decodeWorkspaceWFDB(header, buffer, `${id}_hr.dat`);
      if (serial.current === token) install({ id: sha, name: `PTB-XL · ${id}`, sha, headerSha, local: false, referenceId: id, signal: decoded, width: 1200, height: 700 });
    } catch (e) { if (serial.current === token) { setError(e instanceof Error ? e.message : "Unable to open recording."); setLoading(false); } }
  }
  useEffect(() => {
    void reference(DEMO_RECORD);
    return () => {
      // Invalidate any import still running when this workspace unmounts.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      serial.current++; void pdf.current?.loadingTask.destroy();
    };
    // The initial reference is a one-time import; controls load subsequent sources.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function renderPage(document: PDFDocumentProxy, number: number, info: { name: string; sha: string; local: boolean }, token: number) {
    const pdfPage = await document.getPage(number);
    const base = pdfPage.getViewport({ scale: 1 });
    if (![base.width, base.height].every(v => Number.isFinite(v) && v > 0)) throw new Error("PDF page has invalid dimensions.");
    const scale = Math.min(2.5, 2200 / Math.max(base.width, base.height), Math.sqrt(8_000_000 / (base.width * base.height)));
    const viewport = pdfPage.getViewport({ scale });
    const canvas = window.document.createElement("canvas"); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d"); if (!context) throw new Error("Canvas rendering is unavailable in this browser.");
    await pdfPage.render({ canvasContext: context, canvas, viewport }).promise;
    const image = canvas.toDataURL("image/png");
    if (token === serial.current) {
      install({ id: `${info.sha}:page:${number}`, ...info, image, width: canvas.width, height: canvas.height, page: number });
      setPage(number); setPageCount(document.numPages);
    }
  }
  async function openFiles(files: File[]) {
    if (!files.length) return;
    const token = ++serial.current; setLoading(true); setError(""); setMessage("");
    try {
      if (files.length > 2 || files.some(f => f.size > MAX_FILE_BYTES || !f.size)) throw new Error("Open one PDF/image/CSV or a matching .hea + .dat pair, up to 25 MB per file.");
      const file = files[0], suffix = file.name.split(".").at(-1)?.toLowerCase();
      if (files.length === 2) {
        const hea = files.find(f => /\.hea$/i.test(f.name)), dat = files.find(f => /\.dat$/i.test(f.name));
        if (!hea || !dat || hea.size > 64_000) throw new Error("Select the matching WFDB .hea and .dat files together.");
        const [headerBytes, buffer] = await Promise.all([hea.arrayBuffer(), dat.arrayBuffer()]);
        const header = new TextDecoder("utf-8", { fatal: true }).decode(headerBytes);
        const decoded = decodeWorkspaceWFDB(header, buffer, dat.name);
        const [sha, headerSha] = await Promise.all([hash(buffer), hash(headerBytes)]);
        if (serial.current === token) install({ id: `${sha}:${headerSha}`, name: "Local digital ECG", sha, headerSha, local: true, signal: decoded, width: 1200, height: 700 });
      } else if (suffix === "pdf") {
        const bytes = new Uint8Array(await file.arrayBuffer()), sha = await hash(bytes);
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/ecg-workspace/pdf.worker.min.mjs";
        const task = pdfjs.getDocument({ data: bytes, useSystemFonts: true, useWasm: false, disableFontFace: true });
        let document: PDFDocumentProxy;
        try { document = await task.promise; } catch (e) { await task.destroy(); throw e; }
        if (serial.current !== token) { await document.loadingTask.destroy(); return; }
        if (document.numPages > 100) { await document.loadingTask.destroy(); throw new Error("PDF import is limited to 100 pages."); }
        const info = { name: "Local ECG PDF", sha, local: true };
        try { await renderPage(document, 1, info, token); }
        catch (e) { await document.loadingTask.destroy(); throw e; }
        if (serial.current === token) {
          const old = pdf.current; pdf.current = document; pdfInfo.current = info;
          if (old) void old.loadingTask.destroy();
        } else await document.loadingTask.destroy();
      } else if (suffix === "csv") {
        const bytes = await file.arrayBuffer(), sha = await hash(bytes);
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        const decoded = decodeWorkspaceCSV(text);
        if (serial.current === token) install({ id: sha, name: "Local digital ECG", sha, local: true, signal: decoded, width: 1200, height: 700 });
      } else if (["png", "jpg", "jpeg", "webp"].includes(suffix ?? "")) {
        const bytes = await file.arrayBuffer(), sha = await hash(bytes);
        const bitmap = await createImageBitmap(file);
        if (bitmap.width * bitmap.height > 20_000_000) { bitmap.close(); throw new Error("Image exceeds 20 megapixels. Export a smaller image first."); }
        const canvas = document.createElement("canvas"); canvas.width = bitmap.width; canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d"); if (!ctx) { bitmap.close(); throw new Error("Image rendering unavailable."); }
        ctx.drawImage(bitmap, 0, 0); bitmap.close();
        if (serial.current === token) install({ id: sha, name: "Local ECG image", sha, local: true, image: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height });
      } else throw new Error("Supported: PDF, PNG/JPEG/WebP, CSV, or a WFDB format-16 .hea + .dat pair. DICOM and vendor XML are not supported in this release.");
    } catch (e) { if (serial.current === token) { setError(e instanceof Error ? e.message : "Unable to read this file."); setLoading(false); } }
  }
  async function changePage(number: number) {
    if (!pdf.current || !pdfInfo.current) return;
    const token = ++serial.current; setLoading(true); setError("");
    try { await renderPage(pdf.current, number, pdfInfo.current, token); }
    catch (e) { if (serial.current === token) { setError(e instanceof Error ? e.message : "Unable to render page."); setLoading(false); } }
  }
  const stripPath = useMemo(() => {
    if (!signal) return "";
    const values = signal.millivolts[signal.leads.indexOf(lead)]; if (!values) return "";
    const first = Math.round(windowStart * signal.sampleRate), count = Math.min(values.length - first, Math.floor(span * signal.sampleRate) + 1);
    return Array.from({ length: count }, (_, j) => `${round(j / signal.sampleRate / span * stripWidth, 3)},${round(120 - Math.max(-1e6, Math.min(1e6, values[first + j])) * gain * 4, 3)}`).join(" ");
  }, [signal, lead, windowStart, span, gain, stripWidth]);
  const overviewPaths = useMemo(() => {
    if (!signal) return [];
    const first = Math.round(windowStart * signal.sampleRate);
    const count = Math.min(signal.sampleCount - first, Math.floor(panelSpan * signal.sampleRate) + 1);
    return signal.millivolts.map(values => Array.from({ length: count }, (_, j) =>
      `${round(j / signal.sampleRate / panelSpan * 250, 2)},${round(-Math.max(-1e6, Math.min(1e6, values[first + j])) * gain * 4, 2)}`).join(" "));
  }, [signal, windowStart, panelSpan, gain]);
  const clipped = useMemo(() => {
    if (!signal) return false;
    const first = Math.round(windowStart * signal.sampleRate);
    return signal.leads.some((name, channel) => {
      if (name !== lead && !overviewOpen) return false;
      const seconds = name === lead ? span : panelSpan;
      const limit = (overviewOpen ? 75 : stripHeight / 2) / (gain * 4);
      const end = Math.min(signal.sampleCount, first + Math.floor(seconds * signal.sampleRate) + 1);
      for (let i = first; i < end; i++) if (Math.abs(signal.millivolts[channel][i]) > limit) return true;
      return false;
    });
  }, [signal, lead, windowStart, span, panelSpan, gain, overviewOpen, stripHeight]);
  function goToPanel(next: typeof panel) {
    // Finish the focus handoff before the user can start entering coordinates.
    // A deferred heading focus can interrupt the next field's first edit.
    flushSync(() => setPanel(next));
    if (window.innerWidth <= 760) inspector.current?.scrollIntoView({ block: "start", behavior: "instant" });
    const heading = inspector.current?.querySelector<HTMLElement>("h2, h3");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "nearest" });
  }
  function movePoint(index: 0 | 1, point: ImagePoint) {
    const update = (old: PointPair): PointPair => old.map((p, i) => i === index ? point : p) as PointPair;
    if (tool === "calibrate") { setGrid(update); setConfirmed(false); } else { setPoints(update); setPlaced(old => old.map((v, i) => i === index ? true : v) as [boolean, boolean]); }
  }
  function clearCalipers() {
    setPlaced([false, false]);
    setNextPoint(0);
    setEditing(null);
  }
  function svgPoint(e: React.PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM(); if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    return { x: Math.max(0, Math.min(coordWidth, p.x)), y: Math.max(0, Math.min(coordHeight, p.y)) };
  }
  function placeCalipers(view: IntervalExercise, endpoints?: readonly [number, number?]) {
    if (loading || !signal || editing) return;
    setLead(view.lead); setGain(view.gain); setWindowStart(view.start); setWindowSeconds(view.seconds);
    if (endpoints) {
      const [first, last] = endpoints;
      setPoints([samplePoint(signal, view, first), samplePoint(signal, view, last ?? first)]);
      setPlaced([true, last !== undefined]);
      setNextPoint(last === undefined ? 1 : 0);
    } else {
      clearCalipers();
    }
    setKind(view.kind); setTool("measure"); setOverlays(true); setPanel("measure");
    stripFrame.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => stripFrame.current?.scrollIntoView({ block: "nearest" }));
  }
  function saveMeasurement() {
    if (!source || !trace || !canSave || !measured) return;
    const payload = intervalPayload(measurementBasis, kind, measured, signal ? "User-confirmed sample endpoints; ±1 sample quantization bound only" : "User-confirmed source pixels; scan distortion and landmark ambiguity excluded");

    const result = appendWorkspaceState(trace, "measurement", payload, ["source"], editing ?? undefined);
    setTrace(result.trace); worksheets.current.set(source.id, result.trace);
    if (result.transformation.accepted) {
      setSelected(result.transformation.outputStateId); setEditing(null);
      setMessage(editing ? "Revision saved. The original interval is still available." : exercise ? "Interval saved." : "Interval saved. Add a note about what it shows.");
      if (editing) openEvidenceReview();
    }
    else setMessage("Measurement rejected. Check endpoints and calibration.");
    if (traceActions && !editing) requestAnimationFrame(() => traceAndActions.current?.scrollIntoView({ block: "nearest" }));
  }
  function applyExampleRevision(original: State) {
    const view = INTERVAL_EXERCISES[DEMO_RECORD];
    const metadata = states.find(st => st.role === "source")?.payload;
    if (!engineeringDemo || !view || !source || !signal || !trace || !metadata || loading ||
      original.payload.entryOrigin !== "prepared-example" || original.payload.revisionOf !== null) return;
    const endpoints: PointPair = [samplePoint(signal, view, DEMO_ENDPOINTS[0]), samplePoint(signal, view, DEMO_REVISED_B)];
    const basis: JsonObject = { ...original.payload, points: endpoints.map(p => [p.x, p.y]) };
    const measured = calculateWorkspaceInterval(basis, metadata);
    const result = appendWorkspaceState(trace, "measurement", intervalPayload(basis, String(original.payload.label), measured, "Prepared endpoint revision"), ["source"], original.id, true);
    if (!result.transformation.accepted) { setMessage("The example revision was rejected."); return; }
    const revision = workspaceStates(result.trace).find(state => state.id === result.transformation.outputStateId);
    if (!revision) return;
    setTrace(result.trace); worksheets.current.set(source.id, result.trace);
    inspect(revision);
    setMessage("Revision saved. The original interval is still available.");
    openEvidenceReview();
  }

  function resetExample() {
    if (source) worksheets.current.delete(source.id);
    void reference(DEMO_RECORD);
  }
  function saveClaim() {
    if (!trace || !source || !selectedState || selectedState.role !== "measurement" || draft.trim().length < 3) return;
    const result = appendWorkspaceState(trace, "claim", { sourceId: source.id, text: draft.trim(), lead: selectedState.payload.lead,
      measurementIds: [selectedState.id], status: "proposed; not clinically validated" }, [selectedState.id]);
    setTrace(result.trace); worksheets.current.set(source.id, result.trace);
    if (result.transformation.accepted) {
      setSelected(result.transformation.outputStateId);
      setDraft("");
      setMessage("Note saved with its supporting interval.");
      openEvidenceReview();
    } else {
      setMessage("Claim rejected: source-linked evidence is required.");
    }
  }
  function openEvidenceReview() {
    if (!signal) { goToPanel("review"); return; }
    setPanel("review");
    requestAnimationFrame(() => {
      evidenceReview.current?.focus({ preventScroll: true });
      traceAndActions.current?.scrollIntoView({ block: "nearest" });
    });
  }
  function startRevision(state: State) {
    inspect(state, true);
    if (!signal) { goToPanel("measure"); return; }
    setNextPoint(1);
    setMessage("");
    stripFrame.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => traceAndActions.current?.scrollIntoView({ block: "nearest" }));
  }
  function inspect(state: State, revise = false) {
    setSelected(state.id); setOverlays(true);
    if (state.role === "measurement") {
      const p = state.payload;
      setPlaced([true, true]); setImageLeadConfirmed(true);
      setPoints((p.points as number[][]).map(v => ({ x: v[0], y: v[1] })) as PointPair);
      setWindowSeconds(Number(p.windowSeconds ?? (Number(p.span) <= 2.5 ? 2.5 : Number(p.span) <= 5 ? 5 : 10))); setWindowStart(Number(p.windowStart)); setKind(String(p.label)); setTool("measure");
      if (signal) setLead(String(p.lead)); else {
        setImageLead(String(p.lead));
        const c = p.calibration as { grid: number[][]; mm: number; speedMmPerSecond: number; errorPx: number };
        setGrid(c.grid.map(v => ({ x: v[0], y: v[1] })) as PointPair); setMm(c.mm); setSpeed(c.speedMmPerSecond); setErrorPx(c.errorPx); setConfirmed(true);
      }
      setEditing(revise ? state.id : null); setPanel(revise ? "measure" : "reason");
    } else {
      const measurement = saved.find(st => (state.payload.measurementIds as string[]).includes(st.id));
      if (measurement) {
        const revision = saved.findLast(item => item.role === "measurement" && item.payload.revisionOf === measurement.id);
        inspect(revision ?? measurement);
        setSelected(state.id);
        openEvidenceReview();
      }
    }
  }
  function exportWorksheet(format: "json" | "text") {
    if (!trace || !source) return;
    const summary = saved.map(st => st.role === "measurement" ? `${st.id}: ${st.payload.label}, lead ${st.payload.lead}: ${round(Number(st.payload.durationMs), 3)} ms; endpoint bound ±${round(Number(st.payload.uncertaintyMs), 3)} ms${st.payload.revisionOf ? `; revises ${st.payload.revisionOf}` : ""}` :
      `${st.id}: PROPOSED — ${st.payload.text}; evidence: ${(st.payload.measurementIds as string[]).join(", ")}; ${claimNeedsReview(st, states) ? "NEEDS REVIEW: evidence revised" : "not clinically validated"}`).join("\n");
    download(`reasonos-worksheet.${format === "json" ? "json" : "txt"}`, format === "json" ? JSON.stringify({ version: "1.0.0", purpose: "Educational ECG evidence worksheet", rawRecordingIncluded: false, trace }, null, 2) :
      `ReasonOS · ECG evidence worksheet\nEducational prototype; not a clinical report\nSource SHA-256: ${source.sha}\nPage: ${source.page ?? "digital"}\n\n${summary || "No measurements saved."}\n\nOriginal recording excluded. Notes may contain personal information entered by the user.`, format === "json" ? "application/json" : "text/plain");
  }
  const displayedPoints = tool === "calibrate" ? grid : points;
  const overlay = overlays && source && (tool === "calibrate" || placed.some(Boolean)) && <g className={s.overlay}>
    {(tool === "calibrate" || placed.every(Boolean)) && <path d={`M${displayedPoints[0].x} ${displayedPoints[0].y}L${displayedPoints[1].x} ${displayedPoints[1].y}`} strokeDasharray="5 4" />}
    {displayedPoints.map((p, i) => (tool === "calibrate" || placed[i]) && <g key={i} data-caliper={i} onPointerDown={e => { e.stopPropagation(); drag.current = i as 0 | 1; e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId); }}>
      <line x1={p.x} x2={p.x} y1={Math.max(0, p.y - coordHeight * .16)} y2={Math.min(coordHeight, p.y + coordHeight * .16)} />
      <circle cx={p.x} cy={p.y} r={coordWidth * .009} />
      <text x={p.x + coordWidth * .015} y={p.y - coordHeight * .06} fontSize={coordWidth * .018}>{i === 0 ? "A" : "B"}</text>
    </g>)}
  </g>;
  const pointerProps = {
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => { if (!overlays || loading || showEvidenceReview) return; const p = svgPoint(e); if (p) { movePoint(nextPoint, p); if (!editing) setNextPoint(nextPoint === 0 ? 1 : 0); } },
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => { if (drag.current !== null) { const p = svgPoint(e); if (p) movePoint(drag.current, p); } },
    onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; },
  };
  const lastSavedSamples = selectedState?.payload.sampleIndices;
  const draftSamples = measured?.sampleIndices;
  const alreadySaved = Boolean((traceActions || editing) && selectedState?.role === "measurement" &&
    selectedState.payload.label === kind && selectedState.payload.lead === activeLead &&
    Array.isArray(lastSavedSamples) && Array.isArray(draftSamples) &&
    draftSamples[0] === lastSavedSamples[0] && draftSamples[1] === lastSavedSamples[1]);
  const evidenceInView = overlays && placed.every(Boolean) && displayedEvidence?.payload.lead === lead &&
    displayedEvidence.payload.windowStart === windowStart && displayedEvidence.payload.span === span;
  const saveButton = <button className={s.primary} disabled={!canSave || loading || alreadySaved} onClick={saveMeasurement}>{editing ? "Save revision" : "Save measurement"}</button>;
  const addNote = selectedState?.role === "measurement" && <button className={s.secondary} onClick={() => goToPanel("reason")}>Add a note →</button>;
  const viewTools = <div className={s.viewTools}>
    {signal ? <><label>Lead <select aria-label="Focused lead" value={lead} onChange={e => { setLead(e.target.value); clearCalipers(); }}>{signal.leads.map(name => <option key={name} value={name}>{leadLabel(name)}</option>)}</select></label>
      <label>Gain <select aria-label="Display gain" value={gain} onChange={e => setGain(Number(e.target.value))}><option value="1">1 mm/mV</option><option value="5">5 mm/mV</option><option value="10">10 mm/mV</option><option value="20">20 mm/mV</option></select></label>
      <label>Window <select aria-label="Focused time span" value={windowSeconds} onChange={e => { setWindowSeconds(Number(e.target.value)); setWindowStart(0); clearCalipers(); }}><option value="1">1 s</option><option value="2.5">2.5 s</option><option value="5">5 s</option><option value="10">10 s</option></select></label><span>Calibrated time & voltage axes</span></> : <><label>Zoom <select aria-label="Source image zoom" value={zoom} onChange={e => setZoom(Number(e.target.value))}><option value="1">Fit page</option><option value="1.5">150%</option><option value="2">200%</option><option value="3">300%</option></select></label>
        {pageCount > 0 && <label>Page <select aria-label="PDF page" value={page} disabled={loading} onChange={e => void changePage(Number(e.target.value))}>{Array.from({ length: pageCount }, (_, i) => <option key={i} value={i + 1}>{i + 1} / {pageCount}</option>)}</select></label>}
        <span>{confirmed ? "User-calibrated image" : "Calibrate before measuring"}</span></>}
  </div>;
  let placementCue = `Click or tap to place ${nextPoint === 0 ? "A" : "B"}`;
  if (showEvidenceReview) placementCue = evidenceInView
    ? revisedMeasurement ? "Revised interval" : "Saved interval"
    : "Use Show saved interval to restore the trace.";
  else if (!overlays) placementCue = "Turn on Overlays to place calipers.";
  else if (editing && alreadySaved) placementCue = `Tap a new location for ${nextPoint === 0 ? "A" : "B"}, or drag a caliper.`;
  else if (placed.every(Boolean)) placementCue = measured?.ordered
    ? `${round(measured.duration, 2)} ms selected`
    : "Place A before B. Drag a caliper to adjust it.";
  const exampleReady = engineeringDemo && !revisedMeasurement && reviewedMeasurement?.payload.entryOrigin === "prepared-example";
  const canRestartExample = engineeringDemo && Boolean(revisedMeasurement) && saved.every(state => state.payload.entryOrigin === "prepared-example");
  const Heading = fullScreen ? "h1" : "h2";
  const Subheading = fullScreen ? "h2" : "h3";
  return <section className={`${s.workspace} ${fullScreen ? s.fullScreen : ""} ${engineeringDemo ? s.engineering : ""}`} aria-labelledby="workspace-title" data-ecg-workspace data-ecg-fullscreen={fullScreen || undefined}>
    <header className={s.masthead}>
      {engineeringDemo ? <>
        <div><span className={s.productName}>ReasonOS</span><Heading id="workspace-title">Evidence change review</Heading><p>Change one ECG sample endpoint and see which saved observation needs review.</p></div>
        <Link href="/work/vector-ekg-reasonos/workspace">Open ECG workspace ↗</Link>
      </> : <>
        <div><Heading id="workspace-title">ECG workspace</Heading><p>Choose a case, mark two points, and check what the interval tells you.</p></div>
        <nav className={s.workspaceLinks} aria-label="Workspace links">
          <Link href={evidenceDemoPath}>Engineering demo ↗</Link>
          {fullScreen ? <Link href="/work/vector-ekg-reasonos">← Case study</Link> : <Link href="/work/vector-ekg-reasonos/workspace">Open full screen ↗</Link>}
        </nav>
      </>}
    </header>
    {!engineeringDemo && <div className={s.toolbar}>
      <label>Practice case <select ref={casePicker} aria-label="Reference recording" value={source?.local ? "local" : source?.referenceId ?? caseId} disabled={loading} onChange={e => void reference(e.target.value)}>
        {source?.local && <option value="local">Local recording</option>}
        {Object.entries(INTERVAL_EXERCISES).map(([id, lesson]) => <option key={id} value={id}>{lesson?.title}</option>)}
        {REFERENCE_CASES.filter(item => !INTERVAL_EXERCISES[item.id]).map(item => <option key={item.id} value={item.id}>Free measurement · PTB-XL {item.id}</option>)}
      </select></label>
      <button className={s.open} disabled={loading} onClick={() => fileInput.current?.click()}>Open local ECG <span>↑</span></button>
      <input ref={fileInput} className={s.file} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.hea,.dat" aria-label="Open local ECG files" onChange={e => { void openFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <span className={s.private}>Local files stay in this browser tab</span>
    </div>}
    {error && <div className={s.error} role="alert">{error} <button disabled={loading} onClick={() => void reference(caseId)}>Reload reference</button></div>}
    <div className={s.layout}>
      <div className={s.recording}>
        <div className={s.recordingHead}><div><strong>{source?.name ?? "Opening reference recording…"}</strong><span>{source?.local ? "PRIVATE IMPORT" : "RECORDED REFERENCE"} · {signal ? `${signal.sampleRate} Hz · ${signal.leads.length} leads · ${round(duration, 2)} s` : source ? `Original page pixels · ${source.width} × ${source.height}` : "Verifying source"}</span></div>
          <label><input type="checkbox" checked={overlays} onChange={e => setOverlays(e.target.checked)} /> Overlays</label>
        </div>
        {loading && <p role="status" className={source ? s.loadingCase : s.loading}>Opening and checking recording…</p>}
        {source && <div className={loading ? s.pending : undefined} aria-busy={loading}>
          {!exercise && !engineeringDemo && viewTools}
          {signal ? <>
            {clipped && <p className={s.clipping} role="status">Some recorded peaks exceed the vertical display range. Original values are retained. {gain > 1 && <button onClick={() => setGain(gain > 10 ? 10 : gain > 5 ? 5 : 1)}>Lower display gain</button>}</p>}

            {exercise && !editing && !showEvidenceReview && <div className={s.practice}>
              <Subheading>{exercise.title}</Subheading>
              <div className={s.landmarks}>
                {exercise.landmarks.map((landmark, index) => <p key={landmark}><b>{index === 0 ? "A" : "B"}</b>{index === 0 && sharedPeak !== null ? "Use the middle R peak for interval two." : landmark}</p>)}
              </div>
              {(lead !== exercise.lead || kind !== exercise.kind || windowStart !== exercise.start || windowSeconds !== exercise.seconds) &&
                <button onClick={() => placeCalipers(exercise)}>Return to exercise view in lead {exercise.lead}</button>}
              <details key={source.referenceId}><summary>Show worked landmarks</summary>
                <p>These landmarks were marked by hand. The exercise compares each saved endpoint within {exercise.tolerance * 2} ms of its example mark.</p>
                {exercise.pairs.map((indices, i) => <button key={indices[0]} onClick={() => placeCalipers(exercise, indices)}>
                  {source.referenceId === "00010" ? "Mark two example peaks" : `Mark example ${exercise.pairs.length > 1 ? `interval ${i + 1}` : exercise.kind === "RR" ? "peaks" : "endpoints"}`}
                </button>)}
              </details>
              {source.referenceId === "00010" && !saved.length && !placed.some(Boolean) && <div className={s.demoEntry} id="evidence-demo">
                <button onClick={() => placeCalipers(exercise, exercise.pairs[0])}>Try the evidence demo</button>
                <p>Save the example interval, link a note, then move a caliper to see what needs review.</p>
              </div>}
            </div>}
            <div ref={traceAndActions}>
              <div className={s.stripHead}><strong>Lead {leadLabel(lead)} <span>· {round(windowStart, 2)}–{round(windowStart + span, 2)} s</span></strong><span role="status">{placementCue}</span></div>
              <div ref={stripFrame} className={s.stripFrame} tabIndex={0} role="region" aria-label="Focused trace; scroll horizontally on narrow screens"><svg viewBox={`0 0 ${stripWidth} ${stripHeight}`} className={s.strip} preserveAspectRatio="none" role="group" aria-label="Focused recorded ECG with movable calipers; exact endpoints are editable in the measurement panel" {...pointerProps}>
                <defs><pattern id="ws-strip-minor" width={stripWidth / span / 25} height="4" patternUnits="userSpaceOnUse"><path d={`M${stripWidth / span / 25} 0H0V4`} fill="none" stroke="#d3dfd8" strokeWidth=".4" /></pattern><pattern id="ws-strip-major" width={stripWidth / span / 5} height="20" patternUnits="userSpaceOnUse"><rect width={stripWidth / span / 5} height="20" fill="url(#ws-strip-minor)"/><path d={`M${stripWidth / span / 5} 0H0V20`} fill="none" stroke="#b8cdc3" strokeWidth=".5" /></pattern></defs>
                <rect width={stripWidth} height={stripHeight} fill="#fcfcf8"/><rect width={stripWidth} height={stripHeight} fill="url(#ws-strip-major)"/>
                {overlays && originalMarkers.length === 2 && (!showEvidenceReview || evidenceInView) && <g aria-hidden="true" className={s.originalMarkers}>
                  <path d={`M${originalMarkers[0]} 38V18H${originalMarkers[1]}V38`} />
                  {originalMarkers.map((x, index) => <line key={index} x1={x} x2={x} y1={38} y2={stripHeight} />)}
                </g>}
                <polyline points={stripPath} fill="none" stroke="#233b35" strokeWidth="1.3"/>
                {showEvidenceReview ? <g className={s.reviewOverlay}>{evidenceInView && overlay}</g> : overlay}
              </svg></div>
              {overlays && originalMarkers.length === 2 && (!showEvidenceReview || evidenceInView) && <div className={s.overlayLegend}>
                <span>Original endpoints</span><span>{editing ? "Current calipers" : "Revised calipers"}</span>
              </div>}
              {signal && editing && originalMeasurement && <div className={s.revisionEditor}>
                <div><strong>Revise the saved interval</strong><p>Tap the trace to move the selected caliper. The original {round(Number(originalMeasurement.payload.durationMs), 2)} ms measurement stays in the worksheet.</p></div>
                <div className={s.traceButtons}>
                  {([0, 1] as const).map(i => <button key={i} aria-pressed={nextPoint === i} onClick={() => { setNextPoint(i); setOverlays(true); }}>Move {i ? "B" : "A"}</button>)}
                  {saveButton}
                  <button onClick={() => { inspect(originalMeasurement); setMessage(""); openEvidenceReview(); }}>Cancel</button>
                </div>
              </div>}
              {showEvidenceReview && reviewedMeasurement && <section ref={evidenceReview} tabIndex={-1} className={s.evidenceReview} aria-label="Evidence review" data-review-needed={noteNeedsReview}>
                <header className={s.reviewHeading}>
                  <Subheading>{noteNeedsReview ? "Observation needs review" : revisedMeasurement ? "Interval revised" : "Observation linked to measurement"}</Subheading>
                  <p>{reviewedMeasurement.payload.label as string} · Lead {leadLabel(String(reviewedMeasurement.payload.lead))} · {source.name}</p>
                </header>
                <dl className={s.revisionValues} data-comparison={Boolean(revisedMeasurement)}>
                  <div><dt>{revisedMeasurement ? "Original interval" : "Supporting interval"}</dt><dd>{round(Number((reviewOriginal ?? reviewedMeasurement).payload.durationMs), 2)} <span>ms</span></dd></div>
                  {revisedMeasurement && <div>
                    <dt>Revised interval</dt>
                    <dd>{round(Number(revisedMeasurement.payload.durationMs), 2)} <span>ms</span></dd>
                    {revisionDelta !== null && <dd className={s.revisionDelta}>{revisionDelta === 0 ? "Same duration" : `${Math.abs(revisionDelta)} ms ${revisionDelta < 0 ? "shorter" : "longer"}`}</dd>}
                  </div>}
                </dl>
                {reviewedNote && <blockquote><small>Saved observation</small>{String(reviewedNote.payload.text)}</blockquote>}
                {noteNeedsReview && <p>The observation still cites the original measurement. Review it against the revised interval before relying on it.</p>}
                {exampleReady && <p className={s.exampleAction}>Prepared example. Apply a 30-sample shift (60 ms earlier) to endpoint B. The ECG samples stay fixed.</p>}
                <div className={s.traceButtons}>
                  {exampleReady && <button className={s.primary} disabled={loading} onClick={() => applyExampleRevision(reviewedMeasurement)}>Apply example revision</button>}
                  {revisedMeasurement
                    ? <button className={s.primary} onClick={() => { inspect(revisedMeasurement); setMessage(""); goToPanel("reason"); }}>Write a note on revised interval</button>
                    : <button className={exampleReady ? undefined : s.primary} onClick={() => startRevision(reviewedMeasurement)}>{engineeringDemo ? "Move calipers manually" : "Revise this interval"}</button>}
                  {!evidenceInView && displayedEvidence && <button onClick={() => {
                    inspect(displayedEvidence);
                    setSelected(selected);
                    openEvidenceReview();
                  }}>Show saved interval</button>}
                  {engineeringDemo
                    ? <button onClick={() => exportWorksheet("json")}>Download trace JSON</button>
                    : <button onClick={() => goToPanel("review")}>View worksheet history</button>}
                  {canRestartExample && <button disabled={loading} onClick={resetExample}>Restart example</button>}
                </div>
                {engineeringDemo && <p className={s.limit}>Engineering prototype. The review flag follows a recorded dependency.</p>}
              </section>}
              {traceActions && !editing && <div className={s.traceActions} role="group" aria-label="Trace actions">
                <div className={s.traceButtons}>
                  {saveButton}
                  {exercise && sharedPeak !== null && !editing && <button className={alreadySaved && !latestUnmatched ? s.primary : undefined} disabled={loading} onClick={() => {
                    placeCalipers(exercise, [sharedPeak]);
                    setMessage("The last R peak is now A. Place B on the next R peak.");
                  }}>Measure next interval</button>}
                </div>
                <div className={s.traceStatus} role="status">{message}</div>
                <div role="status">{exercise && exerciseMeasurements && saved.some(state => state.role === "measurement") && <div className={s.practiceResult}>
                  <strong>{nextInterval < 0 && !latestUnmatched ? "What the evidence supports" : "Check your measurement"}</strong>
                  {latestUnmatched && <p>{round(Number(latestUnmatched.payload.durationMs), 2)} ms saved. {latestUnmatched.payload.lead !== exercise.lead || latestUnmatched.payload.label !== exercise.kind
                    ? `Use the ${exercise.title.split(" · ")[0]} interval in lead ${exercise.lead}. Select Return to exercise view to reset the trace.`
                    : "The endpoints differ from the worked landmarks. Drag A or B to adjust, or open Show worked landmarks to compare."}</p>}
                  {nextInterval < 0 && !latestUnmatched && <>
                    <p>{exerciseMeasurements.map(state => `${round(Number(state?.payload.durationMs), 2)} ms`).join(" and ")}{exerciseMeasurements.length > 1 && ` · ${round(Math.abs(Number(exerciseMeasurements[0]?.payload.durationMs) - Number(exerciseMeasurements[1]?.payload.durationMs)), 2)} ms apart`}.</p>
                    {exercise.kind === "RR" && exerciseMeasurements.length === 1 && <p><b>{round(60000 / Number(exerciseMeasurements[0]?.payload.durationMs), 1)} bpm</b> for this pair of beats (60,000 ÷ R–R in milliseconds).</p>}
                    <p>{exercise.interpretation}</p>
                  </>}
                  {nextInterval >= 0 && <p>{exerciseMeasurements.filter(Boolean).length} of {exercise.pairs.length} exercise intervals matched. {sharedPeak !== null && "Use Measure next interval to carry the middle peak forward."}</p>}
                  {sharedPeak === null && <a href="https://doi.org/10.1016/j.jacc.2007.01.024">ECG measurement reference</a>}
                </div>}</div>
                {nextInterval < 0 && <div className={s.traceButtons}>
                  {source.referenceId === "00010" && selectedMeasurement
                    ? <button className={s.primary} onClick={() => goToPanel("reason")}>Add a note →</button>
                    : addNote}
                  <button className={source.referenceId !== "00010" && alreadySaved && !latestUnmatched ? s.primary : undefined} onClick={() => casePicker.current?.focus()}>Choose another case</button>
                </div>}
              </div>}
            </div>
            {exercise && viewTools}
            {!engineeringDemo && <>
            <label className={s.timeline}>Time window <input type="range" aria-label="Recording time window" min="0" max={Math.max(0, duration - span)} step={1 / signal.sampleRate} value={windowStart} disabled={duration <= span} onChange={e => { setWindowStart(Number(e.target.value)); clearCalipers(); }}/><output>{round(windowStart, 2)} s</output></label>
            <details className={s.overview} open={overviewOpen} onToggle={e => setOverviewOpen(e.currentTarget.open)}><summary>{signal.leads.length}-lead overview <span>Recorded signals · select a lead to focus</span></summary><div className={s.paperFrame} role="region" tabIndex={0} aria-label="Recorded ECG lead overview; select a lead below to inspect it">
              <svg viewBox={`0 0 1200 ${Math.ceil(signal.leads.length / 4) * 180 + 80}`} className={s.paper} role="group" aria-label={`Overview rendered directly from recorded digital samples; all panels show the same ${round(panelSpan, 3)}-second window`}>
                <defs><pattern id="ws-grid" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M4 0H0V4" fill="none" stroke="#d4deda" strokeWidth=".35" /></pattern><pattern id="ws-major" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="url(#ws-grid)"/><path d="M20 0H0V20" fill="none" stroke="#b8c9c2" strokeWidth=".45"/></pattern>
                <clipPath id="ws-cell"><rect width="250" height="150" y="-75" /></clipPath></defs>
                <rect width="1200" height="620" fill="#fcfcf8" />
                <text x="26" y="26" fontSize="12" fill="#536761">{source.name} · recorded samples · all panels {round(windowStart, 2)}–{round(windowStart + panelSpan, 2)} s</text>
                {signal.leads.map((name, i) => {
                  const standard = [["I", "AVR", "V1", "V4"], ["II", "AVL", "V2", "V5"], ["III", "AVF", "V3", "V6"]];
                  const fullStandard = signal.leads.length === 12 && standard.flat().every(n => signal.leads.includes(n));
                  const row = fullStandard ? standard.findIndex(r => r.includes(name)) : Math.floor(i / 4);
                  const col = fullStandard ? standard[row].indexOf(name) : i % 4;
                  const path = overviewPaths[i];
                  return <g key={name} role="button" tabIndex={0} aria-label={`Focus lead ${leadLabel(name)}`} onClick={() => { setLead(name); clearCalipers(); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLead(name); clearCalipers(); } }} transform={`translate(${28 + col * 295} ${145 + row * 180})`}>
                    <rect width="250" height="150" y="-75" fill="url(#ws-major)" stroke={lead === name ? "#087e87" : "#d6ded8"} strokeWidth={lead === name ? 1.5 : .5}/>
                    <text x="6" y="-58" fill="#314f47" fontSize="13">{leadLabel(name)}</text>
                    <g clipPath="url(#ws-cell)"><polyline points={path} fill="none" stroke="#233b35" strokeWidth="1" /></g>
                  </g>;
                })}
              </svg>
            </div></details>
            </>}
          </> : <div className={s.imageFrame} role="region" tabIndex={0} aria-label="Original ECG page with overlays; scroll to inspect when zoomed">
            <svg viewBox={`0 0 ${source.width} ${source.height}`} style={{ width: `${zoom * 100}%` }} role="group" aria-label="Imported original ECG page pixels; no waveform reconstruction or automatic interpretation" className={s.sourceImage} {...pointerProps}>
              <image href={source.image} width={source.width} height={source.height} />{overlay}
            </svg>
          </div>}
          <div className={s.sourceFooter}><span>{signal ? "Recorded samples · no smoothing or generated beats" : "Original pixels · no inferred digital waveform"}</span><button onClick={() => setPanel("source")}>Source & calibration ↗</button></div>
        </div>}
      </div>
      <aside ref={inspector} id="workspace-inspector" className={s.inspector} aria-label="Measurements and reasoning">
        <nav className={s.tabs} aria-label="Evidence panels">{(["measure", "reason", "review", "source"] as const).map(name => <button key={name} aria-pressed={panel === name} onClick={() => goToPanel(name)}>{name === "reason" ? "Notes" : name[0].toUpperCase() + name.slice(1)}{name === "review" && saved.length > 0 ? ` ${saved.length}` : ""}</button>)}</nav>
        {panel === "measure" && <div className={s.panel}>
          <Subheading tabIndex={-1}>{editing ? "Revise measurement" : "Measure an interval"}</Subheading>
          <p>{editing ? "Adjust an endpoint. Saving keeps the earlier interval and flags notes linked to it." : "Place A and B on the trace, or enter their positions below."}</p>
          <div className={s.fields}><label>Interval <select aria-label="Interval type" value={kind} onChange={e => setKind(e.target.value)}>{["RR", "PR", "QRS", "QT", "Other"].map(k => <option key={k} value={k}>{k === "Other" ? "Manual interval" : k}</option>)}</select></label>
            {!signal && <label>Lead <input aria-label="Image lead label" value={imageLead} maxLength={40} onChange={e => { setImageLead(e.target.value); setImageLeadConfirmed(false); }} /></label>}</div>
          {!signal && <div className={s.calibrationNotice}>{confirmed ? "Grid calibration confirmed by you." : "First calibrate a known horizontal grid span."}<button onClick={() => { setPanel("source"); setTool("calibrate"); setOverlays(true); }}>Check calibration →</button></div>}
          <div className={s.pointButtons}>{([0, 1] as const).map(i => <button key={i} aria-pressed={nextPoint === i} onClick={() => { setTool("measure"); setNextPoint(i); setOverlays(true); }}>Place {i === 0 ? "A" : "B"}</button>)}</div>
          <fieldset className={s.endpoints}><legend>{signal ? "Endpoints · seconds from recording start" : "Endpoints · source pixels"}</legend>{points.map((p, i) => <div key={i}><span>{i === 0 ? "A" : "B"}</span><label><span className={s.srOnly}>{i === 0 ? "A" : "B"} {signal ? "time in seconds" : "x coordinate"}</span><input aria-label={`Endpoint ${i === 0 ? "A" : "B"} ${signal ? "seconds" : "x"}`} type="number" step={signal ? 1 / signal.sampleRate : "any"} min={signal ? windowStart : 0} max={signal ? windowStart + span : coordWidth} value={signal ? round(windowStart + p.x / stripWidth * span, 6) : round(p.x, 2)} onChange={e => { const x = signal ? (Number(e.target.value) - windowStart) / span * stripWidth : Number(e.target.value); setPoints(old => old.map((v, j) => j === i ? { ...v, x } : v) as PointPair); setPlaced(old => old.map((v, j) => j === i ? true : v) as [boolean, boolean]); }}/></label>
            {!signal && <label><span className={s.srOnly}>{i === 0 ? "A" : "B"} y coordinate</span><input aria-label={`Endpoint ${i === 0 ? "A" : "B"} y`} type="number" step="any" min="0" max={coordHeight} value={round(p.y, 2)} onChange={e => { const y = Number(e.currentTarget.value); setPoints(old => old.map((v, j) => j === i ? { ...v, y } : v) as PointPair); setPlaced(old => old.map((v, j) => j === i ? true : v) as [boolean, boolean]); }}/></label>}</div>)}</fieldset>
          {!signal && <label className={s.check}><input type="checkbox" checked={imageLeadConfirmed} onChange={e => setImageLeadConfirmed(e.target.checked)} /> Both endpoints use the stated lead and the same time scale.</label>}
          <div className={s.readout}><span>{!placed.every(Boolean) ? "Preview" : kind === "Other" ? "Selected" : kind} interval</span><strong>{canSave && measured?.ordered ? round(measured.duration, 2) : "—"}<small> ms</small></strong><p>{canSave && measured?.ordered ? `±${round(measured.uncertainty, 2)} ms · ${signal ? "sample rounding only" : "pixel placement only"}` : "Select both endpoints to measure."}</p>{canSave && measured?.ordered && kind === "RR" && measured.duration > 0 && <p><b>{round(60000 / measured.duration, 1)} bpm</b> from this interval (60,000 ÷ {round(measured.duration, 2)} ms). One interval does not establish a regular rhythm.</p>}</div>
          <small className={s.limit}>{signal ? "Manual landmark selection and acquisition uncertainty are additional." : "Bound uses your pixel-placement estimate. Perspective, paper distortion and ambiguous feature boundaries are additional."}</small>
          {!traceActions && !(signal && editing) && saveButton}
          {!editing && (!traceActions || nextInterval >= 0) && addNote}
        </div>}
        {panel === "reason" && <div className={s.panel}><Subheading tabIndex={-1}>Write an observation</Subheading><p>Choose the saved interval your note depends on.</p>
          <label>Supporting measurement<select aria-label="Supporting measurement" value={selectedState?.role === "measurement" ? selectedState.id : ""} onChange={e => { const st = saved.find(v => v.id === e.target.value); if (st) inspect(st); }}><option value="">Select saved evidence</option>{saved.filter(st => st.role === "measurement").map(st => <option key={st.id} value={st.id}>{st.payload.label as string} · {st.payload.lead as string} · {round(Number(st.payload.durationMs))} ms · {st.id}</option>)}</select></label>
          <label>Your observation and reasoning<textarea aria-label="Observation and reasoning" value={draft} maxLength={2000} onChange={e => setDraft(e.target.value)} placeholder="What does this interval show?" rows={4}/></label>
          {selectedState?.role === "measurement" && selectedState.payload.label === "RR" && <button className={s.secondary} onClick={() => { const ms = Number(selectedState.payload.durationMs); setDraft(`The selected peaks are ${round(ms, 2)} ms apart (${round(60000 / ms, 1)} bpm for this interval). One interval does not establish regularity.`); }}>Use the interval in my note</button>}
          <button className={s.primary} disabled={!selectedState || selectedState.role !== "measurement" || draft.trim().length < 3 || loading} onClick={saveClaim}>Save note</button>
        </div>}
        {panel === "review" && <div className={s.panel}><Subheading tabIndex={-1}>{engineeringDemo ? "Evidence history" : "Review your work"}</Subheading><p>{engineeringDemo ? "The observation stays linked to the exact measurement it cited." : "Revise a saved interval to see which notes need another look."}</p>
          {!saved.length && <div className={s.empty}>No saved evidence yet.<button onClick={() => setPanel("measure")}>Start with a measurement →</button></div>}
          <ol className={s.journal}>{saved.map(st => {
            const isNote = st.role === "claim";
            const previous = saved.find(item => item.id === st.payload.revisionOf);
            const evidence = isNote ? saved.find(item => (st.payload.measurementIds as string[]).includes(item.id)) : undefined;
            const needsReview = isNote && claimNeedsReview(st, states);
            return <li key={st.id} data-selected={selected === st.id} data-needs-review={needsReview}>
              <button className={s.journalItem} onClick={() => inspect(st)}>
                <span>{isNote ? `Note${evidence ? ` · based on ${round(Number(evidence.payload.durationMs), 2)} ms` : ""}` : `${st.payload.label} · lead ${st.payload.lead}`}</span>
                <strong>{isNote ? String(st.payload.text) : `${round(Number(st.payload.durationMs), 2)} ms`}</strong>
                <small>{isNote ? needsReview ? "Needs review · supporting measurement revised" : "Saved observation · not a diagnosis" : previous ? `Was ${round(Number(previous.payload.durationMs), 2)} ms · earlier version retained` : "Saved endpoints"}</small>
                {engineeringDemo && <code className={s.stateReference}>{st.id}{isNote && evidence ? ` cites ${evidence.id}` : previous ? ` revises ${previous.id}` : " from source"}</code>}
              </button>
              {!isNote && <button className={s.revise} onClick={() => startRevision(st)}>Revise endpoints</button>}
            </li>;
          })}</ol>
          {engineeringDemo && source && signal && <details className={s.sourceEvidence}>
            <summary>Source and sample lineage</summary>
            <dl className={s.metadata}>
              <div><dt>Recording</dt><dd><a href="https://physionet.org/content/ptb-xl/1.0.3/">PTB-XL 1.0.3</a> · {source.referenceId} · {signal.sampleRate} Hz</dd></div>
              <div><dt>Waveform SHA-256</dt><dd className={s.digest}>{source.sha}</dd></div>
              <div><dt>WFDB header SHA-256</dt><dd className={s.digest}>{source.headerSha}</dd></div>
              {saved.filter(st => st.role === "measurement" && Array.isArray(st.payload.sampleIndices)).map(st => <div key={st.id}>
                <dt>{st.id} · endpoint samples</dt><dd className={s.digest}>{(st.payload.sampleIndices as number[]).join(" → ")}</dd>
              </div>)}
            </dl>
            <p>Both file hashes match the bundled reference manifest. Duration is the sample difference divided by {signal.sampleRate} Hz. The ±{round(1000 / signal.sampleRate, 2)} ms sampling bound excludes landmark placement uncertainty.</p>
          </details>}
          <div className={s.export}><button disabled={!trace} onClick={() => exportWorksheet("text")}>Export summary</button><button disabled={!trace} onClick={() => exportWorksheet("json")}>Export full trace</button></div><small className={s.limit}>Exports omit the recording. Your written notes are included. Worksheets last for this tab session; export before closing.</small>
        </div>}
        {panel === "source" && <div className={s.panel}><Subheading tabIndex={-1}>{signal ? "Recorded digital signal" : "Original source page"}</Subheading><p>{signal ? "Voltage is decoded from original samples using the header gain and baseline. Time comes from the sample rate." : "The page remains an image. Calibrate a known paper-grid span before recording a time interval."}</p>
          {!signal && source && <><div className={s.pointButtons}><button aria-pressed={tool === "calibrate"} onClick={() => { setTool("calibrate"); setNextPoint(0); setOverlays(true); }}>Place grid A, then B</button><button onClick={() => { setTool("measure"); setPanel("measure"); }}>Return to interval</button></div>
            <p className={s.limit}>Choose two points along one horizontal grid line. Verify the span and printed speed yourself. This corrects rotation, not perspective distortion.</p>
            <div className={s.fields}><label>Grid span (mm)<input aria-label="Calibration span mm" type="number" step="any" min=".1" max="1000" value={mm} onChange={e => { setMm(Number(e.target.value)); setConfirmed(false); }}/></label><label>Paper speed (mm/s)<input aria-label="Paper speed mm per second" type="number" min="1" max="200" value={speed} onChange={e => { setSpeed(Number(e.target.value)); setConfirmed(false); }}/></label><label>Endpoint bound (px)<input aria-label="Pixel endpoint bound" type="number" min="0" max="100" value={errorPx} onChange={e => { setErrorPx(Number(e.target.value)); setConfirmed(false); }}/></label></div>
            <fieldset className={s.endpoints}><legend>Grid endpoints · source pixels</legend>{grid.map((p, i) => <div key={i}><span>{i ? "B" : "A"}</span>{(["x", "y"] as const).map(axis => <label key={axis}><span className={s.srOnly}>Grid {i ? "B" : "A"} {axis}</span><input aria-label={`Grid ${i ? "B" : "A"} ${axis}`} type="number" step="any" min="0" max={axis === "x" ? coordWidth : coordHeight} value={round(p[axis], 2)} onChange={e => { const value = Number(e.currentTarget.value); setGrid(old => old.map((v, j) => j === i ? { ...v, [axis]: value } : v) as PointPair); setConfirmed(false); }}/></label>)}</div>)}</fieldset>
            <label className={s.check}><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I checked the grid span and printed paper speed.</label>
          </>}
          {source && <dl className={s.metadata}><dt>Source</dt><dd>{source.local ? "Local import · no upload" : "PTB-XL 1.0.3 · CC BY 4.0"}</dd><dt>SHA-256</dt><dd className={s.digest}>{source.sha}</dd>{source.page && <><dt>PDF page</dt><dd>{source.page} of {pageCount}</dd></>}{signal && <><dt>Sampling</dt><dd>{signal.sampleRate} samples/s · {signal.sampleCount} samples/lead</dd><dt>Voltage</dt><dd>Millivolts · original calibration</dd></>}</dl>}
          <details className={s.formats}><summary>Supported files & limits</summary><p>PDF (up to 100 pages), PNG/JPEG/WebP, CSV, or WFDB .hea + .dat selected together. 25 MB per file.</p><p>WFDB: one multiplexed format-16 file, 1–12 channels, explicit mV/µV calibration and checksums. Other encodings and missing samples are rejected.</p><p>CSV: <code>time_ms,I_mV,II_mV</code> then numeric rows at a uniform interval. Up to 2 million samples across leads.</p><p>DICOM, SCP-ECG and vendor XML are not supported. PDF/image import does not recover raw samples.</p></details>
          <p className={s.limit}><a href="/reasonos/review/index.html" target="_blank" rel="noreferrer">Independent review tasks ↗</a><br/><a href="https://physionet.org/content/ptb-xl/1.0.3/" target="_blank" rel="noreferrer">PTB-XL source & attribution ↗</a> · <a href="https://wfdb.io/spec/" target="_blank" rel="noreferrer">WFDB specification ↗</a></p>
        </div>}
        <div className={s.feedback} role="status" aria-live="polite">{(!traceActions && message) || "Educational prototype · no automated diagnosis"}</div>
      </aside>
    </div>
    {fullScreen && !engineeringDemo && <SignalExplanation />}
  </section>;
}

function SignalExplanation() {
  const [open, setOpen] = useState(false);
  return <details className={s.signalExplanation} onToggle={e => setOpen(e.currentTarget.open)}><summary>How an ECG forms</summary>{open && <SignalOrigin />}</details>;
}
