import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [base,out,baseline,engine='chromium']=process.argv.slice(2);
const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({...browserOptions,args:['--use-angle=metal']}));
try{
 const page=await browser.newPage({viewport:{width:1728,height:1000},deviceScaleFactor:2}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const source=fs.readFileSync(baseline,'utf8').replaceAll("'./FoliageGeometry.js'","'/dist/rendering/FoliageGeometry.js'").replaceAll("'./Math3D.js'","'/dist/rendering/Math3D.js'");
 await page.route('**/qa-before-renderer.js',r=>r.fulfill({body:source,contentType:'text/javascript'}));
 await page.goto(base+'?debug');await page.waitForFunction(()=>window.__rh?.ready);
 await page.getByText('Arjan',{exact:true}).click();await page.locator('[data-arrival-action=explore]').click();await page.waitForTimeout(4000);
 await page.evaluate(async scale=>{
  const g=window.__rh.game,{Renderer}=await import('/qa-before-renderer.js'),before=new Renderer(g.canvas),after=g.renderer;
  before.cacheStatic(g.world.meshes);before.renderScale=after.renderScale=scale;g.adaptResolution=()=>{};
  window.ab={before,after,label:'warmup',frames:[],last:0,blockStart:0};
  const render=g.render.bind(g);g.render=now=>{g.clock.minutes=1040;g.camera.desiredAzimuth=.5+Math.sin(now/1800)*.4;render(now);};
  const sample=g.perf.sample.bind(g.perf);g.perf.sample=(v,now)=>{sample(v,now);const p=window.ab;if(p.last&&now-p.blockStart>1500)p.frames.push({label:p.label,dt:now-p.last,renderMs:v.renderMs,simMs:v.simMs});p.last=now;};
  g.renderer=before;
 },Number(process.env.QA_SCALE||.64));
 await page.waitForTimeout(3000);await page.evaluate(()=>window.__rh.game.renderer=window.ab.after);await page.waitForTimeout(3000);
 const blocks=[];
 for(const label of ['before','after','after','before']){
  await page.evaluate(label=>{const p=window.ab;p.label=label;p.frames=[];p.last=0;p.blockStart=performance.now();window.__rh.game.renderer=p[label];},label);
  await page.waitForTimeout(10000);
  blocks.push(await page.evaluate(()=>({label:window.ab.label,frames:window.ab.frames,gl:window.__rh.game.renderer.gl.getError()})));
 }
 const summarize=frames=>{const v=frames.map(f=>f.dt).sort((a,b)=>a-b);return{frames:v.length,mean:v.reduce((a,b)=>a+b,0)/v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)],over25:v.filter(x=>x>25).length,over50:v.filter(x=>x>50).length,max:v.at(-1)};};
 const report={engine,viewport:'1728x1000 @ DPR 2',scale:Number(process.env.QA_SCALE||.64),errors,blocks:blocks.map(b=>({...b,summary:summarize(b.frames)})),before:summarize(blocks.filter(b=>b.label==='before').flatMap(b=>b.frames)),after:summarize(blocks.filter(b=>b.label==='after').flatMap(b=>b.frames))};
 fs.writeFileSync(out,JSON.stringify(report,null,2));assert.deepEqual(errors,[]);assert(blocks.every(b=>b.gl===0));
 console.log(JSON.stringify({...report,blocks:report.blocks.map(({frames,...b})=>b)}));
}finally{await browser.close();}
