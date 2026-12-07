import { test, expect } from '@playwright/test';

for (const viewport of [{width: 1280, height: 720}, {width: 390, height: 844}]) {
  test(`follows one coherent tour with stable checkpoints ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByText('Preparing molecular structures…')).toBeHidden();
    const scene = page.getByTestId('molecular-canvas');
    const timeline = page.getByLabel('Replay simulation timeline');
    await expect(timeline).toHaveValue('0');
    await page.waitForTimeout(250);
    await expect(timeline).toHaveValue('0');
    await page.getByRole('button', {name: 'Start the tour', exact: true}).click();
    for (let step = 1; step <= 6; step++) {
      await expect(page.locator('.tour-progress')).toHaveAttribute('aria-label', new RegExp(`Step ${step+1} of 7`));
      const next = page.locator('.tour-actions .primary');
      await expect(next).toHaveText(step === 6 ? 'Explore the machine' : /^Next:/, {timeout: 12000});
      const time = await timeline.inputValue();
      const title = await page.locator('.guide-panel h1').innerText();
      await page.waitForTimeout(250);
      expect(await timeline.inputValue()).toBe(time);
      expect(await page.locator('.guide-panel h1').innerText()).toBe(title);
      const canvas = (await scene.boundingBox())!;
      const panel = (await page.locator('.guide-panel').boundingBox())!;
      const action = (await next.boundingBox())!;
      expect(action.y + action.height).toBeLessThanOrEqual(viewport.height);
      if (viewport.width > 700) expect(canvas.x + canvas.width).toBeLessThanOrEqual(panel.x);
      else expect(canvas.y + canvas.height).toBeLessThanOrEqual(panel.y);
      if (step === 4) await page.screenshot({path: `evidence/${test.info().project.name}-guided-${viewport.width}.png`});
      if (step === 6) await expect(scene).toHaveAttribute('data-fragment-stage', 'MATURE_FRAGMENT');
      await page.locator('.tour-body').evaluate(el => { el.scrollTop = el.scrollHeight; });
      await next.click();
      if (step < 6) await expect.poll(() => page.locator('.tour-body').evaluate(el => el.scrollTop)).toBe(0);
    }
    await expect(page.getByRole('button', {name: 'Handle enzymes', exact: true})).toBeVisible();
    await page.getByRole('button', {name: 'WATCH', exact: true}).click();
    await expect(page.getByRole('button', {name: 'Start the tour', exact: true})).toBeVisible();
    if (viewport.width <= 700) await page.getByRole('button', {name: 'Settings', exact: true}).click();
    await page.getByRole('button', {name: 'MCAT lens', exact: true}).click();
    await expect(page.getByRole('dialog', {name: 'See it. Predict it. Explain it.'})).toBeVisible();
    await page.getByRole('button', {name: 'Close reasoning studio', exact: true}).click();
    expect(errors).toEqual([]);
  });
}

test('leaves settings for a running game rather than carrying over the tour pause', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'PLAY', exact: true }).click();
  await page.getByRole('button', { name: /Just behind the fork/ }).click();
  await expect(page.getByRole('button', { name: 'Align & load PCNA', exact: true })).toBeVisible();
});
