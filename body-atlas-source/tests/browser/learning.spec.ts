import { mkdir, readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { preQuestions, postQuestions, type LabQuestion } from '../../lib/tremor-lab';
import { pilotDraftKey } from '../../lib/pilot-draft';

const base=process.env.ATLAS_BROWSER_BASE_PATH || '';
const lab=base+'/learn/tremor';
test.use({reducedMotion:'reduce'});
async function answer(page:Page, questions:LabQuestion[], wrongFirst=false) {
  for(const [i,q] of questions.entries()) await page.getByRole('group',{name:q.prompt,exact:true}).getByRole('radio').nth(wrongFirst&&i===0?0:q.correct).check();
}

test('anatomy, formative feedback and an export form one accessible learning task',async({page},info)=>{
  const errors:string[]=[],geometry:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(r.url().endsWith('brain.glb'))geometry.push(r.url());});
  await page.goto(lab);
  await expect(page.getByRole('heading',{level:1})).toContainText('one target, two mechanisms');
  await expect(page.getByRole('button',{name:'Start the learning task'})).toBeEnabled();
  const startBox=await page.getByRole('button',{name:'Start the learning task'}).boundingBox();
  expect(startBox!.y+startBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await expect(page).toHaveScreenshot('learning-entry.png',{animations:'disabled',maxDiffPixelRatio:.01});
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link',{name:'Skip to content'})).toBeFocused();
  expect(geometry).toEqual([]);
  await page.getByRole('button',{name:'Start the learning task'}).click();
  await answer(page,preQuestions);
  await page.getByRole('button',{name:'Begin the investigation'}).click();
  await expect(page.getByRole('heading',{name:'Locate the region. Question the precision.'})).toBeFocused();
  expect(geometry).toEqual([]);
  await expect(page.locator('.lab-containment')).toContainText('not segmented');
  await page.getByRole('button',{name:'Load 3D anatomy'}).click();
  await expect(page.locator('.lab-scene')).toHaveAttribute('data-model-status','Loaded',{timeout:30000});
  const isolate=page.getByRole('button',{name:'Isolate thalamus',exact:true});
  await isolate.focus();await page.keyboard.press('Space');
  await expect(isolate).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'View from opposite side'}).click();
  await page.getByRole('heading',{name:'Locate the region. Question the precision.'}).focus();
  await mkdir('/private/tmp/atlas-1130-review',{recursive:true});
  await page.locator('#anatomy').screenshot({path:`/private/tmp/atlas-1130-review/${info.project.name}-anatomy.png`});
  await page.getByRole('button',{name:'Focused ultrasound',exact:true}).click();
  await page.getByRole('button',{name:/2\. Energy is focused/}).focus();await page.keyboard.press('Enter');
  await expect(page.locator('.device-mechanism')).toHaveAttribute('data-device','exablate');
  await expect(page.locator('.device-mechanism')).toHaveAttribute('data-step','1');
  const matrix=page.getByRole('region',{name:'Essential-tremor evidence comparison'});
  if(info.project.name==='desktop') {
    expect(await matrix.locator('td').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    expect(await matrix.locator('tbody th').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  } else {
    await expect(matrix.locator('.lab-mobile-comparison')).toBeVisible();
    await expect(matrix.locator('.lab-mobile-comparison dt').filter({hasText:'Activa'}).first()).toBeVisible();
    await expect(matrix.locator('.lab-mobile-comparison dt').filter({hasText:'ExAblate'}).first()).toBeVisible();
    expect(await matrix.locator('.lab-mobile-comparison dd').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  }
  await answer(page,postQuestions,true);
  await page.getByLabel('What remains unanswered').fill('Check the current label and a direct comparator study.');
  await page.getByRole('button',{name:'Check my understanding'}).click();
  await expect(page.getByRole('heading',{name:'Your practice record'})).toBeFocused();
  await expect(page.locator('.lab-summary')).toContainText('3 of 4');
  await expect(page.getByRole('radio').first()).toBeDisabled();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'Download practice record'}).click();
  const record=JSON.parse(await readFile((await(await download).path())!,'utf8'));
  expect(record.baseline.score.correct).toBe(2);expect(record.assessment.score.correct).toBe(3);
  expect(record.spatialActions).toContain('opposite-view');expect(record.spatialActions).toContain('isolate-thalamus');
  expect(record.limitations).toContain('not establish a validated learning gain');
  expect(record.reasoning).toContain('current label');expect(record.sourceIds).toContain('elias-2016');
  expect(record.questions.application[0].prompt).toContain('Activa');expect(record.sources[0].sha256).toMatch(/^[a-f0-9]{64}$/);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.locator('#assessment').screenshot({path:`/private/tmp/atlas-1130-review/${info.project.name}-feedback.png`});
  expect(errors).toEqual([]);
});

