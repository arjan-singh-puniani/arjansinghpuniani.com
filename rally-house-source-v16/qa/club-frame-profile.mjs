import fs from 'node:fs';
import path from 'node:path';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [base,out,engine='chromium']=process.argv.slice(2);
const b=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({...browserOptions,args:['--use-angle=metal']}));
try{
 const width=Number(process.env.QA_WIDTH||1280),height=Number(process.env.QA_HEIGHT||800),dpr=Number(process.env.QA_DPR||1);
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:dpr}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 if(process.env.QA_BASELINE_ROOT)await p.route('**/dist/**/*.js',route=>{
  const relative=new URL(route.request().url()).pathname.split('/dist/')[1],file=path.join(process.env.QA_BASELINE_ROOT,relative);
  return fs.existsSync(file)?route.fulfill({path:file,contentType:'text/javascript'}):route.continue();
 });
 if(process.env.QA_BASELINE_RENDERER)await p.route('**/dist/rendering/Renderer.js',r=>r.fulfill({path:process.env.QA_BASELINE_RENDERER,contentType:'text/javascript'}));
 await p.goto(base+'?debug');await p.waitForFunction(()=>window.__rh?.ready);await p.getByText('Arjan',{exact:true}).click();await p.locator('[data-arrival-action=explore]').click();await p.waitForTimeout(5000);
 await p.evaluate(({orbit,scale,shadows})=>{
  const g=window.__rh.game;window.profile={cost:{},frames:[],last:0};
  if(scale){g.renderer.renderScale=Number(scale);g.adaptResolution=()=>{};}
  if(shadows==='off')g.renderer.shadowEnabled=false;
  if(shadows==='frozen')g.renderer.shadowPass=()=>{};
  // Correlate rare scene-wide hitches with actual drawing-buffer reallocations.
  const resize=g.renderer.resize.bind(g.renderer);window.profile.resizes=[];g.renderer.resize=()=>{const w=g.canvas.width,h=g.canvas.height,t=performance.now(),a=resize();if(w!==g.canvas.width||h!==g.canvas.height)window.profile.resizes.push({time:t,ms:performance.now()-t,scale:g.renderer.renderScale});return a;};
  window.profile.longTasks=[];if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(list=>{for(const e of list.getEntries())window.profile.longTasks.push({time:e.startTime,ms:e.duration});}).observe({type:'longtask'});
  window.profile.heapStart=performance.memory?.usedJSHeapSize;
  if(orbit){const original=g.render.bind(g);g.render=now=>{g.camera.desiredAzimuth=.5+Math.sin(now/1800)*.4;original(now);};}
  for(const [obj,key,label] of [[g,'render','render'],[g.renderer,'render','gpuSubmit'],[g,'updateFixed','simulation'],[g.world,'presentationMeshes','world'],[g.world,'dynamicMeshes','dynamic'],[g.spatial,'update','spatial'],[g.world.nav.constructor.prototype,'path','path'],...g.characters.concat(g.player).flatMap(c=>[[c,'update','actorUpdate'],[c,'meshes','actorMeshes']])]){
   const old=obj[key];obj[key]=function(...args){if(label==='gpuSubmit'&&!window.profile.scene){const counts={};for(const m of args[0]){const kind='skin' in m?'skin:'+m.skin.id:m.geometry?'custom:'+m.geometry.id:(m.alpha??1)<.999?'transparent:'+m.kind:'opaque:'+m.kind;counts[kind]=(counts[kind]??0)+1;}window.profile.scene=Object.entries(counts).sort((a,b)=>b[1]-a[1]);}const t=performance.now(),r=old.apply(this,args);window.profile.cost[label]=(window.profile.cost[label]??0)+performance.now()-t;return r;};
  }
  const old=g.perf.sample.bind(g.perf);g.perf.sample=(v,now)=>{old(v,now);const q=window.profile;if(q.last)q.frames.push({time:now,dt:now-q.last,...q.cost,draws:g.renderer.drawCalls,scale:g.renderer.renderScale});q.last=now;q.cost={};};
 },{orbit:!!process.env.QA_ORBIT,scale:process.env.QA_SCALE,shadows:process.env.QA_SHADOWS});
 if(process.env.QA_SETTLE_SECONDS){
  // Exclude shader warm-up and the initial fixed-resolution buffer allocation from matched steady-state samples.
  await p.waitForTimeout(Number(process.env.QA_SETTLE_SECONDS)*1000);
  await p.evaluate(()=>{const q=window.profile;q.frames=[];q.cost={};q.last=0;q.resizes=[];q.longTasks=[];q.heapStart=performance.memory?.usedJSHeapSize;});
 }
 await p.waitForTimeout(Number(process.env.QA_SECONDS||20)*1000);
 const report=await p.evaluate(()=>{const f=window.profile.frames,stats={};for(const k of Object.keys(f[0])){if(k==='time')continue;const v=f.map(x=>x[k]??0).sort((a,b)=>a-b);stats[k]={mean:v.reduce((a,b)=>a+b,0)/v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)],max:v.at(-1)};}return {resizes:window.profile.resizes,longTasks:window.profile.longTasks,heapStart:window.profile.heapStart,heapEnd:performance.memory?.usedJSHeapSize,worstFrames:f.filter(x=>x.dt>40),frames:f.length,glError:window.__rh.game.renderer.gl.getError(),stats,scene:window.profile.scene,actors:window.__rh.game.characters.map(c=>({id:c.id,state:c.state,path:c.path.length-c.pathIndex}))};});
 await p.screenshot({path:out+'.png'});fs.writeFileSync(out+'.json',JSON.stringify({engine,width,height,dpr,orbit:!!process.env.QA_ORBIT,errors,...report},null,2));console.log(JSON.stringify({engine,frames:report.frames,dt:report.stats.dt,resizes:report.resizes,longTasks:report.longTasks,worst:report.worstFrames.length,errors}));
}finally{await b.close();}
