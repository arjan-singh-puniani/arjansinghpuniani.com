import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {
  parts,
  joints,
  systems,
  hardwareIndex,
  manifest,
} from "../../public/pit-stop-lab/systems.js";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal"],
});
const out = process.env.APEX_OUT || "/tmp/apex-systems";
await fs.mkdir(out, { recursive: true });
try {
  for (const w of [1440, 390, 320, 844]) {
    const p = await browser.newPage({
      viewport: { width: w, height: w === 844 ? 390 : w === 320 ? 574 : 844 },
      reducedMotion: "reduce",
      hasTouch: w < 1000,
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    if (w === 320)
      await p.addInitScript(() => {
        window.Worker = undefined;
      });
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    const shot = async (name) => {
      await p.waitForTimeout(180);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({
        path: out + "/" + w + "-" + name + ".jpg",
        quality: 93,
      });
    };
    await p.goto(process.env.APEX_URL);
    await p.waitForSelector("body.ready");
    await p.waitForTimeout(400);
    const canvas = p.locator("canvas"),
      closed = await canvas.screenshot();
    await p.click("#play");
    await shot("full");
    await p.click("#bodyOff");
    await shot("bare");
    await p.fill("#spread", "0");
    await shot("installed");
    await p.fill("#spread", "100");
    await p.click("#bodyOff");
    await p.click("#play");
    await p.waitForTimeout(320);
    await p.mouse.move(0, 0);
    await p.evaluate(() => document.activeElement.blur());
    assert(
      closed.equals(await canvas.screenshot()),
      "closed pose must be pixel exact",
    );
    await p.click("#play");
    await p.click("#systemsLink");
    for (const [i, [name]] of systems.entries()) {
      await p.selectOption("#part", { label: name });
      await shot(i);
      if (i !== hardwareIndex) {
        const subset = parts.filter((a) => a.section === i);
        assert.equal(
          await p.locator("#member option").count(),
          subset.length + 1,
        );
        await p.click("#single");
        for (const c of subset) {
          await p.selectOption("#member", String(c.id));
          assert.equal(await p.innerText("#systemNote"), c.description);
          if (w === 1440) {
            await shot("detail-" + c.id);
            for (const r of c.routes) {
              const label = r.from + " → " + r.to;
              const line = p.getByRole("button", { name: label, exact: true });
              await line.click();
              assert.equal(await line.getAttribute("aria-pressed"), "true");
              assert((await p.innerText("#systemNote")).startsWith(label));
            }
            if (c.routes.length) {
              await p.click("#single");
              await p.click("#single");
            }
          }
        }
        await p.click("#single");
        await p.selectOption("#member", { index: 0 });
        await p.fill("#systemSpread", "0");
        if (w > 320) await shot("assembled-" + i);
        if (subset.some((q) => q.routes.length)) {
          const line = p.locator("#connections button[aria-pressed]").first();
          await line.click();
          await shot("route-" + i);
          assert.match(await p.innerText("#systemNote"), /isolated route/);
          await p.click("#single");
        }
      }
    }
    assert.equal(await p.locator("#member option").count(), joints.length);
    await p.click("#single");
    await shot("bolt");
    for (const kind of ["pin", "hex", "nut", "bobbin", "union", "collar"]) {
      await p.selectOption(
        "#member",
        String(joints.findIndex((j) => j.style === kind)),
      );
      await shot(kind);
    }
    await p.selectOption("#family", { index: 1 });
    const file = p.waitForEvent("download");
    await p.click("#inventory");
    const record = JSON.parse(await fs.readFile(await (await file).path()));
    assert.deepEqual(record, JSON.parse(JSON.stringify(manifest())));
    await p.click("#reset");
    await p.selectOption("#view", { label: "Cockpit" });
    await shot("driver");
    await p.click("#reset");
    await p.waitForTimeout(350);
    assert.equal(await p.inputValue("#part"), "Whole car");
    assert.deepEqual(errors, []);
    console.log(w, "all systems, groups, hardware, export and reset passed");
    await p.close();
  }
} finally {
  await browser.close();
}
