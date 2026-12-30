import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const out = process.env.APEX_OUT || "/tmp/corner-check";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal"],
});
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: "reduce",
      hasTouch: width < 600,
    });
    const errors = [];
    if (width === 390)
      await p.addInitScript(() => {
        window.Worker = undefined;
      });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.text().includes("Shader Error")) errors.push(m.text());
    });
    await p.goto(process.env.APEX_URL);
    await p.waitForSelector("body.ready");
    await p.click("#play");
    await p.click("#cornerLink");
    await p.waitForSelector("#piece option:nth-child(13)", {
      state: "attached",
    });
    async function shot(name) {
      await p.waitForTimeout(350);
      await p.screenshot({
        path: out + "/" + width + "-" + name + ".jpg",
        quality: 94,
      });
      return p.locator("canvas").screenshot();
    }
    const full = await shot("corner");
    await p.fill("#spacing", "0");
    assert(!full.equals(await shot("closed")));
    await p.fill("#spacing", "100");
    await p.waitForTimeout(350);
    assert(full.equals(await p.locator("canvas").screenshot()), "seek drift");
    await p.selectOption("#piece", { index: 8 });
    await p.click("#onePiece");
    await shot("rotor");
    for (let i = 0; i < 12; i++) {
      await p.selectOption("#piece", { index: i + 1 });
      assert((await p.innerText("#functionText")).length > 50);
      await p.waitForTimeout(80);
    }
    await p.click("#reset");
    assert.equal(await p.inputValue("#part"), "Whole car");
    for (const label of ["Gearbox and clutch", "Valve gear"]) {
      await p.selectOption("#part", { label });
      const a = await shot(label.split(" ")[0]);
      await p.click("#cut");
      const b = await shot(label.split(" ")[0] + "-closed");
      assert(!a.equals(b));
      if (label.startsWith("Gearbox")) {
        await p.click("#onlyPair");
        await p.fill("#turnGear", "180");
        for (let i = 0; i < 8; i++) {
          await p.selectOption("#pair", { index: i });
          assert(
            (await p.innerText("#ratio")).includes(
              ((-180 * (13 + 2 * i)) / (31 - 2 * i)).toFixed(1) + "°",
            ),
          );
        }
        await shot("pair");
        await p.click("#onlyPair");
      }
    }
    assert.deepEqual(errors, []);
    console.log(width, "corner groups, separation, isolation and reset passed");
    await p.close();
  }
} finally {
  await browser.close();
}
