import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [out,engine='chromium']=process.argv.slice(2);assert(out);fs.mkdirSync(out,{recursive:true});
const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{...browserOptions,args:['--use-angle=metal']});
const report={engine,errors:[],environment:'Desktop browser; portrait is viewport emulation, not a physical iPhone.'};let page;
try{
 page=await browser.newPage({viewport:{width:1000,height:800},recordVideo:{dir:out+'/raw',size:{width:1000,height:800}}});page.on('pageerror',e=>report.errors.push(e.message));
 if(process.env.QA_BASELINE_ROOT)await page.route('**/dist/**/*.js',route=>{
  const relative=new URL(route.request().url()).pathname.split('/dist/')[1],file=path.join(process.env.QA_BASELINE_ROOT,relative);
  return fs.existsSync(file)?route.fulfill({path:file,contentType:'text/javascript'}):route.continue();
 });
 await page.goto('http://127.0.0.1:18135/?debug');await page.waitForFunction(()=>window.__rh?.ready);
 await page.getByText('Arjan',{exact:true}).click();await page.locator('[data-arrival-action=explore]').click();
 await page.evaluate(async()=>{
  const {Vec3}=await import('/dist/rendering/Math3D.js'),g=window.__rh.game;g.clock.paused=true;g.player.position.set(-6.35,0,2.8);g.player.yaw=g.player.targetYaw=Math.PI;g.player.goTo(new Vec3(-6.35,0,.5));
  const c=g.camera;c.autoFrame=false;c.target.set(-6.3,.8,1.5);c.distance=8;c.azimuth=.65;c.elevation=.55;c.pin();c.update(0);
  // The matched baseline keeps cones in the static world list.
  const bodies=g.world.looseProps?.bodies??g.world.meshes.filter(m=>m.kind==='cone'&&Math.abs(m.position.z-1.45)<.001&&Math.abs(m.scale.y-.36)<.001).map(mesh=>({mesh,radius:.14}));
  window.contactQA={bodies,initial:bodies.map(b=>b.mesh.position.clone()),cost:[],play:false};
  const render=g.render.bind(g);let last=performance.now();g.render=()=>{const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;if(window.contactQA.play){g.player.update(dt);const t=performance.now();g.world.looseProps?.update(dt,[g.player],g.world.nav);window.contactQA.cost.push(performance.now()-t);}render();};
 });
 await page.screenshot({path:out+'/before.png'});await page.evaluate(()=>window.contactQA.play=true);await page.waitForTimeout(5500);await page.evaluate(()=>window.contactQA.play=false);await page.screenshot({path:out+'/after.png'});
 Object.assign(report,await page.evaluate(()=>{const g=window.__rh.game,q=window.contactQA,cost=q.cost.sort((a,b)=>a-b);return {moved:q.bodies.map((b,i)=>({id:b.mesh.id,distance:Math.hypot(b.mesh.position.x-q.initial[i].x,b.mesh.position.z-q.initial[i].z),solidOverlap:g.world.nav.isBlocked(b.mesh.position.x,b.mesh.position.z,b.radius)})),player:{x:g.player.position.x,z:g.player.position.z,state:g.player.state},contactUpdateMs:{mean:cost.reduce((a,b)=>a+b,0)/cost.length,p95:cost[Math.floor(cost.length*.95)]},gl:g.renderer.gl.getError()};}));
 if(process.env.QA_BASELINE_ROOT)assert(report.moved.every(p=>p.distance===0),'Baseline cones remain static');else assert(report.moved.some(p=>p.distance>.4),'Walking through the cone row must visibly displace it');assert(report.moved.every(p=>!p.solidOverlap));assert.equal(report.player.state,'idle');assert(Math.abs(report.player.z-.5)<.01);assert.equal(report.gl,0);
 await page.setViewportSize({width:402,height:874});await page.screenshot({path:out+'/portrait.png'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(report.errors,[]);
}finally{if(page){const video=page.video();await page.close();await video.saveAs(out+'/play.webm');fs.unlinkSync(await video.path());}await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report));
