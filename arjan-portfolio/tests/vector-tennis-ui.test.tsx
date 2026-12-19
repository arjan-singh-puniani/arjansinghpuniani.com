import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { VectorTennisLab } from "@/components/VectorTennisLab";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Drive the real simulation in 25 ms frames. Only browser device APIs are faked.
function court(audioState = "running") {
  let now = 0;
  let handle = 0;
  const pending = new Map<number, FrameRequestCallback>();
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    pending.set(++handle, cb);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => pending.delete(id));
  const frames = (count: number) => act(() => {
    for (let n = 0; n < count; n++) {
      now += 25;
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach(cb => cb(now));
    }
  });

  const disconnect = vi.fn();
  let visibility: (visible: boolean) => void;
  let resize: () => void;
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { resize = callback; }
    observe() {}
    disconnect = disconnect;
  });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) {
      visibility = isIntersecting => callback([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    observe() {}
    disconnect = disconnect;
  });
  vi.stubGlobal("matchMedia", () => ({matches: true}));
  vi.stubGlobal("devicePixelRatio", 3);
  const fillText = vi.fn();
  const noop = () => {};
  const context = {
    fillText, createLinearGradient: () => ({addColorStop: noop}),
    beginPath: noop, arc: noop, clearRect: noop, closePath: noop, ellipse: noop,
    fill: noop, fillRect: noop, lineTo: noop, moveTo: noop, quadraticCurveTo: noop,
    restore: noop, rotate: noop, save: noop, setLineDash: noop, setTransform: noop,
    stroke: noop, strokeRect: noop, translate: noop,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);

  const close = vi.fn().mockResolvedValue(undefined);
  const resume = vi.fn().mockResolvedValue(undefined);
  const start = vi.fn();
  const param = () => ({ setValueAtTime: noop, exponentialRampToValueAtTime: noop });
  const node = () => ({
    connect: (next: unknown) => next, frequency: param(), gain: param(), Q: {},
    start, stop: noop,
  });
  vi.stubGlobal("AudioContext", class {
    state = audioState;
    sampleRate = 8000;
    currentTime = 0;
    resume = resume;
    close = close;
    createOscillator = node;
    createGain = node;
    createBufferSource = node;
    createBiquadFilter = node;
    createBuffer = (_channels: number, size: number) => ({getChannelData: () => new Float32Array(size)});
  });
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  const { unmount } = render(<VectorTennisLab />);
  const stage = screen.getByRole("application");
  const canvas = stage.querySelector("canvas")!;
  return {
    stage, canvas, frames, pending, disconnect, fillText, resume, start, close, unmount,
    playerX: () => fillText.mock.calls.filter(([label]) => label === "YOU").at(-1)![1] as number,
    setVisible: (value: boolean) => visibility(value), resize: () => resize(),
    status: document.getElementById("tennis-status")!,
  };
}

const button = (name: RegExp) => screen.getByRole("button", { name });

it("caps pixel density, resizes and suspends rendering outside the viewport", () => {
  const game = court();
  expect(game.canvas.width).toBe(640);
  vi.spyOn(game.canvas, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 700, 520));
  game.resize();
  expect([game.canvas.width, game.canvas.height]).toEqual([1400, 1040]);
  game.setVisible(false);
  game.frames(18);
  expect(game.fillText).not.toHaveBeenCalled();
  game.setVisible(true);
  game.frames(1);
  expect(game.fillText).toHaveBeenCalledWith("RALLY 00  //  ARCADE", 28, 56);
  game.unmount();
  expect(game.pending.size).toBe(0);
  expect(game.disconnect).toHaveBeenCalledTimes(2);
  expect(fireEvent.keyDown(game.stage, {key:"j"})).toBe(true);
  expect(game.resume).not.toHaveBeenCalled();
});

it("scopes shortcuts to the court and resets a live match", () => {
  const {stage, frames, resume, status} = court();
  expect(fireEvent.keyDown(stage, {key:"j", ctrlKey:true})).toBe(true);
  expect(fireEvent.keyDown(button(/Start rally/), {key:"j"})).toBe(true);
  expect(fireEvent.keyDown(stage, {key:" "})).toBe(false);
  fireEvent.keyDown(stage, {key:"j", repeat:true});
  expect(resume).not.toHaveBeenCalled();
  fireEvent.keyDown(stage, {key:"k"});
  frames(6);
  expect(button(/topspin/)).toHaveAttribute("aria-pressed", "true");
  expect(status).toHaveTextContent("Match live");
  fireEvent.keyDown(stage, {key:"r"});
  frames(6);
  expect(status).toHaveTextContent("New Racket Lab match");
  expect(button(/Start rally/)).toBeVisible();
});

