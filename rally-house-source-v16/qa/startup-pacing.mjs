import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [out,baseline,engine='chromium']=process.argv.slice(2);
const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({...browserOptions,args:['--use-angle=metal']}));
try{
 const page=await browser.newPage({viewport:{width:1728,height:1000},deviceScaleFactor:2}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 if(baseline&&baseline!=='current')await page.route('**/dist/**/*.js',r=>{const file=baseline+'/'+new URL(r.request().url()).pathname.split('/dist/')[1];return fs.existsSync(file)?r.fulfill({path:file,contentType:'text/javascript'}):r.continue();});
 await page.addInitScript(()=>{window.startupFrames=[];const raf=window.requestAnimationFrame.bind(window);let last=0;window.requestAnimationFrame=cb=>raf(now=>{const g=window.__rh?.game;if(g&&last&&now>last&&window.startupMeasuring!==false)window.startupFrames.push({dt:now-last,time:now,w:g.canvas.width,h:g.canvas.height,scale:g.renderer.renderScale});last=now;cb(now);});});
 const started=Date.now();await page.goto('http://127.0.0.1:18135/?debug');await page.waitForFunction(()=>window.__rh?.ready);const readyMs=Date.now()-started;
 await page.evaluate(()=>{
  const g=window.__rh.game;window.startupCosts=[];window.startupLongTasks=[];
  // End collection in the page, before serializing the report through browser automation.
  setTimeout(()=>window.startupMeasuring=false,20000);
  if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(list=>{for(const e of list.getEntries())window.startupLongTasks.push({time:e.startTime,ms:e.duration});}).observe({type:'longtask'});
  const hooks=[[g,'render'],[g,'updateFixed'],[g.renderer,'render'],[g.renderer,'resize'],[g.renderer,'skinGeometry'],[g.world.nav.constructor.prototype,'path'],[g.player.constructor.prototype,'update']];
  for(const object of [g,g.schedule,g.world,g.activities,g.mind,g.everyday,g.grammar,g.audio])for(const key of Object.getOwnPropertyNames(Object.getPrototypeOf(object))){if(['constructor','render','updateFixed','loop'].includes(key))continue;const d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(object),key);if(typeof d?.value==='function')hooks.push([object,key]);}
  for(const [object,key] of hooks){const original=object[key];object[key]=function(...args){const t=performance.now(),result=original.apply(this,args),ms=performance.now()-t;if(ms>8)window.startupCosts.push({key,time:t,ms});return result;};}
 });
 await page.getByText('Arjan',{exact:true}).click();await page.locator('[data-arrival-action=explore]').click();
 await page.evaluate(()=>{const g=window.__rh.game,render=g.render.bind(g);g.render=now=>{g.camera.desiredAzimuth=.5+Math.sin(now/1800)*.4;render(now);};});
 await page.waitForTimeout(20000);
 const frames=await page.evaluate(()=>window.startupFrames),times=frames.map(f=>f.dt).sort((a,b)=>a-b);
 const costs=await page.evaluate(()=>({slowCalls:window.startupCosts,longTasks:window.startupLongTasks}));
 const report={engine,readyMs,...costs,viewport:'1728x1000 DPR 2; desktop browser, not iPhone',errors,frames,mean:times.reduce((a,b)=>a+b,0)/times.length,p95:times[Math.floor(times.length*.95)],max:times.at(-1),over40:times.filter(t=>t>40).length,resizes:frames.filter((f,i)=>i&&(f.w!==frames[i-1].w||f.h!==frames[i-1].h)).length};
 fs.writeFileSync(out,JSON.stringify(report,null,2));await page.screenshot({path:out.replace('.json','.png')});assert.deepEqual(errors,[]);console.log(JSON.stringify({...report,frames:frames.length}));
}finally{await browser.close();}
