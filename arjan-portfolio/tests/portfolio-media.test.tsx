import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ConceptFilm } from "@/components/ConceptFilm";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("keeps playback, download and captions available without observation", () => {
  const { container } = render(<ConceptFilm />);
  const film = container.querySelector("video")!;
  expect(film.controls).toBe(true);
  expect(film.preload).toBe("none");
  expect(film.poster).toMatch(/concept-film-poster.webp$/);
  expect(container.querySelector<HTMLAnchorElement>("video + a[download]")!.href).toEqual(film.querySelector("source")!.src);
  expect(film.querySelector("track[default][kind=captions][srclang=en]")!)
    .toHaveAttribute("src", "/video/seizefreeze-architecture.en.vtt");
});

it.each([[true, 0, true], [false, 0, false], [true, 1, false]] as const)(
  "loads the poster near the screen only for idle video (paused %s, ready state %i)",
  (paused, ready, expected) => {
    let intersect: (visible: boolean) => void;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      observe = observe;
      disconnect = disconnect;
      constructor(fn: (entries: {isIntersecting: boolean}[]) => void) {
        intersect = visible => fn([{isIntersecting: visible}]);
      }
    });
    const { container, unmount } = render(<ConceptFilm />);
    const film = container.querySelector("video")!;
    expect(observe).toHaveBeenCalledWith(film);
    vi.spyOn(film, "paused", "get").mockReturnValue(paused);
    vi.spyOn(film, "readyState", "get").mockReturnValue(ready);
    intersect!(false);
    expect(film).not.toHaveAttribute("poster");
    intersect!(true);
    expect(film.hasAttribute("poster")).toBe(expected);
    expect(disconnect).toHaveBeenCalledOnce();
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(2);
  }
);
