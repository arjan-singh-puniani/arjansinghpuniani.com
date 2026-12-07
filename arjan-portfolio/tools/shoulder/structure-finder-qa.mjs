import { chromium, devices, expect, webkit } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.PORTFOLIO_URL || "http://127.0.0.1:4190";
const output = process.env.QA_OUT || "/tmp/holo-structure-finder";
await mkdir(output, { recursive: true });

for (const [engine, profile] of [[chromium, "desktop"], [webkit, "phone"]]) {
  const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
  try {
    const phone = profile === "phone";
    const context = await browser.newContext(phone
      ? { ...devices["iPhone 17 Pro"], viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(base + "/holoanatomy/conference/index.html");
    await page.waitForFunction(() => window.shoulderStudio?.ready);
    await page.locator("#details-toggle").click();
    const search = page.getByRole("searchbox");
    await expect(search).toBeFocused();
    await search.fill("missing anatomy example");
    await expect(page.locator("#structure-count")).toContainText("No matching source");
    await search.fill("Nerve axillary");
    const result = page.locator('#structure-list [data-select="ZA_axillary"]');
    await expect(result).toBeVisible();
    await expect(result).toContainText("Z-Anatomy");
    await page.screenshot({ path: output + "/" + profile + "-finder.png" });
    expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([]);
    if (phone) await result.tap();
    else await search.press("Enter");
    await expect(page.locator("#context h2")).toContainText(/axillary nerve/i);
    await expect(page.locator("#context h2")).toBeFocused();
    expect(await page.evaluate(() => shoulderStudio.state.view)).toBe("atlas_neurovascular");
    await expect(search).toBeHidden();
    await page.locator('#context [data-action="isolate"]').click();
    await expect(page.locator('#context [data-action="isolate"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator("#structures-toggle").click();
    await search.fill("FJ1504");
    await expect(page.locator("#structure-list button")).toHaveCount(1);
    await search.press("Escape");
    await expect(page.locator("#structures-toggle")).toBeFocused();
    await page.locator('button[data-mode="peel"]').click();
    await expect(page.locator("#anatomy-inspector")).toBeHidden();
    const depth = page.locator("#depth-select");
    await expect(depth).toHaveValue("0");
    await expect(page.locator("#depth-prev")).toBeDisabled();
    await page.locator("#depth-next").click();
    await expect(depth).toHaveValue("1");
    await page.locator("#depth-prev").click();
    await expect(depth).toHaveValue("0");
    await depth.selectOption("5");
    await expect(page.locator("#depth-next")).toBeDisabled();
    await page.screenshot({ path: output + "/" + profile + "-depth.png" });
    if (phone) {
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(page.locator("#depth-prev")).toBeInViewport();
      await expect(page.locator("#depth-next")).toBeInViewport();
    }
    await page.locator('button[data-mode="quiz"]').click();
    await expect(search).toBeHidden();
    await expect(page.locator("#structures-toggle")).toBeHidden();
    console.log(profile + " finder and depth controls passed");
  } finally {
    await browser.close();
  }
}
