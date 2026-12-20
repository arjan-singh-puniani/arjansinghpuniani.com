import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EndlessRally } from "@/components/EndlessRally";
import { TennisAudio } from "@/lib/tennis/audio";
import { ENDLESS_RALLY_CONFIG } from "@/lib/tennis/config";
import { ENDLESS_RALLY_STORAGE_KEY, loadEndlessRallyStats } from "@/lib/tennis/persistence";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.removeItem(ENDLESS_RALLY_STORAGE_KEY);
  history.replaceState({}, "", "/");
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const space = (element: HTMLElement) => fireEvent.keyDown(element, { code: "Space" });

// Use real ball physics and fixed simulation steps with a manually driven browser clock.
function mount({ query = "?tennisTestSeed=42", canvas = true, observers = true } = {}) {
  history.replaceState({}, "", "/" + query);
  let now = 0;
  let frame: FrameRequestCallback;
  let id = 0;
  const cancel = vi.fn();
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frame = callback;
    return ++id;
  });
  vi.stubGlobal("cancelAnimationFrame", cancel);
  const advance = (ms: number) => act(() => {
    for (let elapsed = 0; elapsed < ms; elapsed += 20) {
      now += Math.min(20, ms - elapsed);
      frame(now);
    }
  });
  const disconnect = vi.fn();
  let visibility: (visible: boolean) => void;
  vi.stubGlobal("ResizeObserver", observers ? class {
    observe() {}
    disconnect = disconnect;
  } : undefined);
  vi.stubGlobal("IntersectionObserver", observers ? class {
    constructor(fn: (entries: { isIntersecting: boolean }[]) => void) {
      visibility = visible => fn([{ isIntersecting: visible }]);
    }
    observe() {}
    disconnect = disconnect;
  } : undefined);
  const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal("matchMedia", () => media);
  const draw = vi.fn();
  const noop = () => undefined;
  const context = {
    arc: noop, beginPath: noop, clearRect: draw, closePath: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    ellipse: noop, fill: noop, fillRect: noop, fillText: noop,
    lineTo: noop, moveTo: noop, quadraticCurveTo: noop, restore: noop,
    rotate: noop, save: noop, setLineDash: noop, setTransform: noop,
    stroke: noop, translate: noop,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    canvas ? context as unknown as CanvasRenderingContext2D : null,
  );
  const openLab = vi.fn();
  const { unmount } = render(<EndlessRally onOpenRacketLab={openLab} />);
  return {
    advance, cancel, disconnect, draw, media, openLab, unmount,
    stage: () => screen.getByRole("application"),
    visible: (value: boolean) => visibility(value),
    frameId: () => id,
  };
}

it("preserves native Space activation on child controls and ignores key repeats", () => {
  const game = mount();
  const lab = button("Racket Lab");
  expect(space(lab)).toBe(true);
  fireEvent.pointerDown(lab);
  fireEvent.click(lab);
  expect(game.openLab).toHaveBeenCalledOnce();
  fireEvent.keyDown(game.stage(), { code: "Space", repeat: true });
  expect(button("Pause")).toBeDisabled();
  expect(space(game.stage())).toBe(false);
  expect(button("Pause")).toBeEnabled();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Endless Rally");
});

it("holds the run on pause, window blur and document hiding until explicit resume", () => {
  const game = mount();
  fireEvent.click(button(/Play/));
  expect(game.stage()).toHaveFocus();
  game.advance(200);
  fireEvent.click(button("Pause"));
  game.advance(5000);
  expect(screen.getByText("Rally paused.")).toBeInTheDocument();
  fireEvent.click(button("Resume"));
  expect(button("Pause")).toBeEnabled();
  fireEvent(window, new Event("blur"));
  game.advance(200);
  space(game.stage());
  expect(button("Pause")).toBeEnabled();
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(button("Resume")).toBeVisible();
});

it("stops simulation offscreen and releases animation, observers, audio and motion listeners", () => {
  const dispose = vi.spyOn(TennisAudio.prototype, "dispose");
  const game = mount();
  fireEvent.pointerDown(game.stage());
  game.visible(false);
  game.advance(8000);
  expect(game.draw).not.toHaveBeenCalled();
  game.visible(true);
  game.advance(40);
  expect(game.draw).toHaveBeenCalledTimes(2);
  expect(button("Pause")).toBeEnabled();
  game.unmount();
  expect(game.disconnect).toHaveBeenCalledTimes(2);
  expect(game.cancel).toHaveBeenCalledWith(game.frameId());
  expect(dispose).toHaveBeenCalledOnce();
  expect(game.media.removeEventListener).toHaveBeenCalledWith("change", game.media.addEventListener.mock.calls[0][1]);
});

