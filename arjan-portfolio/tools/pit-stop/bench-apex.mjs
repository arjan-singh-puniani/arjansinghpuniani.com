import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const host = process.env.PIT_STOP_URL || "http://127.0.0.1:8818";
const dir = process.env.APEX_OUT || "/tmp/cutaway";
await fs.mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const report = { host, version: browser.version(), samples: [] };
try {
  for (const mobile of [false, true, true, true]) {
    const viewport = mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 860 };
    const p = await browser.newPage({
      viewport,
      deviceScaleFactor: mobile ? 3 : 1,
      isMobile: mobile,
      hasTouch: mobile,
    });
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    if (mobile) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 80,
        downloadThroughput: 1250000,
        uploadThroughput: 500000,
      });
    }
    await p.addInitScript(() => {
      window.metrics = { frames: [], lcp: 0, cls: 0, events: [] };
      for (const type of ["largest-contentful-paint", "layout-shift", "event"])
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) {
            if (type === "event" && e.interactionId)
              window.metrics.events.push(e.duration);
            if (type === "layout-shift" && !e.hadRecentInput)
              window.metrics.cls += e.value;
            if (type === "largest-contentful-paint")
              window.metrics.lcp = e.startTime;
          }
        }).observe({ type, buffered: true, durationThreshold: 16 });
      const frame = (t) => {
        if (document.body?.classList.contains("ready")) {
          const m = window.metrics;
          m.ready ??= t;
          m.frames.push(t);
          if (t - m.ready > 1500) return;
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    p.on("pageerror", (e) => console.log("ERROR", e.message));
    await p.goto(host + "/pit-stop-lab/apex.html");
    await p.waitForSelector("body.ready", { timeout: 45000 });
    await p.waitForTimeout(2000);
    const name = mobile ? "mobile" : "desktop";
    await p.screenshot({
      path: dir + "/" + name + ".jpg",
      quality: 94,
      scale: "css",
    });
    await p.click("#start");
    await p.waitForTimeout(900);
    await p.click("#cut");
    await p.waitForTimeout(1700);
    await p.screenshot({
      path: dir + "/" + name + "-open.jpg",
      quality: 94,
      scale: "css",
    });
    const data = await p.evaluate(() => {
      const m = window.metrics,
        t = m.frames;
      return {
        ready: m.ready,
        lcp: m.lcp,
        cls: m.cls,
        hz: (1000 * (t.length - 1)) / (t.at(-1) - t[0]),
        event: Math.max(...m.events, 0),
        bytes: performance
          .getEntriesByType("resource")
          .reduce((n, e) => n + e.transferSize, 0),
      };
    });
    report.samples.push({ name, ...data });
    console.log(name, data);
    await fs.writeFile(dir + "/bench.json", JSON.stringify(report, null, 2));
    await p.close();
  }
} finally {
  await browser.close();
}
