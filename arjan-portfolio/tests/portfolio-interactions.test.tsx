import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import HospitalPlayer from "@/app/playground/hospitalsim/HospitalPlayer";
import ReplisomePlayer from "@/app/playground/replisome/ReplisomePlayer";
import { ContactForm } from "@/components/ContactForm";
import { SeizeFreezeLabEmbed } from "@/components/SeizeFreezeLabEmbed";
import { SiteAnalytics } from "@/components/SiteAnalytics";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  [HospitalPlayer, "Play hospitalSIM", "/hospitalsim/index.html"],
  [ReplisomePlayer, "Enter experience", "/replisome/index.html"],
] as const)("opens and closes %s with a keyboard and recovers from unavailable fullscreen", async (Player, title, path) => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("ResizeObserver", undefined);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => setTimeout(() => callback(0), 1));
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  try {
    vi.useFakeTimers();
    const { container } = render(<Player />);
    const launch = () => screen.getByRole("button", { name: title });
    fireEvent.click(launch());
    const frame = container.querySelector("iframe")!;
    expect(frame).toHaveAttribute("src", path);
    act(() => vi.advanceTimersByTime(15001));
    expect(screen.getByRole("status")).toHaveTextContent("Taking longer");
    fireEvent.load(frame);
    expect(screen.queryByRole("status")).toBeNull();
    expect(frame).toHaveFocus();
    fireEvent.click(screen.getByText(/Enter fullscreen/));
    expect(screen.getByRole("status")).toHaveTextContent("unavailable");
    expect(screen.getByText(/Open in a new tab ↗/)).toHaveAttribute("href", path);
    fireEvent.click(screen.getByText("Close experience"));
    act(() => vi.advanceTimersByTime(20));
    expect(launch()).toHaveFocus();
    expect(container.querySelector("iframe")).toBeNull();
  } finally {
    HTMLElement.prototype.scrollIntoView = original;
  }
});

it("only accepts bounded height updates from the active same-origin lab", async () => {
  const { container } = render(<SeizeFreezeLabEmbed />);
  const summary = container.querySelector("summary")!;
  fireEvent.click(summary);
  const frame = await screen.findByTitle<HTMLIFrameElement>(/Explore the proposed/);
  const resize = (height: unknown, origin = location.origin, source = frame.contentWindow) =>
    window.dispatchEvent(new MessageEvent("message", { source, origin, data: { seizeFreezeHeight: height } }));
  resize(501.3);
  expect(frame.style.height).toBe("502px");
  resize(700, "https://example.org");
  resize(701, location.origin, null);
  for (const height of [299, 30001, NaN, Infinity, "500"]) resize(height);
  expect(frame.style.height).toBe("502px");
  fireEvent.click(summary);
  await waitFor(() => expect(frame).not.toBeInTheDocument());
});

it("keeps a draft through network and API errors until delivery is confirmed", async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(Response.json({ message: "Try again" }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ message: "Sent" }));
  vi.stubGlobal("fetch", send);
  const { container } = render(<ContactForm />);
  const field = screen.getByLabelText("Message");
  const draft = "Can we discuss the research project?";
  fireEvent.change(field, { target: { value: draft } });
  for (const message of ["could not be confirmed", "Try again", "Sent"]) {
    fireEvent.submit(container.querySelector("form")!);
    expect(screen.getByRole("button")).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(message));
    expect(field).toHaveValue(message === "Sent" ? "" : draft);
  }
  expect(send).toHaveBeenCalledTimes(3);
});

it("reports only labelled actions when enabled and detaches when disabled", () => {
  const report = vi.fn();
  vi.stubGlobal("va", report);
  const view = (enabled: boolean) => <><SiteAnalytics enabled={enabled} />
    <button data-analytics-event="launch"><span>Run lab</span></button></>;
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByText("Run lab"));
  rerender(view(true));
  fireEvent.click(document);
  fireEvent.click(document.body);
  fireEvent.click(screen.getByText("Run lab"));
  rerender(view(false));
  fireEvent.click(screen.getByText("Run lab"));
  expect(report).toHaveBeenCalledOnce();
  expect(report).toHaveBeenCalledWith("event", { name: "launch", data: { path: location.pathname, label: "Run lab" } });
});
