import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const origin = process.env.PIT_STOP_URL || "http://127.0.0.1:8796";
const out = process.env.APEX_OUT || "/tmp/apex-integration";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal"],
});
const errors = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 640],
    [844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: width < 900,
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(15000);
    await page.goto(origin + "/playground/pit-stop");
    const f = page.frameLocator('iframe[src*="apex"]');
    await f.locator("body.ready").waitFor();
    await page.waitForTimeout(450);
    await page.screenshot({ path: out + "/" + width + ".jpg", quality: 92 });
    await f.locator("#start").click();
    await page.waitForTimeout(400);
    const canvas = f.locator("canvas"),
      box = await canvas.boundingBox();
    if (width < 900)
      await page.touchscreen.tap(
        box.x + box.width * 0.5,
        box.y + box.height * 0.5,
      );
    else await canvas.click();
    await page.waitForTimeout(200);
    assert.notEqual(
      await f.locator("#part").inputValue(),
      "Whole car",
      "3D selection " + width,
    );
    await f.locator("#menu").click();
    await f.locator("nav button").nth(3).click();
    await f.locator("#zone").selectOption({ index: 2 });
    const time = Number(await f.locator("input[name=time]").inputValue());
    await f.locator("#launch a").click();
    const child = page
      .frames()
      .find((frame) => frame.url().includes("/pit-stop-lab/"));
    await child.waitForFunction(() => window.__PIT_SHOW__?.ready);
    assert(
      Math.abs((await child.evaluate(() => window.__PIT_SHOW__.time)) - time) <
        0.005,
    );
    console.log(width, "embedded route, picking and replay handoff passed");
    await page.close();
  }
  const p = await browser.newPage({ reducedMotion: "reduce" });
  await p.goto(origin + "/pit-stop-lab/index.html");
  await p.waitForSelector("body.ready");
  await p.click("#menu");
  await p.locator("nav button").nth(4).click();
  await p.selectOption("#scenario", "unsecured");
  await p.click("#launch a");
  await p.waitForFunction(
    () => window.__PIT_SHOW__?.ready && window.__PIT_SHOW__.chapter === "pit",
  );
  assert(await p.evaluate(() => window.__PIT_SHOW__.blocked));
  console.log("Safety hold handoff passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