test('learning handoff is explicit and keeps the existing research question and pair notes',async({page},info)=>{
  await page.addInitScript(({key})=>sessionStorage.setItem(key,JSON.stringify({version:1,first:'P100026',second:'P080025',question:'Existing review question',applications:[],supplements:{},notes:{'P080025/P100026':{finding:'Existing finding',gap:'Original open check'}}})),{key:pilotDraftKey});
  await page.goto(lab);await page.getByRole('button',{name:'Explore without baseline'}).click();
  await answer(page,postQuestions);await page.getByRole('button',{name:'Check my understanding'}).click();
  await page.getByRole('link',{name:'Continue in the evidence workbench'}).click();
  const builder=page.getByRole('region',{name:'Build a cited brief'});
  await expect(builder.getByLabel('First FDA application')).toHaveValue('P100026');
  await builder.getByRole('button',{name:'Use the learning comparison'}).click();
  await expect(builder.getByLabel('First FDA application')).toHaveValue('P960009');
  await expect(builder.getByLabel('Decision or question (optional)')).toHaveValue('Existing review question');
  await expect(builder.getByRole('region',{name:'Essential-tremor evidence comparison'})).toBeVisible();
  await builder.getByRole('link',{name:'Compare mechanisms and evidence'}).click();
  await expect(builder.locator('#tremor-comparison')).toBeFocused();
  const readingCell=builder.locator(info.project.name==='mobile'?'.lab-mobile-comparison dd':'.tremor-comparison td').first();
  expect(await readingCell.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  const download=page.waitForEvent('download');await builder.getByRole('link',{name:'Download editable worksheet'}).click();
  const markdown=await readFile((await(await download).path())!,'utf8');
  for(const text of ['8.3','P150038/S037','NCT01827904','Source ledger','SHA-256','Existing review question']) expect(markdown).toContain(text);
  await page.emulateMedia({media:'print'});await expect(builder.getByRole('table')).toBeVisible();
  const printStyle=await builder.locator('.tremor-comparison tbody th').first().evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}));
  expect(printStyle).toEqual({background:'rgb(255, 255, 255)',color:'rgb(17, 17, 17)'});
  await page.emulateMedia({media:'screen'});
  await builder.getByLabel('First FDA application').selectOption('P100026');await builder.getByLabel('Second FDA application').selectOption('P080025');
  await expect(builder.getByLabel('What do the sources support?')).toHaveValue('Existing finding');
  await expect(builder.locator('.tremor-comparison')).toHaveCount(0);
});

for(const failure of ['webgl','geometry']) test(`learning survives ${failure} failure and an offline assessment export`,async({page,context})=>{
  if(failure==='webgl') await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type,...options){if(type.startsWith('webgl'))return null;return Reflect.apply(original,this,[type,...options]);} as typeof original;
  });
  else await page.route('**/anatomy/brain.glb',route=>route.abort());
  await page.goto(lab);await page.getByRole('button',{name:'Explore without baseline'}).click();await page.getByRole('button',{name:'Load 3D anatomy'}).click();
  await expect(page.locator('.lab-scene')).toHaveAttribute('data-model-status','Unavailable',{timeout:30000});
  await expect(page.locator('.lab-containment')).toContainText('Thalamus surfaces');
  await context.setOffline(true);
  await answer(page,postQuestions);await page.getByRole('button',{name:'Check my understanding'}).click();
  await expect(page.locator('.lab-summary')).toContainText('Baseline was skipped');
  const download=page.waitForEvent('download');await page.getByRole('link',{name:'Download practice record'}).click();
  const record=JSON.parse(await readFile((await(await download).path())!,'utf8'));expect(record.baseline).toBeNull();expect(record.assessment.score.correct).toBe(4);
  await context.setOffline(false);
  if(failure==='geometry') {
    await page.unroute('**/anatomy/brain.glb');
    await page.getByRole('button',{name:'Retry 3D'}).click();
    await expect(page.locator('.lab-scene')).toHaveAttribute('data-model-status','Loaded',{timeout:30000});
  }
});

test('without JavaScript the lab provides original sources instead of a dead start action',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();
  await page.goto(lab);
  await expect(page.getByRole('heading',{name:'Read the original evidence without JavaScript'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Start the learning task'})).toBeDisabled();
  await expect(page.getByRole('link',{name:'Activa original FDA summary'})).toHaveAttribute('href','https://www.accessdata.fda.gov/cdrh_docs/pdf/P960009B.pdf');
  await context.close();
});

test.describe('blocked export',()=>{
  test.use({acceptDownloads:false});
  test('a denied worksheet download keeps the question, notes and retry link',async({page})=>{
    await page.goto(base+'/pilot#build');
    const builder=page.getByRole('region',{name:'Build a cited brief'});
    await builder.getByRole('button',{name:'Load Activa and ExAblate example'}).click();
    await builder.getByLabel('Decision or question (optional)').fill('Keep this public review question');
    await builder.getByLabel('What still needs checking?').fill('Keep this unresolved check');
    const link=builder.getByRole('link',{name:'Download editable worksheet'});
    const original=await link.getAttribute('href');
    const download=page.waitForEvent('download');await link.click();
    expect(await(await download).failure()).toBeTruthy();
    await expect(builder.getByLabel('Decision or question (optional)')).toHaveValue('Keep this public review question');
    await expect(builder.getByLabel('What still needs checking?')).toHaveValue('Keep this unresolved check');
    await expect(link).toHaveAttribute('href',original!);
  });
});
