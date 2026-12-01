import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const base = process.env.NEUROTRAUMA_URL || "http://127.0.0.1:3227";
const out = process.env.QA_OUT || "/tmp/handoff-workbench-qa";
await mkdir(out, { recursive: true });
const route = "/work/motorsport-neurotrauma-toolkit";
const cases = [
  { title: "The contact", good: /Front-left contact suggested/, bad: /caused a concussion/, record: /Complete sequence unavailable/ },
  { title: "The driver", good: /Driver reports headache; responder/, bad: /The driver is concussed/, record: /No examination result supplied/ },
  { title: "The missing witness", good: /Head strike and loss of consciousness unknown/, bad: /No head strike/, record: /Neither is established/ },
  { title: "The receiving team", good: /Medical team informed; assessment requested/, bad: /Handoff complete/, record: /acceptance not confirmed/ },
];
const results = [];
const browser = await chromium.launch();
try {
  for (const [width, height] of [[1440,1000],[1024,768],[768,1024],[390,844],[320,740]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, reducedMotion: width < 500 ? "reduce" : "no-preference", permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    assert.equal((await page.goto(base + route, { waitUntil: "networkidle" })).status(), 200);
    await page.locator("[data-hero-illustration] img").evaluate(img => img.decode());
    const primary = page.getByRole("link", { name: "Build the handoff", exact: true });
    assert.ok((await primary.boundingBox()).y < (width < 500 ? 560 : 750));
    await page.screenshot({ path: `${out}/${width}-opening.png` });
    await primary.click();
    const record = page.locator("#case-record");
    const copy = page.getByRole("button", { name: "Copy fictional handoff" });
    assert.equal(await copy.isDisabled(), true);
    for (const [index, packet] of cases.entries()) {
      const nav = page.getByRole("group", { name: "Choose a source packet" }).getByRole("button", { name: new RegExp(packet.title) });
      if (width < 500) await nav.tap();
      else { await nav.focus(); await page.keyboard.press("Enter"); }
      assert.equal(await nav.getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator('#case [aria-pressed="true"]').count(), 1);
      const bad = page.getByRole("radio", { name: packet.bad });
      await bad.check();
      assert.ok(await page.getByText("That wording goes beyond the source.", { exact: true }).isVisible());
      assert.equal(await copy.isDisabled(), true);
      assert.equal(await record.getByText("Source wording not yet preserved.", { exact: true }).count(), 4 - index);
      const good = page.getByRole("radio", { name: packet.good });
      if (width < 500) await good.tap();
      else { await good.focus(); await page.keyboard.press("Space"); }
      assert.match(await record.innerText(), packet.record);
      if (index === 1 && [1440,390].includes(width)) {
        await page.locator("#source-packet").evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
        await page.screenshot({ path: `${out}/${width}-exercise.png` });
      }
    }
    assert.equal(await copy.isDisabled(), false);
    assert.match(await record.innerText(), /Assessment and acceptance remain pending/);
    await copy.click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /FICTIONAL CASE M01/);
    assert.match(copied, /No diagnosis, treatment, transport or fitness decision/);
    assert.match(copied, /Source: Fictional driver/);
    assert.ok(!copied.includes("caused a concussion"));
    await record.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.screenshot({ path: `${out}/${width}-record.png` });
    const violations = await new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
    await writeFile(`${out}/${width}-axe.json`, JSON.stringify(violations.violations, null, 2));
    assert.deepEqual(violations.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), []);
    await page.getByRole("button", { name: "Start again", exact: true }).click();
    assert.equal(await record.getByText("Source wording not yet preserved.", { exact: true }).count(), 4);
    await page.getByRole("button", { name: "Next source account", exact: true }).click();
    assert.equal(await page.locator("#packet-title").innerText(), "The driver");
    await page.waitForFunction(() => document.activeElement?.id === "packet-title");
    assert.ok((await page.locator("#packet-title").boundingBox()).y >= 72);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Overflow at ${width}`);
    assert.deepEqual(errors, []);
    results.push({ browser: "chromium", width, height, touch: width < 500, reducedMotion: width < 500, sourceChoices: 8, clipboard: true, reset: true, accessibilityViolations: 0 });
    await context.close();
  }
  const noJS = await browser.newContext({ javaScriptEnabled: false, viewport: { width:390, height:844 } });
  const page = await noJS.newPage(); await page.goto(base + route, { waitUntil: "networkidle" });
  assert.equal(await page.locator('#case input[type="radio"]:disabled').count(), 2);
  assert.match(await page.locator("#case noscript").innerText(), /fictional worksheet/);
  assert.equal(await page.locator("#handoff details").count(), 7);
  results.push({ javaScript: false, worksheet: true, rationaleFields: 7 }); await noJS.close();
  const blocked = await browser.newPage({ viewport: { width:390,height:844 } });
  await blocked.route("**/_next/image**", r => r.abort()); await blocked.goto(base + route, { waitUntil: "networkidle" });
  await blocked.getByRole("radio", { name: /Front-left contact suggested/ }).check();
  assert.match(await blocked.locator("#case-record").innerText(), /Complete sequence unavailable/);
  results.push({ imagesBlocked: true, sourceChoicesUsable: true }); await blocked.close();
} finally { await browser.close(); }
const safari = await webkit.launch();
try {
  const page = await safari.newPage({ viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce" });
  await page.goto(base + route, {waitUntil:"networkidle"});
  for(const packet of cases) {
    await page.getByRole("group", {name:"Choose a source packet"}).getByRole("button",{name:new RegExp(packet.title)}).tap();
    await page.getByRole("radio",{name:packet.good}).tap();
  }
  assert.equal(await page.getByRole("button",{name:"Copy fictional handoff"}).isDisabled(),false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  results.push({browser:"webkit",width:390,height:844,touch:true,recordComplete:true});
} finally { await safari.close(); }
await writeFile(`${out}/results.json`, JSON.stringify(results,null,2));
console.log(JSON.stringify(results,null,2));
