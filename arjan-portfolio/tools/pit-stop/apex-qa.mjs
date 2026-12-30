import { systems } from "../../public/pit-stop-lab/systems.js";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import os from "node:os";
import sharp from "sharp";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu"],
});
const url =
  process.env.APEX_URL || "http://127.0.0.1:8796/pit-stop-lab/apex.html";
const out = process.env.APEX_OUT || "/tmp/apex-after";
await fs.mkdir(out, { recursive: true });
const report = {
  browser: b.version(),
  hardware: os.cpus()[0].model,
  errors: [],
  profiles: [],
  axe: [],
  comparisons: {},
};
try {
  for (const [device, width, height] of [
    ["desktop", 1280, 820],
    ["mobile", 390, 844],
  ]) {
    const c = await b.newContext({
      viewport: { width, height },
      hasTouch: device === "mobile",
      isMobile: device === "mobile",
    });
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => {
      report.errors.push(e.message);
      console.error(e.message);
    });
    await p.addInitScript(() => {
      window.stats = { cls: 0, events: [], frames: [] };
      for (const type of [
        "largest-contentful-paint",
        "layout-shift",
        "event",
      ]) {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (type === "largest-contentful-paint")
              window.stats.lcp = e.startTime;
            if (type === "layout-shift" && !e.hadRecentInput)
              window.stats.cls += e.value;
            if (type === "event" && e.interactionId)
              window.stats.events.push(e.duration);
          }
        }).observe({ type, buffered: true, durationThreshold: 16 });
      }
      const frame = (t) => {
        if (
          document.body?.classList.contains("ready") &&
          window.stats.frames.length < 150
        )
          window.stats.frames.push(t);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    const capture = async (name) => {
      await p.waitForTimeout(950);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        name + " overflow",
      );
      await p.screenshot({
        path: out + "/" + device + "-" + name + ".jpg",
        quality: 90,
        fullPage: true,
      });
      // Compare rendered content as well as layout. Keep reference files read-only.
      if (process.env.APEX_RECORD === "1") return;
      const file = device + "-" + name + ".jpg";
      const ground = new URL(
        "../../Documentation/Validation/APEX-5/after/" + file,
        import.meta.url,
      );
      const reference = sharp(await fs.readFile(ground));
      const sample = sharp(out + "/" + file);
      const { width: w, height: h } = await reference.metadata();
      const measured = await sample.metadata();
      assert.equal(measured.width, w, file);
      assert(Math.abs(measured.height - h) < 8, file + " height");
      const pixels = (img) =>
        img.resize(256, 160, { fit: "fill" }).removeAlpha().raw().toBuffer();
      const [before, after] = await Promise.all([
        pixels(reference),
        pixels(sample),
      ]);
      const delta =
        before.reduce((sum, v, i) => sum + Math.abs(v - after[i]), 0) /
        before.length;
      report.comparisons[file] = Number(delta.toFixed(3));
      assert(delta < 5, file + " mean absolute RGB error " + delta);
      console.log(device, name);
    };
    const audit = async (name) => {
      const a = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      report.axe.push({
        device,
        name,
        violations: a.violations.map((v) => [
          v.id,
          v.nodes.map((n) => n.target),
        ]),
      });
    };
    await p.goto(url);
    await p.waitForSelector("body.ready");
    await p.waitForTimeout(1200);
    await capture("opening");
    if (device === "desktop") {
      const style = await p.addStyleTag({
        content: "#intro{visibility:hidden}",
      });
      await p.locator("canvas").screenshot({ path: out + "/poster.png" });
      await style.evaluate((e) => e.remove());
    }
    await audit("opening");
    await p.focus("#start");
    await p.keyboard.press("Enter");
    for (let i = 0; i < 8; i++) {
      if (i) await p.click("#next");
      await p.waitForSelector("aside:not([hidden])");
      if (i === 0) {
        for (const view of ["Front", "Side", "Rear", "Three-quarter"]) {
          await p.selectOption("#view", { label: view });
          if (device === "desktop") await capture(view);
        }
        for (const label of ["Low", "Medium", "High", "Auto"])
          await p.selectOption("#quality", { label });
        await p.click("#cut");
        await capture("exploded");
        for (const [name] of systems) {
          // Exercise native inputs. Synthetic selectOption changes have no
          // recent input timestamp and count intentional panel changes as CLS.
          if (name === "Fastener index") await p.click("#allJoints");
          else {
            await p.click("#allSystems");
            await p
              .locator("#systemMenu")
              .getByRole("button", { name, exact: true })
              .click();
          }
          assert.equal(await p.inputValue("#part"), name);
          await audit(name);
        }
        await p.locator("#part").press("b");
        assert.equal(await p.inputValue("#part"), "Brakes");
        await p.click("#solo");
        await capture("brake");
        for (const corner of ["FR", "RR", "RL", "FL"])
          await p.selectOption("#corner", corner);
        await p.locator("canvas").press("ArrowRight");
        await p.click("#reset");
      }
      if (i === 3) await p.selectOption("#zone", { index: 2 });
      if (i === 4) await p.selectOption("#scenario", "gun");
      if (i === 5) {
        await p.click("#run");
        await p.waitForSelector("#save");
        const d = p.waitForEvent("download");
        await p.click("#save");
        const result = JSON.parse(await fs.readFile(await (await d).path()));
        assert.equal(result.runs, 1200);
        assert.equal(result.config.scenario, "gun");
      }
      if ([1, 2, 6].includes(i))
        await p.locator("input").first().press("ArrowRight");
      await capture("chapter" + (i + 1));
      await audit(i + 1);
    }
    await p.click("#menu");
    await p.locator("nav button").nth(1).click();
    if (device === "mobile") {
      await p.setViewportSize({ width: 844, height: 390 });
      await capture("landscape");
    }
    report.profiles.push(
      await p.evaluate((device) => {
        const { lcp, cls, events, frames } = window.stats,
          t = frames.filter((x) => x < frames[0] + 1500);
        const gl = document.querySelector("canvas").getContext("webgl2");
        return {
          device,
          lcp,
          cls,
          worstEvent: Math.max(0, ...events),
          firstReady: frames[0],
          rafHz: (1000 * (t.length - 1)) / (t.at(-1) - t[0]),
          gpu: gl.getParameter(
            gl.getExtension("WEBGL_debug_renderer_info")
              .UNMASKED_RENDERER_WEBGL,
          ),
        };
      }, device),
    );
    await c.close();
  }
  for (const file of [
    "apex-01.glb",
    "telemetry-bahrain-2024.json",
    "studio.js",
  ]) {
    const p = await b.newPage({ reducedMotion: "reduce" });
    await p.route("**/" + file, (r) => r.abort());
    await p.goto(url);
    await p.click("#menu");
    await p.locator("nav button").nth(3).click();
    if (file.includes("json")) await p.waitForSelector("#retry");
    else await p.waitForSelector("#status a");
    await p.close();
  }
  const fallback = await b.newPage();
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : get.call(this, type, ...args);
    };
  });
  await fallback.goto(url);
  await fallback.waitForSelector("#status a");
  await fallback.click("#start");
  await fallback.selectOption("#part", { label: "Brakes" });
  assert.match(await fallback.locator("#note").innerText(), /caliper/);
  await fallback.click("#enterStudy");
  await fallback.selectOption("#piece", { index: 8 });
  assert.match(await fallback.innerText("#functionText"), /48 radial/);
  await fallback.selectOption("#part", { label: "Gearbox and clutch" });
  await fallback.fill("#turnGear", "180");
  assert.match(await fallback.innerText("#ratio"), /-75.5°/);
  for (const [name] of systems) {
    await fallback.selectOption("#part", { label: name });
    assert((await fallback.innerText("#systemNote")).length > 40);
    assert(await fallback.locator("#systemSpread").isDisabled());
  }
  await fallback.close();
  assert.deepEqual(report.errors, []);
  assert(report.axe.every((a) => !a.violations.length));
} finally {
  console.log(JSON.stringify(report));
  await fs.writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  await b.close();
}
