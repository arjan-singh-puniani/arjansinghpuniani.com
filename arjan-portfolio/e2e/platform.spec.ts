import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const path of ["/", "/work", "/contact", "/research", "/work/seizefreeze", "/work/belmont-motorsport-systems", "/work/vector-ekg-reasonos", "/playground/rally-house", "/playground/vector-tennis"]) {
  test(`accessibility and horizontal layout on ${path}`, async ({page}) => {
    await page.goto(path, {waitUntil:"domcontentloaded"});
    await expect(page.locator("h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const report = await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]).analyze();
    expect(report.violations.map(({id,nodes}) => [id, nodes.map(n => n.target)])).toEqual([]);
  });
}

test("narrow screens keep research downloads and simulation controls in view", async ({page}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  for (const path of ["/research", "/playground/vector-tennis", "/playground/hemodynamic-observatory"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test("case studies reflow at 320px with doubled root text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of ["/work/seizefreeze", "/work/hospitalsim", "/modern-preventive-medicine", "/work/quantum-active-inference"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});