it.each(["flat", "topspin", "slice"])("buffers %s through contact, scores, then offers another point", shot => {
  const game = court();
  fireEvent.click(button(new RegExp(shot === "flat" ? "fast cannon" : shot)));
  expect(game.stage).toHaveFocus();
  game.frames(40);
  expect(game.status).toHaveTextContent(shot.toUpperCase());
  expect(game.start).toHaveBeenCalled();
  game.frames(120);
  expect(game.status).toHaveTextContent(/POINT|Next point/);
  game.frames(80);
  expect(button(/Start rally/)).toBeVisible();
  fireEvent.click(button(/New match/));
  game.frames(6);
  expect(game.status).toHaveTextContent("New Racket Lab match");
  expect(screen.getByLabelText("Match score").querySelectorAll("strong")[0]).toHaveTextContent("0");
  expect(screen.getByLabelText("Match score").querySelectorAll("strong")[1]).toHaveTextContent("0");
});

it("honors speed, mute and vector display changes during play", () => {
  const game = court();
  fireEvent.click(button(/turbo/));
  fireEvent.click(button(/Sound on/));
  fireEvent.click(button(/Physics vision on/));
  fireEvent.click(button(/Start rally/));
  game.frames(40);
  expect(game.fillText.mock.calls.some(([text]) => text.includes("TURBO"))).toBe(true);
  expect(game.fillText.mock.calls.some(([text]) => text.includes("KM/H"))).toBe(false);
  expect(game.start).not.toHaveBeenCalled();
  fireEvent.click(button(/Physics vision off/));
  game.frames(1);
  expect(game.fillText.mock.calls.some(([text]) => text.includes("KM/H"))).toBe(true);
});

it("disables starting and announces the issue if no 2D context is available", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  render(<VectorTennisLab />);
  expect(screen.getByText(/needs a 2D drawing surface/i)).toBeVisible();
  expect(button(/Start rally/)).toBeDisabled();
});

it.each(["absent", "blocked", "rejected"])("keeps playing with %s audio", async mode => {
  const game = court("suspended");
  if (mode === "absent") vi.stubGlobal("AudioContext", undefined);
  if (mode === "blocked") vi.stubGlobal("AudioContext", class {
    constructor() { throw new DOMException("Audio unavailable"); }
  });
  if (mode === "rejected") game.resume.mockRejectedValue(new DOMException("Audio denied"));
  fireEvent.keyDown(game.stage, {key: "l"});
  game.frames(40);
  await act(async () => { await Promise.resolve(); });
  expect(button(/Sound off/)).toHaveAttribute("aria-pressed", "false");
  expect(game.status).toHaveTextContent("SLICE");
  game.unmount();
  expect(game.close).toHaveBeenCalledTimes(mode === "rejected" ? 1 : 0);
});

it("tracks directional input and releases held keys on blur", () => {
  const game = court();
  game.frames(1);
  const initial = game.playerX();
  fireEvent.keyDown(game.stage, {key: "ArrowLeft"});
  game.frames(6);
  expect(game.playerX()).toBeLessThan(initial);
  fireEvent.blur(window);
  game.frames(16);
  const resting = game.playerX();
  game.frames(10);
  expect(game.playerX()).toBeCloseTo(resting, 0);
  fireEvent.keyDown(game.stage, {key: "d"});
  game.frames(8);
  fireEvent.keyUp(game.stage, {key: "d"});
  expect(game.playerX()).toBeGreaterThan(resting);
});

it("moves via touch controls and honors pointer drag and release", () => {
  vi.stubGlobal("PointerEvent", class extends MouseEvent { pointerType = "mouse"; });
  vi.useFakeTimers({toFake:["setTimeout", "clearTimeout"]});
  const game = court();
  game.frames(1);
  const initial = game.playerX();
  fireEvent.click(button(/Move right/));
  expect(game.stage).toHaveFocus();
  game.frames(6);
  expect(game.playerX()).toBeGreaterThan(initial);
  act(() => { vi.advanceTimersByTime(160); });
  game.frames(16);
  const afterNudge = game.playerX();
  vi.spyOn(game.stage, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 320, 390));
  fireEvent.pointerDown(game.stage, {pointerType:"mouse", buttons:1});
  fireEvent.pointerMove(game.stage, {pointerType:"mouse", buttons:1, clientX:0, clientY:290});
  game.frames(8);
  expect(game.status).toHaveTextContent("Match live");
  expect(game.playerX()).toBeLessThan(afterNudge);
  fireEvent.pointerUp(game.stage);
  game.frames(16);
  const resting = game.playerX();
  game.frames(6);
  expect(game.playerX()).toBeCloseTo(resting, 0);
});
