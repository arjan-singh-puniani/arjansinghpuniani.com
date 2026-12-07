import { chromium, devices, expect, webkit } from "@playwright/test";

const url = (process.env.PORTFOLIO_URL || "http://127.0.0.1:4190") + "/holoanatomy/shoulder/index.html";
for (const engine of [chromium, webkit]) {
  const phone = engine === webkit;
  const browser = await engine.launch(phone ? {} : { channel: "chrome" });
  try {
    const page = await browser.newPage(phone ? devices["iPhone 17 Pro"] : { viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(url + "?demo=conference");
    await expect(page).toHaveURL(/\/holoanatomy\/conference\/index.html\?demo=conference/);
    await page.waitForFunction(() => window.shoulderStudio?.ready);
    const openViews = () => phone ? page.locator("#views-toggle").tap() : page.locator("#views-toggle").click();
    await expect(page.getByRole("button", { name: "Pinned: Infraspinatus" })).toBeVisible();
    await page.locator('button[data-mode="peel"]').click();
    await page.locator("#depth-select").selectOption("5");
    await openViews();
    await expect(page.locator("#view-pins")).toContainText("Outside this layer or specimen");
    await page.getByLabel("View name").fill("Nerve comparison");
    await page.getByRole("button", { name: "Save view" }).click();
    await expect(page.locator("#views-status")).toHaveText("View saved.");
    await page.reload();
    await page.waitForFunction(() => window.shoulderStudio?.ready);
    await openViews();
    await page.getByRole("button", { name: "Open Nerve comparison" }).click();
    await expect(page.locator("#depth-select")).toHaveValue("5");
    await openViews();
    await expect(page.locator("#view-pins button")).toHaveCount(2);
    await page.getByRole("button", { name: "Open conference view" }).click();
    await expect(page.locator('button[data-mode="explore"]')).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Pinned: Infraspinatus" }).click();
    const pin = page.locator('[data-action="pin"]');
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await pin.click();
    await expect(pin).toHaveAttribute("aria-pressed", "false");
    await pin.click();
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await openViews();
    await page.getByRole("button", { name: "Remove Nerve comparison" }).click();
    await expect(page.locator("#saved-views")).toHaveText("No saved views yet.");
    if (phone) {
      await page.screenshot({ path: "/tmp/holo-iphone-study-views.png" });
      await page.setViewportSize({ width: 874, height: 402 });
      await expect(page.getByRole("button", { name: "Close views" })).toBeInViewport();
    }
    expect(errors).toEqual([]);
    console.log(phone ? "iPhone-profile WebKit passed" : "Desktop Chrome passed");
  } finally {
    await browser.close();
  }
}
