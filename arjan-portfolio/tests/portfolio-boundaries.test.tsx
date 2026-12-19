import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { CuratedProjectFilter } from "@/components/CuratedProjectFilter";
import { ThermalComparison } from "@/components/ThermalComparison";
import { BciCalibrationCaseStudy } from "@/components/BciCalibrationCaseStudy";
import { projects } from "@/content/projects";
import { currentSection } from "@/content/navigation";
import runs from "@/content/thermal.json";

it("passes only public card fields to the interactive filter", () => {
  const props = CuratedProjectFilter().props;
  expect(props.projects).toHaveLength(projects.length);
  for (const card of props.projects) {
    expect(Object.keys(card).sort()).toEqual(["category", "output", "role", "shortDescription", "slug", "status", "title"]);
    expect(card.output).toBe(projects.find(p => p.slug === card.slug)?.results[0]);
  }
});

it("compares matched events across four thermal resistances", () => {
  render(<ThermalComparison />);
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(4);
  runs.forEach((run, index) => {
    expect(run.resistance).toBe(8 * 2 ** index);
    expect(run.limit).toBe(0.32);
    expect(run.trace).toHaveLength(121);
    expect(run.trace[0]).toBe(37);
    expect(Math.max(...run.trace)).toBeCloseTo(run.peak, 2);
    expect(rows[index]).toHaveTextContent(run.peak.toFixed(2));
    expect(rows[index]).toHaveTextContent(run.minimum.toFixed(2));
  });
  expect(screen.getByText(/raised the hot-side peak by 0.38/)).toBeVisible();
  expect(runs[0].refined.minimum).toBeCloseTo(34.68, 2);
  expect(runs[3].refined.peak - runs[0].refined.peak).toBeCloseTo(0.39, 2);
  expect(runs[0].minimum - runs[0].refined.minimum).toBeGreaterThan(runs[3].minimum - runs[0].minimum);
});

it("shows the trial design, author credit and limits of inference", () => {
  const {container} = render(<BciCalibrationCaseStudy />);
  expect(screen.getByRole("img", { name: /Example trial/ })).toBeInTheDocument();
  expect(screen.getByText(/entire confidence interval/)).toBeVisible();
  expect(screen.getByText(/2024 · Working manuscript · First author/)).toBeInTheDocument();
  expect([...container.querySelectorAll("img")].every(img => img.src.includes("task-timing"))).toBe(true);
});

it("distinguishes current pages, nested routes and unrelated prefixes", () => {
  expect(currentSection("/work", "/work")).toBe("page");
  expect(currentSection("/work/seizefreeze", "/work")).toBe("location");
  expect(currentSection("/workshop", "/work")).toBeUndefined();
  expect(currentSection(null, "/work")).toBeUndefined();
});
