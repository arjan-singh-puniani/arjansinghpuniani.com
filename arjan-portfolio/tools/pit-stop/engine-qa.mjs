import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const out = process.env.APEX_OUT || "/tmp/engine-check";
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
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.text().includes("Shader Error")) errors.push(m.text());
    });
    await p.goto(process.env.APEX_URL);
    await p.waitForSelector("body.ready");
    await p.click("#start");
    await p.selectOption("#part", { label: "Powertrain" });
    await p.click("#inside");
    await p.waitForTimeout(450);
    const capture = async (name) => {
      await p.waitForTimeout(220);
      await p.screenshot({
        path: out + "/" + width + "-" + name + ".jpg",
        quality: 94,
        fullPage: true,
      });
    };
    await capture("crank");
    await p.focus("#angle");
    await p.keyboard.press("Home");
    assert.match(await p.innerText("#stroke"), /0\.0 mm/);
    await p.locator("#angle").fill("180");
    assert.match(await p.innerText("#stroke"), /48\.0 mm/);
    await p.locator("#lift").fill("100");
    await capture("separated");
    await p.selectOption("#view", { label: "Rear" });
    await capture("axial");
    await p.selectOption("#part", { label: "Front dampers" });
    assert.equal(await p.getAttribute("#solo", "aria-pressed"), "true");
    await capture("dampers");
    const before = await p.locator("canvas").screenshot();
    await p.click("#cut");
    await capture("springs");
    assert(!before.equals(await p.locator("canvas").screenshot()));
    await p.click("#reset");
    await p.waitForTimeout(240);
    assert.equal(await p.inputValue("#part"), "Whole car");
    assert.deepEqual(errors, []);
    console.log(
      width,
      "shaft at both dead centres, piston lift, camera and reset passed",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
