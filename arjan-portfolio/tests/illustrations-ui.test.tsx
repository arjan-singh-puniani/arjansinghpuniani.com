import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { impactDirections } from "@/content/neurotrauma";
import { MotorcycleStudy } from "@/app/work/motorsport-neurotrauma-toolkit/MotorcycleStudy";
import { IncidentCar } from "@/app/work/motorsport-neurotrauma-toolkit/IncidentCar";
import { BrainPlate, CockpitPlate } from "@/app/work/motorsport-neurotrauma-toolkit/IllustrationPlates";
import InteractiveLattice from "@/components/qai/lattice-controls";

const button = (name: string) => screen.getByRole("button", { name });
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("loads the external viewer only on request, recovers after timeout and honors reduced motion", () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const viewer = { start: vi.fn(), stop: vi.fn(), setCameraLookAt: vi.fn(), setBackground: vi.fn(),
    addEventListener: vi.fn((_event: string, ready: () => void) => ready()) };
  const embed = (index: number) => <IncidentCar direction={impactDirections[index]} interactive />;
  const { container, rerender } = render(embed(0));
  expect(container.querySelector("iframe")).toBeNull();
  fireEvent.click(button("Explore in 3D"));
  expect(document.querySelector('script[src*="sketchfab"]')).not.toBeNull();
  act(() => vi.advanceTimersByTime(45001));
  expect(screen.getByRole("status")).toHaveTextContent("unavailable");
  vi.stubGlobal("Sketchfab", class {
    init(_id: string, config: { dnt: number; success: (api: typeof viewer) => void }) {
      expect(config.dnt).toBe(1);
      config.success(viewer);
    }
  });
  fireEvent.click(button("Retry 3D view"));
  expect(viewer.start).toHaveBeenCalledOnce();
  expect(document.querySelector('script[src*="sketchfab"]')).toBeNull();
  rerender(embed(1));
  const next = impactDirections[1];
  expect(viewer.setCameraLookAt).toHaveBeenLastCalledWith(next.camera, next.cameraTarget, 0);
  for (const name of ["Top view", "Cockpit view", "Reset view"]) fireEvent.click(button(name));
  expect(viewer.setCameraLookAt).toHaveBeenCalledTimes(5);
  fireEvent.click(button("Close 3D"));
  expect(viewer.stop).toHaveBeenCalledOnce();
  expect(container.querySelector("iframe")).toBeNull();
});

it("accepts only the attached study frame and marks transferred observations stale on changes", () => {
  const { container } = render(<MotorcycleStudy />);
  const frame = container.querySelector("iframe")!;
  const review = document.getElementById("medical-evidence")!;
  review.scrollIntoView = vi.fn();
  const send = (data: object, origin = location.origin, source = frame.contentWindow) =>
    act(() => { window.dispatchEvent(new MessageEvent("message", { origin, source, data })); });
  const receipt = { type: "motorcycle-medical-review", capturedAt: "2026-01-01T00:00:00.000Z", observations: ["Virtual fork moved."] };
  send(receipt, "https://example.org");
  send(receipt, location.origin, null);
  send({ ...receipt, observations: [] });
  expect(screen.queryByText("Virtual fork moved.")).toBeNull();
  send({ type: "motorcycle-height", height: 7000 });
  expect(frame.style.height).toBe("5000px");
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  send({ type: "motorcycle-scroll", top: -5 });
  expect(scroll).not.toHaveBeenCalled();
  send({ type: "motorcycle-scroll", top: 110 });
  expect(scroll).toHaveBeenCalledWith({ top: 22, behavior: "instant" });
  send(receipt);
  expect(review).toHaveFocus();
  expect(screen.getByText("Virtual fork moved.")).toBeVisible();
  send({ type: "motorcycle-medical-review-stale" });
  expect(screen.getByText(/viewer changed after/)).toBeVisible();
  fireEvent.click(button("Clear model receipt"));
  expect(screen.queryByText("Virtual fork moved.")).toBeNull();
});

it("keeps cockpit and anatomy annotations independent", () => {
  render(<><BrainPlate /><CockpitPlate /></>);
  fireEvent.click(button("Cerebellum"));
  fireEvent.click(button("Helmet tether"));
  expect(button("Cerebellum")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/Posterior folia/)).toBeVisible();
  expect(screen.getByText(/Connection between helmet/)).toBeVisible();
});

it("changes scale and restores the lattice orientation and zoom", () => {
  render(<InteractiveLattice />);
  const scales = within(screen.getByRole("group", { name: "Scale of observation" }));
  for (const control of screen.getAllByRole("slider")) fireEvent.change(control, { target: { value: 2 } });
  for (const scale of scales.getAllByRole("button")) {
    fireEvent.click(scale);
    expect(scale).toHaveAttribute("aria-pressed", "true");
    if (scale.textContent !== "Microtubule") {
      expect(screen.getByRole("img")).toHaveAccessibleName(scale.textContent + " schematic");
      expect(screen.queryByRole("slider")).toBeNull();
    }
  }
  fireEvent.click(button("Reset view"));
  expect(screen.getAllByRole("slider").map(node => (node as HTMLInputElement).value)).toEqual(["0","24","1"]);
});
