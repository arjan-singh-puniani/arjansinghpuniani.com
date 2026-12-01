import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [base,out,engine='chromium']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const old=(process.env.QA_BASELINE_RENDERER?fs.readFileSync(process.env.QA_BASELINE_RENDERER,'utf8'):execFileSync('git',['show','653d993c:rally-house-source-v16/dist/rendering/Renderer.js'],{encoding:'utf8'})).replaceAll("'./FoliageGeometry.js'","'/dist/rendering/FoliageGeometry.js'").replaceAll("'./Math3D.js'","'/dist/rendering/Math3D.js'");
const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({...browserOptions,args:['--use-angle=metal']}));
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.route('**/qa-baseline-renderer.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));
 await p.goto(base+'?debug');await p.waitForFunction(()=>window.__rh?.ready);await p.getByText('Arjan',{exact:true}).click();await p.locator('[data-arrival-action=explore]').click();await p.waitForTimeout(4000);
 const report=await p.evaluate(async()=>{
  const g=window.__rh.game,after=g.renderer,draw=after.render.bind(after);let args;
  after.render=(...a)=>{args=a;draw(...a);};await new Promise(requestAnimationFrame);g.graphicsLost=true;
  const {Renderer}=await import('/qa-baseline-renderer.js'),before=new Renderer(g.canvas),results={};before.cacheStatic(g.world.meshes);
  let gpuDraws=0;for(const method of ['drawArrays','drawArraysInstanced']){const draw=after.gl[method].bind(after.gl);after.gl[method]=(...args)=>{gpuDraws++;draw(...args);};}
  for(const [label,r] of [['before',before],['after',after]]){gpuDraws=0;r.render(...args);results[label]={image:g.canvas.toDataURL(),gpuDraws,draws:r.drawCalls,triangles:r.triangles,shadowCasters:r.shadowCasters,instanced:r.instancedDraws,error:r.gl.getError()};}
  const samples={before:[],after:[]};
  // Frozen-frame GPU throughput, separate from whole-game frame pacing.
  for(let i=0;i<80;i++){
   await new Promise(requestAnimationFrame);
   for(const [label,r] of i%2?[['after',after],['before',before]]:[['before',before],['after',after]]){
    const t=performance.now();r.render(...args);r.gl.finish();if(i>=20)samples[label].push(performance.now()-t);
   }
  }
  for(const label of ['before','after']){const v=samples[label].sort((a,b)=>a-b);results[label].throughputMs={mean:v.reduce((a,b)=>a+b,0)/v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)]};}
  return results;
 });
 assert.deepEqual(errors,[]);assert.equal(report.after.error,0);assert.equal(report.before.error,0);assert.equal(report.after.triangles,report.before.triangles);assert.equal(report.after.shadowCasters,report.before.shadowCasters);assert(report.after.draws<=report.before.draws);
 for(const [label,r] of Object.entries(report)){fs.writeFileSync(out+'/'+label+'.png',Buffer.from(r.image.split(',')[1],'base64'));delete r.image;}
 fs.writeFileSync(out+'/report.json',JSON.stringify({engine,errors,...report},null,2));console.log(JSON.stringify({engine,errors,...report}));
}finally{await browser.close();}
