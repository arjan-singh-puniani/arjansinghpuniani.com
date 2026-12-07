import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RallyHouseFeature } from "@/components/RallyHouseFeature";

let coarse = false;
let reduced = false;
let narrow = false;
let intersections: IntersectionObserverCallback[];

beforeEach(() => {
  coarse = false;
  reduced = false;
  narrow = false;
  intersections = [];
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({ matches: query.includes("coarse") ? coarse || (query.includes("max-width") && narrow) : reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { intersections.push(callback); }
    observe() {}
    disconnect() {}
  });
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function visibility(visible: boolean) {
  intersections.at(-1)!([{ isIntersecting: visible } as IntersectionObserverEntry], {} as IntersectionObserver);
}

describe("Rally House centerpiece", () => {
  it("loads the live game only on desktop play intent and restores keyboard focus on return", () => {
    const { container } = render(<RallyHouseFeature />);
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("video")).toHaveAttribute("preload", "none");
    const play = screen.getByRole("link", { name: "Play Rally House" });
    fireEvent.click(play);
    const frame = screen.getByTitle("Play Rally House");
    expect(frame).toHaveAttribute("src", "/rally-house/index.html");
    expect(frame).toHaveAttribute("aria-describedby", "rally-house-inputs");
    expect(screen.getByRole("status")).toHaveTextContent("Opening your club");
    fireEvent.load(frame);
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to the film" }));
    expect(container.querySelector("iframe")).toBeNull();
    expect(play).toHaveFocus();
  });

  it.each(["touch", "modified", "compact screen"])("preserves native full-page play for %s navigation", mode => {
    coarse = mode === "touch";
    narrow = mode === "compact screen";
    const { container } = render(<RallyHouseFeature />);
    const link = screen.getByRole("link", { name: "Play Rally House" });
    let intercepted = true;
    document.addEventListener("click", event => { intercepted = event.defaultPrevented; event.preventDefault(); }, { once: true });
    fireEvent.click(link, { ctrlKey: mode === "modified" });
    expect(intercepted).toBe(false);
    expect(container.querySelector("iframe")).toBeNull();
    expect(link).toHaveAttribute("href", "/rally-house/index.html");
  });

  it("pauses an offscreen film and respects reduced motion until explicit play", () => {
    reduced = true;
    render(<RallyHouseFeature />);
    visibility(true);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Play gameplay film" }));
    visibility(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
    vi.mocked(HTMLMediaElement.prototype.pause).mockClear();
    visibility(false);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledOnce();
  });

  it("retains a playable destination when the film fails", () => {
    const { container } = render(<RallyHouseFeature />);
    fireEvent.error(container.querySelector("video")!);
    expect(screen.getByRole("status")).toHaveTextContent("You can still enter the club");
    expect(screen.getByRole("button", { name: "Play gameplay film" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Play Rally House" })).toHaveAttribute("href", "/rally-house/index.html");
  });
});
