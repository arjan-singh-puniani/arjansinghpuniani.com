import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.PIT_STOP_URL || "http://127.0.0.1:8835";
const out = process.env.APEX_OUT || "/tmp/crew-bench";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal"],
});
try {
  const report = { browser: browser.version(), samples: [] };
  for (const width of [844, 1440, 390]) {
    const mobile = width !== 1440;
    const viewport = {
      width,
      height: width === 390 ? 844 : width === 844 ? 390 : 1000,
    };
    const page = await browser.newPage({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (m) => {
      if (m.text().includes("Shader Error")) errors.push(m.text());
    });
    const cdp = await page.context().newCDPSession(page);
    if (mobile) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto(
      origin + "/pit-stop-lab/index.html?experience=show&scene=pit",
    );
    await page.waitForFunction(
      () =>
        window.__PIT_SHOW__?.chapter === "pit" &&
        window.__PIT_SHOW__.ready &&
        window.__PIT_SHOW__?.stats?.heroLoaded,
      null,
      { timeout: 45000 },
    );
    await page.locator("#showSeek").evaluate((el) => {
      el.value = 300;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForTimeout(400);
    if (width === 844) {
      const clear = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        return rect("#showAction").bottom <= rect(".show-speed").top &&
          rect("#showPitExperiments").bottom <= rect(".show-map").top &&
          rect("#showVisual").bottom <= rect(".show-footer").top;
      });
      assert(clear, "landscape instruments must clear each other and the transport");
    }
    await page.screenshot({
      path: out + "/" + width + ".jpg",
      quality: 94,
      scale: "css",
    });
    if (!(await page.evaluate(() => window.__PIT_SHOW__.playing)))
      await page.click("#showPlay");
    const data = await page.evaluate(async () => {
      const frame = () => window.__PIT_SHOW__.stats.renderCount;
      const start = performance.now(),
        begin = window.__PIT_SHOW__.time;
      let prev = frame(),
        last = start;
      const times = [];
      let now = start;
      while (now - start < 3500) {
        now = await new Promise(requestAnimationFrame);
        if (frame() !== prev) {
          times.push(now - last);
          prev = frame();
          last = now;
        }
      }
      const { pixelRatio, calls, triangles, shadows, rendererName } =
        window.__PIT_SHOW__.stats;
      times.sort((a, b) => a - b);
      return {
        begin,
        end: window.__PIT_SHOW__.time,
        seconds: (now - start) / 1000,
        draws: times.length,
        fps: (1000 * times.length) / (now - start),
        p95ms: times[Math.floor(times.length * 0.95)],
        pixelRatio,
        calls,
        triangles,
        shadows,
        rendererName,
      };
    });
    assert.deepEqual(errors, []);
    assert(
      data.end > data.begin && data.draws > 0,
      "pit playback must advance and submit frames",
    );
    console.log(viewport, data);
    report.samples.push({
      viewport,
      cpu: mobile ? 4 : 1,
      dpr: mobile ? 3 : 1,
      ...data,
    });
    await fs.writeFile(out + "/report.json", JSON.stringify(report, null, 2));
    await page.close();
  }
} finally {
  await browser.close();
}
