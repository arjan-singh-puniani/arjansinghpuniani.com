import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const out = process.env.APEX_OUT || "/tmp/cutaway";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal"],
});
try {
  for (const width of [1440, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 574 : 844 },
      reducedMotion: "reduce",
      hasTouch: width < 600,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.APEX_URL);
    await p.waitForSelector("body.ready");
    await p.waitForTimeout(300);
    const canvas = p.locator("canvas");
    const before = await canvas.screenshot();
    await p.focus("#spread");
    await p.keyboard.press("ArrowRight");
    assert.equal(await p.innerText("#percent"), "1%");
    await p.keyboard.press("End");
    await p.waitForTimeout(300);
    const after = await canvas.screenshot();
    const link = await p.locator("#cornerLink").boundingBox();
    const title = await p.locator("#plate").boundingBox();
    assert(
      link &&
        link.x >= 0 &&
        link.x + link.width <= width &&
        (title ? link.x + link.width < title.x : width <= 680),
      "corner shortcut must clear the model title",
    );
    assert(!before.equals(after));
    await p.screenshot({
      path: out + "/" + width + "-teardown.jpg",
      quality: 94,
    });
    await p.click("#play");
    await p.waitForTimeout(300);
    assert.equal(await p.innerText("#percent"), "0%");
    await p.mouse.move(0, 0);
    await p.evaluate(() => document.activeElement.blur());
    assert(before.equals(await canvas.screenshot()), "assembly drift");
    await p.click("#play");
    if (width === 1440)
      await p.getByRole("button", { name: "Powertrain" }).click();
    else {
      await p.tap("#start");
      assert.equal(await p.getAttribute("#cut", "aria-pressed"), "true");
      await p.selectOption("#part", { label: "Powertrain" });
    }
    assert.equal(await p.inputValue("#part"), "Powertrain");
    await p.click("#solo");
    await p.waitForTimeout(350);
    await p.screenshot({
      path: out + "/" + width + "-powertrain.jpg",
      quality: 94,
    });
    await p.click("#reset");
    await p.waitForTimeout(300);
    assert.equal(await p.getAttribute("#cut", "aria-pressed"), "false");
    assert.deepEqual(errors, []);
    console.log(
      width,
      "scrub, exact reassembly, picking, isolation, reset passed",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
