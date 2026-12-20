import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ViewportBackgroundVideo from "@/components/ViewportBackgroundVideo";
import { ECGSignalOrigin } from "@/components/ECGSignalOrigin";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("retains the static poster if viewport observation is unavailable", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  const { container } = render(<ViewportBackgroundVideo />);
  expect(container.querySelector("video")).toHaveAttribute("poster");
  expect(container.querySelector("source")).toBeNull();
});

it("reacts to live motion preference changes and releases observation on unmount", () => {
  let visible: (active: boolean) => void;
  const disconnect = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(fn: (entries: { isIntersecting: boolean }[]) => void) {
      visible = active => fn([{ isIntersecting: active }]);
    }
    observe() {}
    disconnect = disconnect;
  });
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => media);
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("autoplay denied"));
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const { unmount } = render(<ViewportBackgroundVideo />);
  act(() => visible(true));
  expect(play).toHaveBeenCalledOnce();
  media.matches = true;
  media.dispatchEvent(new Event("change"));
  expect(pause).toHaveBeenCalledOnce();
  act(() => visible(false));
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  expect(play).toHaveBeenCalledOnce();
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
  const count = pause.mock.calls.length;
  media.dispatchEvent(new Event("change"));
  expect(pause).toHaveBeenCalledTimes(count);
});

it.each([true, false])("supports ECG playback, manual controls and reversal with reduced motion %s", reduced => {
  vi.stubGlobal("ResizeObserver", undefined);
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  let next: FrameRequestCallback;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { next = callback; return 1; });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  render(<ECGSignalOrigin standalone />);
  const time = screen.getByLabelText<HTMLInputElement>("Cardiac cycle time");
  fireEvent.change(time, { target: { value: 100 } });
  fireEvent.change(screen.getByLabelText("Explanation lead"), { target: { value: "III" } });
  fireEvent.click(screen.getByText("Reverse recorder inputs"));
  expect(screen.getByLabelText("Current calculated lead voltage")).toHaveTextContent("Reversed III");
  fireEvent.click(screen.getByText("Play cycle"));
  act(() => next(performance.now() + 900));
  expect(time.valueAsNumber).toBeGreaterThan(100);
  act(() => next(performance.now() + 10000));
  expect(screen.getByText("Play cycle")).toBeEnabled();
  fireEvent.click(screen.getByText("Play cycle"));
  fireEvent.click(screen.getByText("Between beats"));
  expect(screen.getByText("Play cycle")).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Repolarization" }));
  fireEvent.click(screen.getByText(/Away from \+ input/));
  fireEvent.click(screen.getByRole("button", { name: "Depolarization" }));
  fireEvent.click(screen.getByText(/Toward \+ input/));
});
