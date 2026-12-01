import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,browserOptions} from './runtime.mjs';
import {enterClub} from './enter-club.mjs';
const [out,baseline='current']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({...browserOptions,args:['--use-angle=metal']});let page;const report={errors:[],environment:'Desktop Chromium, matched reception-desk walk; simulation paused except the walking actor.'};
try{
 page=await browser.newPage({viewport:{width:1100,height:800},recordVideo:{dir:out+'/raw',size:{width:1100,height:800}}});page.on('pageerror',e=>report.errors.push(e.message));
 if(baseline!=='current')await page.route('**/dist/**/*.js',r=>{const f=baseline+'/'+new URL(r.request().url()).pathname.split('/dist/')[1];return fs.existsSync(f)?r.fulfill({path:f,contentType:'text/javascript'}):r.continue();});
 await page.goto('http://127.0.0.1:18135/?debug');await page.waitForFunction(()=>window.__rh?.ready);await enterClub(page,'Arjan');
 await page.evaluate(async()=>{
  const {Vec3}=await import('/dist/rendering/Math3D.js'),g=window.__rh.game;
  for(const a of [...g.activities.active])g.cancelActivity(a);g.clock.paused=true;g.player.crowd=()=>[];g.player.position.set(-6,0,3.95);g.player.yaw=g.player.targetYaw=-Math.PI/2;
  g.player.goTo(new Vec3(-11.5,0,3.95));
  const c=g.camera;c.autoFrame=false;c.target.set(-9,.9,4.1);c.distance=8;c.azimuth=Math.PI;c.elevation=.4;c.pin();c.update(0);
  window.walkQA={playing:false,route:g.player.path.map(p=>({...p})),samples:[]};const render=g.render.bind(g);let last=performance.now();
  g.render=now=>{const dt=Math.min(.05,(now-last)/1000);last=now;if(window.walkQA.playing){g.player.update(dt);window.walkQA.samples.push({...g.player.position});}render(now);};
 });
 await page.screenshot({path:out+'/start.png'});await page.evaluate(()=>window.walkQA.playing=true);
 await page.waitForFunction(()=>window.__rh.game.player.position.x<-8.8);await page.screenshot({path:out+'/passing-desk.png'});
 await page.waitForFunction(()=>window.__rh.game.player.state==='idle',{},{timeout:15000});await page.evaluate(()=>window.walkQA.playing=false);
 Object.assign(report,await page.evaluate(()=>{const q=window.walkQA,g=window.__rh.game;return {route:q.route,minimumDeskClearance:Math.min(...q.samples.filter(p=>p.x>=-10.75&&p.x<=-7.25).map(p=>4.2-p.z)),final:{...g.player.position},gl:g.renderer.gl.getError()};}));
 assert.equal(report.gl,0);assert.deepEqual(report.errors,[]);assert(Math.abs(report.final.x+11.5)<.01);
 if(baseline==='current')assert(report.minimumDeskClearance>=.38);else assert(report.minimumDeskClearance<.3);
}finally{if(page){const video=page.video();await page.close();await video.saveAs(out+'/walk.webm');fs.unlinkSync(await video.path());}await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
