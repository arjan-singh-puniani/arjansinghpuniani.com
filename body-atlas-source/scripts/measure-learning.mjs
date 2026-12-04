import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    window.learningLongTasks=[];
    new PerformanceObserver(list=>window.learningLongTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});
  });
  const url = (process.env.ATLAS_BROWSER_PREVIEW || 'http://127.0.0.1:3100')+(process.env.ATLAS_BROWSER_BASE_PATH || '')+'/learn/tremor';
  await page.goto(url);
  await page.getByRole('button',{name:'Start the learning task'}).waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('.lab-start button').disabled);
  const initial=await page.evaluate(()=>{
    const resources=performance.getEntriesByType('resource');
    const scripts=resources.filter(r=>r.name.includes('.js'));
    return {firstContentfulPaintMs:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      javascriptResponses:scripts.length,javascriptEncodedBytes:scripts.reduce((n,r)=>n+r.encodedBodySize,0),javascriptDecodedBytes:scripts.reduce((n,r)=>n+r.decodedBodySize,0),
      geometryRequests:resources.filter(r=>r.name.endsWith('.glb')).length,longTasks:window.learningLongTasks};
  });
  await page.getByRole('button',{name:'Explore without baseline'}).click();
  const start=Date.now();
  await page.getByRole('button',{name:'Load 3D anatomy'}).click();
  await page.locator('.lab-scene[data-model-status="Loaded"]').waitFor({timeout:45000});
  const geometryReadyMs=Date.now()-start;
  const interactionMs=await page.evaluate(async()=>{
    const button=[...document.querySelectorAll('button')].find(b=>b.textContent==='Isolate thalamus');
    const start=performance.now();button.click();
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    return performance.now()-start;
  });
  const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
  const metrics=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const result={url,recordedAt:new Date().toISOString(),browser:browser.version(),viewport:{width:1440,height:1000},initial,geometryReadyMs,controlToTwoFramesMs:interactionMs,jsHeapBytes:metrics.JSHeapUsedSize,
    limits:'One local desktop Chromium run. Host load affects timing. V8 heap is not GPU memory. No physical phone, Safari, network-throttled benchmark or human time-saving inference.'};
  console.log(JSON.stringify(result,null,2));
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(result,null,2)+'\n');
  assert.equal(initial.geometryRequests,0,'Optional anatomy must not load on entry.');
  assert.ok(initial.javascriptDecodedBytes<1_000_000,'Initial learning JavaScript exceeded the 1 MB decoded-size budget.');
} finally {await browser.close();}
