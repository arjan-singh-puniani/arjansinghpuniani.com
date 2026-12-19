import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it } from "vitest";
import Research from "@/app/research/page";
import sitemap from "@/app/sitemap";
import { CuratedProjectFilter } from "@/components/CuratedProjectFilter";
import { projects } from "@/content/projects";

it("separates working manuscripts from published articles", () => {
  const { container } = render(<Research />);
  const list = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(list.itemListElement).toHaveLength(2);
  expect(JSON.stringify(list)).not.toContain("psychophysical calibration");
  expect(screen.getByText(/Working manuscript · 2024/)).toBeInTheDocument();
});

it("keeps every project reachable after a filter reset", () => {
  render(<CuratedProjectFilter />);
  const count = screen.getByRole("status");
  fireEvent.click(screen.getByRole("button", { name: "Neurotechnology" }));
  expect(screen.getByRole("link", { name: "Gamified BCI calibration" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  expect(count).toHaveTextContent(`${projects.length} projects`);
  expect(screen.getAllByRole("link", { name: /Read case study for/ })).toHaveLength(projects.length);
});

it("lists each ECG tool once", () => {
  const urls = sitemap().map(({ url }) => url);
  expect(new Set(urls).size).toBe(urls.length);
  for (const path of ["demo", "signal", "workspace"]) {
    expect(urls).toContain(`https://arjansinghpuniani.com/work/vector-ekg-reasonos/${path}`);
  }
});
