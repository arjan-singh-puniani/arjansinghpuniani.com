import { chromium, webkit, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.env.REPLISOME_QA_URL || 'http://127.0.0.1:5176';
const out = process.env.REPLISOME_TOUR_QA_OUT || 'Documentation/replisome-tour-qa';
mkdirSync(out, { recursive: true });
const results = [], errors = [], failed = [];
for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await type.launch(name === 'chromium' ? { channel: 'chrome', headless: true } : { headless: true });
  try {
    for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 700 }]) {
      const label = `${name}-${viewport.width}`;
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push({ label, message: e.message }));
      page.on('response', r => { if (r.status() >= 400) failed.push({ label, url: r.url(), status: r.status() }); });
      await page.goto(`${base}/replisome/index.html`);
      await expect(page.getByText('Preparing molecular structures…')).toBeHidden();
      const time = page.getByLabel('Replay simulation timeline');
      await expect(time).toHaveValue('0');
      await page.getByRole('button', { name: 'Simulation speed 1 times; change speed', exact: true }).click();
      await page.getByRole('button', { name: 'Simulation speed 2 times; change speed', exact: true }).click();
      await page.getByRole('button', { name: 'Start the tour', exact: true }).click();
      for (let step = 1; step <= 6; step++) {
        const next = page.locator('.tour-actions .primary');
        await expect(next).toHaveText(step === 6 ? 'Explore the machine' : /^Next:/);
        const checkpoint = await time.inputValue();
        await page.waitForTimeout(200);
        expect(await time.inputValue()).toBe(checkpoint);
        const scene = await page.getByTestId('molecular-canvas').boundingBox();
        const panel = await page.locator('.guide-panel').boundingBox();
        const button = await next.boundingBox();
        expect(button.y + button.height).toBeLessThanOrEqual(viewport.height);
        if (viewport.width > 700) expect(scene.x + scene.width).toBeLessThanOrEqual(panel.x);
        else expect(scene.y + scene.height).toBeLessThanOrEqual(panel.y);
        if (step === 4) {
          await expect(page.locator('.actor-pin')).toContainText('polymerase δ');
          const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
          expect(audit.violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
          await page.screenshot({ path: `${out}/${label}-copy.png` });
        }
        if (step === 6) {
          await expect(page.getByTestId('molecular-canvas')).toHaveAttribute('data-fragment-stage', 'MATURE_FRAGMENT');
          await page.screenshot({ path: `${out}/${label}-complete.png` });
        }
        await next.click();
      }
      await expect(page.getByRole('button', { name: 'Handle enzymes', exact: true })).toBeVisible();
      results.push({ label, checks: ['all seven tour checkpoints', 'no advance while reading', 'no scene-panel overlap', 'primary action stays visible', 'WCAG scan', 'first fragment matures', 'Explore remains available'] });
      await context.close();
    }
  } finally { await browser.close(); }
}
writeFileSync(`${out}/results.json`, JSON.stringify({ base, results, errors, failed }, null, 2) + '\n');
expect(errors).toEqual([]);
expect(failed).toEqual([]);
console.log(`${results.length} static-bundle tour checks passed.`);
