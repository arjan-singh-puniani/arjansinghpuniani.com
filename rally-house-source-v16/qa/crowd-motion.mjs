import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,webkit,browserOptions} from './runtime.mjs';
import {enterClub} from './enter-club.mjs';
const [out,baseline='current',engine='chromium',width='1100',scenario='passing']=process.argv.slice(2);
const viewport={width:Number(width),height:Number(width)<600?874:800};fs.mkdirSync(out,{recursive:true});
const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({...browserOptions,args:['--use-angle=metal']}));
const report={engine,viewport,errors:[],environment:'Browser-controlled café passing scenario; fixed 60 Hz actor updates, other club activities paused.'};let page;
try{
 page=await browser.newPage({viewport,recordVideo:{dir:out+'/raw',size:viewport}});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 if(baseline!=='current')await page.route('**/dist/**/*.js',r=>{const file=baseline+'/'+new URL(r.request().url()).pathname.split('/dist/')[1];return fs.existsSync(file)?r.fulfill({path:file,contentType:'text/javascript'}):r.continue();});
 await page.goto('http://127.0.0.1:18135/?debug');await page.waitForFunction(()=>window.__rh?.ready);await enterClub(page,'Arjan');
 await page.evaluate(async scenario=>{
  const {Vec3}=await import('/dist/rendering/Math3D.js'),g=window.__rh.game;
  for(const a of [...g.activities.active])g.cancelActivity(a);g.clock.paused=true;
  const actor=g.player,other=g.characters.find(c=>c.id==='leo');
  for(const c of [actor,...g.characters]){c.path=[];c.pathIndex=0;c.clearCourtMove();c.majorActivity=false;c.trigger('idle');c.position.set(12,0,9);}
  actor.position.set(-9,0,-3.8);actor.yaw=actor.targetYaw=Math.PI/2;other.position.set(-7,0,-3.8);other.yaw=other.targetYaw=0;
  // Let old world-space transition poses expire after the fixture relocates the actors.
  for(let i=0;i<60;i++)for(const c of [actor,...g.characters])c.update(1/60);
  actor.crowd=other.crowd=[actor,other];actor.goTo(new Vec3(-5,0,-3.8));
  if(scenario==='pause'){actor.crowd=[];other.position.set(12,0,9);}
  const camera=g.camera;camera.autoFrame=false;camera.target.set(-7,.9,-3.8);camera.distance=8;camera.azimuth=.15;camera.elevation=.48;camera.pin();camera.update(0);
  const q=window.crowdQA={playing:false,frames:0,samples:[],arrived:false,blockedAt:0};const render=g.render.bind(g),limit=g.world.nav.limitStep;
  g.render=now=>{if(q.playing){
   if(scenario==='pause'&&!q.blockedAt&&q.frames>15&&actor.walkCycle.feet.some(f=>f.y>.13)){q.blockedAt=q.frames;g.world.nav.limitStep=()=>0;}
   if(q.blockedAt&&q.frames===q.blockedAt+60)g.world.nav.limitStep=limit;
   actor.update(1/60);other.update(1/60);q.frames++;q.samples.push({x:actor.position.x,z:actor.position.z,gap:Vec3.sub(actor.position,other.position).len(),state:actor.state,footHeight:Math.max(...actor.walkCycle.feet.map(f=>f.y))});q.arrived=actor.pathIndex>=actor.path.length;
  }render(now);};
 },scenario);
 await page.screenshot({path:out+'/start.png'});await page.evaluate(()=>window.crowdQA.playing=true);
 if(scenario==='pause'){await page.waitForFunction(()=>window.crowdQA.blockedAt&&window.crowdQA.frames>=window.crowdQA.blockedAt+35);await page.screenshot({path:out+'/waiting.png'});}
 for(const frame of [60,90,120,180]){await page.waitForFunction(n=>window.crowdQA.frames>=n,frame);await page.screenshot({path:out+`/frame-${frame}.png`});}
 await page.waitForFunction(()=>window.crowdQA.arrived,{},{timeout:15000});await page.evaluate(()=>window.crowdQA.playing=false);
 Object.assign(report,await page.evaluate(()=>{const q=window.crowdQA;return{samples:q.samples,blockedAt:q.blockedAt,waitingHeight:q.blockedAt?q.samples[q.blockedAt+30].footHeight:null,minimumGap:Math.min(...q.samples.map(s=>s.gap)),final:q.samples.at(-1),gl:window.__rh.game.renderer.gl.getError()};}));
 if(scenario==='pause'&&baseline==='current')assert(Math.abs(report.waitingHeight-.11)<1e-9,'The stopped shoe must land');
 assert(report.minimumGap>=.82);assert.equal(report.gl,0);assert.deepEqual(report.errors,[]);assert(Math.abs(report.final.x+5)<.001);
 if(baseline==='current'&&scenario==='passing'){
  const coins=await page.evaluate(async()=>{const g=window.__rh.game;g.player.position.set(-9,0,-4.5);const save=g.snapshot();await g.saveSystem.save(save);return save.coins;});
  await page.reload();await page.waitForFunction(()=>window.__rh?.ready);
  report.savedClub=await page.evaluate(()=>{const g=window.__rh.game;return{coins:g.coins,blocked:g.world.nav.isBlocked(g.player.position.x,g.player.position.z),position:{...g.player.position}};});
  assert.equal(report.savedClub.coins,coins);assert.equal(report.savedClub.blocked,false,'An old save inside a newly solid stool must recover');assert.deepEqual(report.errors,[]);
 }
}finally{if(page){const video=page.video();await page.close();await video.saveAs(out+'/walk.webm');fs.unlinkSync(await video.path());}await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify({...report,samples:report.samples?.length}));
