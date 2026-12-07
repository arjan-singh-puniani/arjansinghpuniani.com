import { chromium, devices, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base=process.env.ATLAS_BROWSER_PREVIEW || 'http://127.0.0.1:3275';
const prefix=process.env.ATLAS_BROWSER_BASE_PATH ?? '/atlas';
const folder=fileURLToPath(new URL('../../../.impeccable/review/',import.meta.url));
await mkdir(folder,{recursive:true});
const evidence=fileURLToPath(new URL('./',import.meta.url));
const browser=await chromium.launch({channel:'chrome'});
try {
  for(const [name,options] of [
    ['desktop',{viewport:{width:1440,height:1000},deviceScaleFactor:1}],
    ['mobile',{...devices['iPhone 13'],deviceScaleFactor:1}],
    ['user-320',{viewport:{width:320,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1}],
  ]) {
    const context=await browser.newContext({...options,reducedMotion:'reduce'});
    const page=await context.newPage();
    await page.goto(base+prefix+'/learn/tremor');
    await expect(page.getByRole('button',{name:'Start the learning task'})).toBeEnabled();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(options.viewport.width);
    await page.screenshot({path:folder+name+'.png',fullPage:true,scale:'css'});
    await page.getByRole('button',{name:'Explore without baseline'}).click();
    await page.getByRole('button',{name:'Load 3D anatomy'}).click();
    await expect(page.locator('.lab-scene')).toHaveAttribute('data-model-status','Loaded',{timeout:30000});
    await page.locator('#anatomy-title').focus();
    await page.locator('.tremor-comparison').screenshot({path:folder+name+'-comparison.png',scale:'css'});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:folder+name+'-investigation.png',fullPage:true,scale:'css'});
    if(name==='desktop') {
      await page.getByRole('button',{name:'Isolate thalamus',exact:true}).click();
      await page.getByRole('button',{name:'View from opposite side'}).click();
      await page.locator('#anatomy-title').focus();
      await page.locator('#anatomy').screenshot({path:folder+'desktop-isolation.png',scale:'css'});
    }
    await page.goto(base+prefix+'/pilot?from=tremor#build');
    const builder=page.getByRole('region',{name:'Build a cited brief'});
    await builder.getByRole('button',{name:'Use the learning comparison'}).click();
    await builder.getByLabel('Decision or question (optional)').fill('Automated QA rehearsal: what do these original decisions establish about mechanism and evidence?');
    await builder.getByLabel('What do the sources support?').fill('Original records describe implanted electrical stimulation and external focused-ultrasound thermal ablation. The selected trial comparator is sham, not DBS.');
    await builder.getByLabel('What still needs checking?').fill('Current labeling, relevant model applicability, complete safety evidence and direct comparative outcomes remain unresolved.');
    for(const id of ['P960009','P150038']) await builder.getByRole('article').filter({has:page.getByRole('link',{name:`Original FDA record ${id}`,exact:true})}).getByRole('button',{name:'Verify original in cached FDA record',exact:true}).click();
    await expect(builder.getByText('Archived FDA record P960009',{exact:true})).toBeVisible();
    await expect(builder.getByText('Archived FDA record P150038',{exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(options.viewport.width);
    await builder.screenshot({path:folder+name+'-workbench.png',scale:'css'});
    if(name==='desktop') {
      const download=page.waitForEvent('download');
      await builder.getByRole('link',{name:'Download editable worksheet'}).click();
      await (await download).saveAs(evidence+'tremor-worksheet.md');
      const markdown=await readFile(evidence+'tremor-worksheet.md','utf8');
      for(const text of ['8.3','P960009','P150038/S037','NCT01827904','SHA-256','Current labeling'])expect(markdown).toContain(text);
      await page.emulateMedia({media:'print'});
      await expect(builder.locator('.pilot-cached-source p').first()).toBeHidden();
      await expect(builder.locator('.pilot-cached-source a').first()).toBeVisible();
      await expect(builder.locator('.pilot-print-provenance').first()).toContainText('Exact cached decision verified');
      await page.pdf({path:evidence+'tremor-worksheet.pdf',printBackground:true,preferCSSPageSize:true});
      await page.emulateMedia({media:'screen'});
    }
    await page.goto(base+prefix+'/');
    await expect(page.getByRole('group',{name:'Whole-body intervention map'}).locator('.constellation-intervention').first()).toBeVisible();
    await expect(page.getByTestId('human-reference')).toHaveAttribute('data-avatar-status','loaded',{timeout:45000});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(options.viewport.width);
    await page.screenshot({path:folder+name+'-atlas.png',scale:'css'});
    if(name==='desktop') {
      for(const route of ['/','/work','/work/body-atlas','/work/seizefreeze','/documents/body-atlas-validation.json',prefix+'/contour']) {
        const response=await page.goto(base+route);expect(response.status(),route).toBe(200);
        if(route==='/work/body-atlas') {
          await expect(page.getByRole('heading',{name:'Claims deliberately rejected'})).toBeVisible();
          await expect.poll(()=>page.locator('.case-hero img').evaluate(img=>img.complete && img.naturalWidth>0),{timeout:30000}).toBeTruthy();
          await page.screenshot({path:folder+'case-study.png',fullPage:true,scale:'css'});
        }
      }
    }
    await context.close();
  }
  const manifest=await(await fetch(base+prefix+'/body-atlas-export.json')).json();
  expect(manifest.sourceDigest).toMatch(/^[a-f0-9]{64}$/);
  await writeFile(evidence+'capture-result.json',JSON.stringify({recordedAt:new Date().toISOString(),base,prefix,sourceDigest:manifest.sourceDigest,viewports:['1440x1000','390x664 emulated phone','320x740 narrow touch'],routeChecks:'Six portfolio/Atlas routes returned 200; main Atlas intervention markers visible in all three viewports.',exports:['tremor-worksheet.md','tremor-worksheet.pdf'],limits:'Automated local public-source rehearsal, not buyer or learner behavior. No email sent or payment attempted.'},null,2)+'\n');
} finally {await browser.close();}
