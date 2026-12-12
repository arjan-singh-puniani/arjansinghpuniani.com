import assert from "node:assert/strict";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const [output, mode = "after"] = process.argv.slice(2);
if (!output) throw new Error("Pass an output directory, and optionally 'before' for baseline capture.");
const origin = "https://portfolio.test";
const routePath = "/work/quantum-active-inference";
const directory = resolve(output);
const root = resolve(".");
await mkdir(directory, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.QAI_CHROMIUM,
  args: process.env.QAI_SINGLE_PROCESS ? ["--single-process", "--disable-gpu"] : [],
});
const context = await browser.newContext({ reducedMotion: "reduce" });
const page = await context.newPage();
const errors = [];
const missingAssets = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (response) => {
  if (response.status() >= 400 && response.url().includes("/_next/static/")) missingAssets.push(response.url());
});
await page.route("**/*", async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  const pathname = decodeURIComponent(url.pathname);
  const path = pathname === routePath
    ? resolve(root, ".next/server/app/work/quantum-active-inference.html")
    : pathname.startsWith("/_next/static/")
      ? resolve(root, ".next", pathname.slice("/_next/".length))
      : resolve(root, "public", pathname.slice(1));
  if (!path.startsWith(root + "/") || !(await stat(path).catch(() => null))?.isFile()) {
    return route.fulfill({ status: 404, body: "" });
  }
  return route.fulfill({ path });
});

await page.addInitScript(() => {
  const metrics = { lcpMs: 0, cls: 0 };
  globalThis.qaiMetrics = metrics;
  new PerformanceObserver((list) => {
    metrics.lcpMs = list.getEntries().at(-1)?.startTime ?? 0;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  let start = 0;
  let last = 0;
  let windowTotal = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      if (!start || entry.startTime - last > 1000 || entry.startTime - start > 5000) {
        start = entry.startTime;
        windowTotal = 0;
      }
      last = entry.startTime;
      windowTotal += entry.value;
      metrics.cls = Math.max(metrics.cls, windowTotal);
    }
  }).observe({ type: "layout-shift", buffered: true });
});

