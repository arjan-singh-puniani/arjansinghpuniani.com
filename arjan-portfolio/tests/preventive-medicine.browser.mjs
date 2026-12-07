import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

const baseURL = process.env.PREVENTIVE_BROWSER_URL ?? "http://127.0.0.1:3167";
const output = process.env.PREVENTIVE_BROWSER_OUTPUT;
const route = "/modern-preventive-medicine";
const browser = await chromium.launch({ headless: true });
const errors = [];
const outboundWrites = [];

function watch(page) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (request.method() !== "GET" && !request.url().startsWith("data:")) outboundWrites.push(request.url());
  });
}

async function noOverflow(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
}

async function checkAccessibility(page, selector) {
  const result = await new AxeBuilder({ page }).include(selector).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  assert.deepEqual(result.violations.map(item => [item.id, item.nodes.map(node => node.target)]), []);
}

try {
  if (output) await mkdir(output, { recursive: true });
  const desktopContext = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 } });
  const desktop = await desktopContext.newPage();
  watch(desktop);
  const research = await desktop.goto("/research", { waitUntil: "networkidle" });
  assert.equal(research.status(), 200);
  await desktop.getByRole("link", { name: "Open Modern Preventive Medicine" }).click();
  await desktop.waitForURL(`**${route}`);
  await desktop.getByRole("heading", { name: "Incretin physiology", exact: true }).waitFor();
  await noOverflow(desktop);
  await checkAccessibility(desktop, "main");
  if (output) await desktop.screenshot({ path: `${output}/desktop.png` });

  const lab = desktop.locator("#active-lab");
  await lab.getByRole("button", { name: "Vagal relay" }).focus();
  await desktop.keyboard.press("Enter");
  await lab.getByRole("heading", { name: "Vagal relay" }).waitFor();
  await lab.getByRole("button", { name: "Mark lab complete" }).click();
  await desktop.getByText("1 / 5 complete", { exact: true }).waitFor();
  await desktop.reload();
  await desktop.getByText("1 / 5 complete", { exact: true }).waitFor();
  await lab.getByRole("button", { name: "Next lab" }).click();
  await lab.getByRole("heading", { name: "Molecular pharmacology", exact: true }).waitFor();
  await lab.getByText("Compare elimination half-lives", { exact: true }).click();
  const time = lab.getByRole("slider");
  await time.focus();
  await desktop.keyboard.press("End");
  await lab.getByText("336 hours", { exact: true }).waitFor();
  await lab.getByText("25.0% remaining", { exact: true }).waitFor();

  await desktop.getByRole("button", { name: /03 Clinical evidence/ }).click();
  for (const trial of ["STEP 1", "STEP 4", "STEP 5", "SURMOUNT-1", "SURMOUNT-4", "SELECT"]) {
    await lab.getByRole("button", { name: trial, exact: true }).click();
    assert.equal(await lab.getByRole("button", { name: trial, exact: true }).getAttribute("aria-pressed"), "true");
  }
  await lab.getByText("The crude absolute difference is 1.5 percentage points", { exact: false }).waitFor();
  await lab.getByText("Study design, safety and publication").click();
  await lab.getByRole("link", { name: "NCT03574597 trial registration" }).waitFor();
  await checkAccessibility(desktop, "#active-lab");
  if (output) {
    await desktop.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await lab.locator("figure").screenshot({ path: `${output}/clinical-evidence.png` });
  }

  await desktop.getByRole("button", { name: /04 Addiction neuroscience/ }).click();
  await lab.getByRole("button", { name: "Reward circuit" }).click();
  await lab.getByRole("heading", { name: "Reward circuit" }).waitFor();
  await desktop.getByRole("button", { name: /05 Pulmonary toxicology/ }).click();
  await lab.getByRole("button", { name: "Respiratory zone" }).click();
  await lab.getByRole("heading", { name: "Respiratory zone" }).waitFor();

  const cases = desktop.locator("#clinical-cases");
  await cases.getByLabel("Choose a case").selectOption("1");
  await cases.getByText("Wait until the next routine visit", { exact: false }).click();
  await cases.getByText("Reconsider.").waitFor();
  await cases.getByText("Arrange prompt medical assessment", { exact: false }).click();
  await cases.getByRole("button", { name: "Next decision" }).click();
  await cases.getByText("Decision 2 of 2").waitFor();
  await cases.getByText("Severe persistent abdominal pain", { exact: false }).click();
  await cases.getByRole("button", { name: "Complete case" }).click();
  await cases.getByText("Case complete. Both decisions met the stated criterion.").waitFor();
  await cases.getByRole("button", { name: "Restart case" }).click();
  await cases.getByText("Decision 1 of 2").waitFor();

  const assessment = desktop.locator("#assessment");
  await assessment.getByText("Open assessment forms").click();
  for (const form of ["0", "1", "2"]) {
    await assessment.getByLabel("Choose a form").selectOption(form);
    const questions = assessment.locator("form fieldset");
    assert.equal(await questions.count(), 8);
    for (const question of await questions.all()) await question.getByRole("radio").first().check();
    await assessment.getByRole("button", { name: "Submit assessment" }).click();
    await assessment.getByRole("status").getByText(/of 8 correct/).waitFor();
    assert.equal(await assessment.getByText(/\(correct\)/).count(), 8);
    await assessment.getByRole("button", { name: "Restart assessment" }).click();
  }

  await desktop.getByRole("button", { name: "Reset lab progress" }).click();
  await desktop.getByText("0 / 5 complete", { exact: true }).waitFor();
  assert.deepEqual(await desktop.evaluate(() => JSON.parse(localStorage.getItem("modern-preventive-medicine:completed:v1"))), []);

  for (const width of [320, 390, 768]) {
    const context = await browser.newContext({ baseURL, viewport: { width, height: 860 }, reducedMotion: "reduce" });
    const mobile = await context.newPage();
    watch(mobile);
    const response = await mobile.goto(route, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200);
    await noOverflow(mobile);
    if (width === 390) {
      await checkAccessibility(mobile, "main");
      if (output) await mobile.screenshot({ path: `${output}/mobile.png` });
      await mobile.getByRole("button", { name: "Enlarge figure" }).click();
      const plate = mobile.getByRole("region", { name: "Scrollable figure" });
      assert.equal(await plate.evaluate(element => element.scrollWidth > element.clientWidth), true);
      await noOverflow(mobile);
      await mobile.getByRole("button", { name: "Fit figure to screen" }).click();
    }
    await mobile.getByRole("button", { name: /05 Pulmonary toxicology/ }).click();
    await mobile.locator("#active-lab").getByRole("heading", { name: "Pulmonary toxicology", exact: true }).waitFor();
    await noOverflow(mobile);
    await context.close();
  }

  const fallbackContext = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const fallback = await fallbackContext.newPage();
  const fallbackResponse = await fallback.goto(route);
  assert.match(await fallbackResponse.text(), /Enable JavaScript to switch laboratories/);
  await fallback.getByRole("img", { name: "Two routes for gut–brain signaling" }).waitFor();
  await fallbackContext.close();

  for (const path of ["/", "/about", "/work", "/research", "/playground", "/work/vector-ekg-reasonos", "/atlas", "/sitemap.xml"]) {
    const result = await desktop.request.get(path);
    assert.equal(result.status(), 200, path);
    if (path === "/sitemap.xml") assert.match(await result.text(), /modern-preventive-medicine/);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(outboundWrites, []);
  console.log("Desktop and responsive lab, cases, three assessment forms, persistence, WCAG checks and eight portfolio routes passed.");
} finally {
  await browser.close();
}