it("records daily results, copies the score and restarts without reloading", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const game = mount();
  fireEvent.click(button("Daily Rally"));
  expect(button("Daily Rally")).toHaveAttribute("aria-pressed", "true");
  space(game.stage());
  game.advance(6000);
  expect(screen.getByRole("dialog")).toHaveAccessibleName("Rally 0");
  const saved = loadEndlessRallyStats(localStorage);
  expect(Object.keys(saved.daily)).toHaveLength(1);
  const copy = button("Copy Daily Rally result");
  expect(space(copy)).toBe(true);
  fireEvent.pointerDown(copy);
  await act(async () => { fireEvent.click(copy); });
  expect(screen.getByRole("status")).toHaveTextContent("Daily result copied.");
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining(Object.keys(saved.daily)[0]));
  fireEvent.click(button(/Play again/));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button("Pause")).toBeEnabled();
});

it("accepts a timed swing once, returns the ball and saves a new personal best", () => {
  const cue = vi.spyOn(TennisAudio.prototype, "cuePulse");
  const impact = vi.spyOn(TennisAudio.prototype, "impact");
  const game = mount();
  space(game.stage());
  for (let n = 0; n < 150 && !cue.mock.calls.length; n++) game.advance(20);
  expect(cue).toHaveBeenCalledOnce();
  game.advance(ENDLESS_RALLY_CONFIG.cue.preparatoryPulseLeadMs);
  fireEvent.pointerDown(game.stage());
  space(game.stage());
  game.advance(400);
  expect(impact).toHaveBeenCalledOnce();
  expect(screen.getByText("RALLY 1")).toBeInTheDocument();
  game.advance(7000);
  expect(screen.getByText("New personal best")).toBeInTheDocument();
  expect(loadEndlessRallyStats(localStorage).allTimeBestRally).toBe(1);
});

it("reports late contact telemetry on a longer run without persisting controlled scores", () => {
  const game = mount({ query: "?tennisTestSeed=42&tennisTestRally=12" });
  space(game.stage());
  game.advance(5000);
  expect(screen.getByRole("dialog")).toHaveAccessibleName("Rally 12");
  const inspect = screen.getByText("Inspect contact");
  fireEvent.pointerDown(inspect);
  fireEvent.click(inspect);
  expect(inspect.closest("details")).toHaveAttribute("open");
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(screen.getByText("Incoming pace")).toBeInTheDocument();
  expect(loadEndlessRallyStats(localStorage).allTimeBestRally).toBe(0);
});

it("preserves sound preference across mounts", () => {
  const game = mount();
  fireEvent.click(button("Sound on"));
  expect(loadEndlessRallyStats(localStorage).muted).toBe(true);
  game.unmount();
  mount();
  expect(button("Sound off")).toHaveAttribute("aria-pressed", "true");
});

it("runs without storage or observers and responds to viewport changes", () => {
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => { throw new DOMException("Blocked"); });
  const game = mount({ observers: false });
  fireEvent.click(button("Sound on"));
  vi.stubGlobal("devicePixelRatio", 3);
  fireEvent(window, new Event("resize"));
  expect(game.stage().querySelector("canvas")?.width).toBe(600);
  space(game.stage());
  game.advance(5000);
  expect(screen.getByRole("dialog")).toBeVisible();
});

it("explains missing canvas support without offering unusable controls", () => {
  const game = mount({ canvas: false });
  expect(screen.getByRole("status")).toHaveTextContent("2D canvas support");
  expect(screen.queryByRole("application")).toBeNull();
  expect(game.frameId()).toBe(0);
});

it("supports sustained returns under reduced motion without crediting a seeded run", () => {
  const game = mount({ query: "?tennisTestSeed=42&tennisTestInputMs=0&tennisTestRally=5" });
  game.media.matches = true;
  game.media.addEventListener.mock.calls[0][1]();
  const impact = vi.spyOn(TennisAudio.prototype, "impact");
  const play = button(/Play/);
  fireEvent.pointerDown(play);
  expect(button("Pause")).toBeDisabled();
  fireEvent.click(play);
  game.advance(14000);
  expect(impact.mock.calls.length).toBeGreaterThan(1);
  expect(loadEndlessRallyStats(localStorage).allTimeBestRally).toBe(0);
});

it("keeps a daily result available when clipboard access fails", async () => {
  const writeText = vi.fn().mockRejectedValue(new DOMException("Denied"));
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const game = mount();
  fireEvent.click(button("Daily Rally"));
  space(game.stage());
  game.advance(5000);
  await act(async () => { fireEvent.click(button("Copy Daily Rally result")); });
  expect(writeText).toHaveBeenCalledOnce();
  expect(screen.getByRole("status")).toHaveTextContent(/Copy manually: VECTOR TENNIS/);
  expect(screen.getByRole("dialog")).toBeVisible();
  fireEvent.pointerDown(screen.getByRole("status"));
  expect(screen.getByRole("dialog")).toBeVisible();
  const retry = button(/Play again/);
  fireEvent.pointerDown(retry);
  expect(screen.getByRole("dialog")).toBeVisible();
  fireEvent.click(retry);
  expect(button("Pause")).toBeEnabled();
});