try {
  const metrics = [];
  for (const width of [390, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    const response = await page.goto(origin + routePath, { waitUntil: "load" });
    assert.equal(response.status(), 200);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(500);
    const result = await page.evaluate(() => ({
      ...globalThis.qaiMetrics,
      overflowPx: document.documentElement.scrollWidth - innerWidth,
      scripts: performance.getEntriesByType("resource").filter((entry) => /\/_next\/static\/.*\.js/.test(entry.name)).length,
    }));
    metrics.push({ width, ...result });
    await page.screenshot({ path: resolve(directory, width + ".png"), fullPage: true, animations: "disabled" });
    if (mode === "after") assert.equal(result.overflowPx, 0, "Page overflow at " + width);
  }

  const differences = await new AxeBuilder({ page }).include(mode === "after" ? "#qai-exhibition" : ".qai-case").analyze();
  const accessibility = differences.violations.map(({ id, impact, nodes }) => ({
    id, impact, elements: nodes.map(({ target }) => target.join(" ")),
  }));
  let darkAccessibility = [];
  if (mode === "after") {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + routePath);
    await page.getByRole("heading", { name: "Conscious active inference", exact: true }).waitFor();
    await page.getByRole("button", { name: "Advance the loop" }).click();
    await expect(page.locator("#qai-loop-status")).toContainText("Sensory observation");
    const cue = page.locator("#qai-evidence-to-belief");
    assert.match(await cue.locator("output").innerText(), /44\.23/);
    await cue.getByRole("slider", { name: "Cue A estimate" }).press("End");
    assert.match(await cue.locator("output").innerText(), /82\.31/);
    await cue.getByRole("button", { name: "Reset cues" }).click();
    assert.match(await cue.locator("output").innerText(), /44\.23/);
    const policies = page.locator("#qai-counterfactual");
    await policies.getByRole("slider", { name: "Actions per step" }).press("End");
    await policies.getByRole("slider", { name: "Planning horizon" }).press("End");
    assert.match(await policies.locator("output").innerText(), /95,367,431,640,625/);
    const variational = page.locator("#qai-free-energy");
    await variational.getByRole("button", { name: "Fit the target" }).click();
    assert.match(await variational.locator("output").innerText(), /0\.000/);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await variational.getByRole("slider", { name: "Approximate mean" }).press("Home");
    await variational.getByRole("button", { name: "Fit the target" }).click();
    await expect(variational.locator("output")).toContainText("0.000");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const quantum = page.locator("#qai-interference");
    await quantum.getByRole("slider", { name: "Visibility" }).press("Home");
    await expect(quantum.locator("output")).toHaveText(/50\.0%[\s\S]*50\.0%/);
    const paths = page.locator("#qai-paths");
    await paths.getByRole("slider", { name: "Phase increment" }).press("Home");
    assert.match(await paths.locator("output").innerText(), /100\.0%/);
    const dynamics = page.locator("#qai-dynamics");
    await dynamics.getByRole("slider", { name: "Relative dephasing" }).press("Home");
    assert.match(await dynamics.locator("output").innerText(), /∞/);
    const lattice = page.locator("#qai-lattice");
    await lattice.getByRole("button", { name: "Explore lattice" }).press("Enter");
    await expect(lattice.getByRole("button", { name: "Close lattice controls" })).toBeFocused();
    const orbit = lattice.getByRole("slider", { name: "Azimuth" });
    const previous = await lattice.locator("svg").first().innerHTML();
    await orbit.press("End");
    assert.notEqual(await lattice.locator("svg").first().innerHTML(), previous);
    await lattice.getByRole("slider", { name: "Tilt" }).press("End");
    await page.setViewportSize({ width: 390, height: 1180 });
    await lattice.evaluate((element) => element.scrollIntoView({ block: "start" }));
    await lattice.screenshot({ path: resolve(directory, "lattice-mobile-detail.png"), animations: "disabled" });
    await page.setViewportSize({ width: 390, height: 844 });
    await lattice.getByRole("button", { name: "Cortical population" }).click();
    assert.match(await lattice.locator("figcaption").innerText(), /Population activity/);
    await lattice.getByRole("button", { name: "Reset view" }).click();
    assert.equal(await orbit.inputValue(), "0");
    const collapse = page.locator("#qai-reduction");
    await collapse.getByRole("slider", { name: "Hypothesized interval" }).press("Home");
    assert.match(await collapse.locator("output").innerText(), /200\.0 Hz/);
    await collapse.getByRole("slider", { name: "Hypothesized interval" }).press("End");
    assert.match(await collapse.locator("output").innerText(), /2\.0 Hz/);
    assert.equal(await page.locator("math").count() >= 14, true);
    await page.getByText("Why precisions add", { exact: true }).click();
    await expect(page.locator("math[aria-label^='Posterior precision']")).toBeVisible();
    await page.getByText("Gravitational self-energy convention", { exact: true }).click();
    await expect(page.locator("math[aria-label^='E G equals']")).toBeVisible();
    await page.getByText("Conceptual figure appendix", { exact: true }).filter({ visible: true }).first().click();
    await page.getByRole("tab", { name: /Levels of explanation/ }).press("ArrowRight");
    await expect(page.getByRole("tab", { name: /Quantum policy space/ })).toHaveAttribute("aria-selected", "true");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.equal(await page.evaluate(() => document.querySelectorAll('svg [d*="NaN"], svg [d*="Infinity"]').length), 0);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(origin + routePath);
    darkAccessibility = (await new AxeBuilder({ page }).include("#qai-exhibition").analyze()).violations.map(({ id }) => id);
    await page.screenshot({ path: resolve(directory, "dark-1440-hero.png"), animations: "disabled" });
    assert.deepEqual(errors, []);
    assert.deepEqual(missingAssets, []);
  }
  const report = { mode, browser: browser.version(), metrics, accessibility, darkAccessibility, errors, missingAssets };
  await writeFile(resolve(directory, "measurements.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
  if (mode === "after") {
    assert.deepEqual(accessibility, []);
    assert.deepEqual(darkAccessibility, []);
  }
} finally {
  await browser.close();
}
