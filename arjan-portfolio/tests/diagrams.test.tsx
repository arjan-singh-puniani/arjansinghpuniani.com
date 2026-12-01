import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ECGSignalOrigin } from "@/components/ECGSignalOrigin";
import { QaiFigureAtlas } from "@/components/QaiFigureAtlas";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([false, true])("plays and scrubs the same ECG timeline with reduced motion set to %s", reduced => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  render(<ECGSignalOrigin />);
  const timeline = screen.getByRole("slider", { name: "Cardiac cycle time" });
  fireEvent.click(screen.getByRole("button", { name: "Play cycle" }));
  act(() => vi.advanceTimersByTime(980));
  expect(Number((timeline as HTMLInputElement).value)).toBeGreaterThanOrEqual(370);
  if (reduced) expect(timeline).toHaveValue("370");
  fireEvent.click(screen.getByRole("button", { name: "P" }));
  act(() => vi.advanceTimersByTime(300));
  expect(timeline).toHaveValue("80");
  expect(screen.getByRole("button", { name: "Play cycle" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Play cycle" }));
  act(() => vi.advanceTimersByTime(3800));
  expect(timeline).toHaveValue("820");
  expect(screen.getByRole("button", { name: "Play cycle" })).toBeVisible();
});

it("opens policy paths with the keyboard and selects the matching endpoint", () => {
  render(<QaiFigureAtlas />);
  fireEvent.keyDown(screen.getByRole("tab", { name: /Levels of explanation/ }), { key: "ArrowRight" });
  expect(screen.getByRole("tab", { name: /Quantum policy space/ })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Policy 3" }));
  expect(screen.getByRole("button", { name: "Policy 3" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("img", { name: /Policy 3 is highlighted/ })).toBeVisible();
});
