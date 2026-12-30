import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal"],
});
try {
  const results = [];
  for (const width of [390, 1440]) {
    const mobile = width === 390;
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      deviceScaleFactor: mobile ? 3 : 1,
      isMobile: mobile,
      hasTouch: mobile,
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: mobile ? 4 : 1 });
    await page.goto(process.env.APEX_URL);
    await page.waitForSelector("body.ready");
    await page.waitForTimeout(1500);
    const traces = [];
    for (let i = 0; i < 3; i++)
      traces.push(
        await page.evaluate(async () => {
          const start = performance.now(),
            v = [];
          document.querySelector("#play").click();
          while (performance.now() - start < 1350) {
            await new Promise(requestAnimationFrame);
            v.push([
              performance.now() - start,
              Number(document.querySelector("#spread").value),
            ]);
          }
          return {
            first: v[0],
            second: v[1],
            last: v.at(-1),
            states: new Set(v.map((x) => x[1])).size,
            maxFrame: Math.max(...v.map((x, i) => x[0] - (v[i - 1]?.[0] || 0))),
          };
        }),
      );
    assert.deepEqual(
      traces.map((t) => t.last[1]),
      [100, 0, 100],
    );
    if (!mobile) {
      await page.click("#cornerLink");
      await page.waitForTimeout(900);
      await page.mouse.click(285, 622);
      assert.match(await page.inputValue("#piece"), /rotor/);
    }
    results.push({ width, traces });
    await page.close();
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
