import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const base = process.env.FIA_REVIEW_URL || "http://127.0.0.1:3236";
const out = process.env.QA_OUT || "/tmp/fia-medical-review-qa";
const route = "/work/motorsport-neurotrauma-toolkit";
const results = [];
await mkdir(out, { recursive: true });
const scroll = async locator => { await locator.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" })); };
const browser = await chromium.launch({ channel: "chrome", headless: false, args: process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
try {
  for (const [width, height] of [[1440,1000], [1024,768], [390,844], [320,740]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, reducedMotion: width < 500 ? "reduce" : "no-preference", permissions: ["clipboard-read", "clipboard-write"] });
    // Exercise the native reference independently of graphics availability.
    await context.route("**/motorcycle-mechanism-lab/model/**", request => request.abort());
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    assert.equal((await page.goto(base + route, { waitUntil: "networkidle" })).status(), 200);
    const review = page.locator("#fia-review"), paper = page.locator("#medical-evidence");
    await scroll(review);
    await page.screenshot({ path: `${out}/${width}-reference.png` });
    for (const focus of ["head", "cardiac", "vision"]) {
      await page.getByLabel("Review focus", { exact: true }).selectOption(focus);
      assert.match(await paper.innerText(), /0 of 5/);
      const first = paper.getByRole("combobox").first();
      await first.focus();
      await page.keyboard.press("e");
      await page.keyboard.press("Tab");
      assert.equal(await first.inputValue(), "supplied");
      for (const status of await paper.getByRole("combobox").all()) await status.selectOption("supplied");
      assert.match(await paper.innerText(), /5 of 5/);
      assert.match(await paper.innerText(), /Medical decision: not issued/);
    }
    await page.getByLabel("Review focus", { exact: true }).selectOption("head");
    await review.getByRole("button", { name: "Load fictional example" }).click();
    assert.match(await paper.innerText(), /2 of 5/);
    await review.getByRole("button", { name: "Copy evidence brief" }).click();
    const brief = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(brief, /FICTIONAL DEMONSTRATION/);
    assert.match(brief, /MEDICAL DECISION: not issued/);
    assert.match(brief, /nonbinding guidance/);
    assert.match(brief, /require confirmation/);
    assert.doesNotMatch(brief, /\\n/);
    await review.getByText("Browse the full 2027 guidance by section").click();
    assert.equal(await review.locator("details").filter({ has: page.getByText("Browse the full 2027 guidance by section", { exact: true }) }).getByRole("link").count(), 15);
    assert.equal(await review.locator("input,textarea,form").count(), 0);
    await scroll(paper);
    await page.screenshot({ path: `${out}/${width}-checklist.png` });
    const axe = await new AxeBuilder({ page }).include("#fia-review").withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
    await writeFile(`${out}/${width}-axe.json`, JSON.stringify(axe.violations, null, 2));
    assert.deepEqual(axe.violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })), []);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    if (width === 1440) {
      await page.evaluate(() => { window.print = () => {}; });
      await review.getByRole("button", { name: "Print this review" }).click();
      assert.equal(await page.locator("body").getAttribute("data-print-fia"), "true");
      await page.emulateMedia({ media: "print" });
      assert.equal(await paper.isVisible(), true);
      assert.equal(await page.locator("#handoff").isVisible(), false);
      assert.equal(await page.locator("iframe[title*=motorcycle]").isVisible(), false);
      await page.pdf({ path: `${out}/fia-evidence-review.pdf`, preferCSSPageSize: true, printBackground: true });
      await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
      await page.emulateMedia({ media: "screen" });
      assert.equal(await page.locator("body").getAttribute("data-print-fia"), null);
      await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Denied"); } } }); });
      await review.getByRole("button", { name: "Copy evidence brief" }).click();
      assert.match(await review.locator("pre").innerText(), /MEDICAL DECISION: not issued/);
      await page.evaluate(() => document.documentElement.style.fontSize = "200%");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    results.push({ width, height, allFocuses: true, keyboard: true, touchViewport: width < 500, graphicsBlocked: true, noFitnessInference: true, axeViolations: 0 });
    await context.close();
  }

  for (const [width,height] of [[1440,1000],[390,844]]) {
    const context = await browser.newContext({ viewport: { width,height }, hasTouch: width < 500, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(base + route, { waitUntil: "domcontentloaded" });
    const frame = page.frameLocator("iframe[title*=motorcycle]");
    await frame.locator('#scene[data-ready="true"]').waitFor({ timeout: 60000 });
    await page.screenshot({ path: `${out}/${width}-opening.png` });
    await frame.locator("#try-contact").click();
    await frame.locator('#scene[data-settled="true"]').waitFor();
    await frame.locator("#capture-quick").click();
    await frame.locator("#capture-image").evaluate(img => img.decode());
    await frame.locator("#review-medical").click();
    const paper = page.locator("#medical-evidence");
    await paper.getByText(/Model capture:/).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.id), "medical-evidence");
    assert.match(await paper.innerText(), /Front fork/);
    assert.match(await paper.innerText(), /0 of 5/);
    assert.match(await paper.innerText(), /supplies no examination/);
    await page.screenshot({ path: `${out}/${width}-scene-to-medical.png` });
    await page.getByRole("button", { name: "Load fictional example" }).click();
    const time = await paper.locator("time").getAttribute("datetime");
    // Messages from the top window cannot impersonate the embedded study.
    await page.evaluate(() => window.postMessage({ type: "motorcycle-medical-review", capturedAt: "2026-01-01T00:00:00.000Z", observations: ["Spoofed"] }, location.origin));
    await page.waitForTimeout(100);
    assert.equal(await paper.locator("time").getAttribute("datetime"), time);
    // Even the expected frame must supply a valid bounded payload.
    await frame.locator("body").evaluate(() => parent.postMessage({ type: "motorcycle-medical-review", capturedAt: "invalid", observations: ["Malformed"] }, location.origin));
    await page.waitForTimeout(100);
    assert.equal(await paper.locator("time").getAttribute("datetime"), time);
    await frame.locator("#dent").fill("45");
    await frame.locator("#dent").dispatchEvent("change");
    await paper.getByText(/The viewer changed after this receipt/).waitFor();
    assert.match(await paper.innerText(), /2 of 5/);
    assert.equal(await frame.locator("#review-medical").isDisabled(), true);
    await frame.locator("#capture-scene").click();
    await frame.locator("#review-medical").click();
    await paper.getByText(/supplies no examination/).waitFor();
    assert.notEqual(await paper.locator("time").getAttribute("datetime"), time);
    assert.match(await paper.innerText(), /2 of 5/);
    await page.getByRole("button", { name: "Clear model receipt" }).click();
    assert.match(await paper.innerText(), /No scene receipt supplied/);
    assert.match(await paper.innerText(), /2 of 5/);
    results.push({ width, realWebGLBridge: true, focusTransfer: true, clinicalStatesIndependent: true, staleReceipt: true, wrongWindowAndMalformedMessagesRejected: true });
    await context.close();
  }
  const noJS = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await noJS.newPage();
  await page.goto(base + route);
  assert.match(await page.locator("#fia-review").innerText(), /interactive statuses need JavaScript/);
  assert.match(await page.locator("#medical-reference").innerText(), /ASN review/);
  await noJS.close();
  results.push({ javascriptDisabled: true, sourceReferenceAvailable: true });
} finally { await browser.close(); }

const safari = await webkit.launch();
try {
  const page = await safari.newPage({ viewport: { width: 390,height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  await page.route("**/motorcycle-mechanism-lab/model/**", request => request.abort());
  await page.goto(base + route, { waitUntil: "networkidle" });
  await page.getByLabel("Review focus", { exact: true }).selectOption("vision");
  await page.getByRole("button", { name: "Load fictional example" }).tap();
  assert.match(await page.locator("#medical-evidence").innerText(), /2 of 5/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await scroll(page.locator("#medical-evidence"));
  await page.screenshot({ path: `${out}/webkit-390-checklist.png` });
  results.push({ browser: "WebKit", width: 390,height: 844, touch: true, reducedMotion: true });
} finally { await safari.close(); }
await writeFile(`${out}/results.json`, JSON.stringify({ base, checkedAt: new Date().toISOString(), results }, null, 2));
console.log(JSON.stringify(results, null, 2));
