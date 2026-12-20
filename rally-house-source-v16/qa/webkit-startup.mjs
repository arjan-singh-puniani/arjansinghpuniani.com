import fs from 'node:fs';import assert from 'node:assert/strict';
import {webkit} from './runtime.mjs';
const base=process.env.QA_BASE_URL??'http://127.0.0.1:18816',out=process.env.QA_OUT??'/tmp/rally-webkit-startup';fs.mkdirSync(out,{recursive:true});
const report={starts:[],errors:[],passed:false};
try{
 for(let attempt=0;attempt<5;attempt++){
  const last=attempt===4,browser=await webkit.launch({headless:true,...process.env.WEBKIT_EXECUTABLE?{executablePath:process.env.WEBKIT_EXECUTABLE}:{}}),context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,...last?{recordVideo:{dir:out+'/video',size:{width:390,height:844}}}:{}}),page=await context.newPage(),started=Date.now();
  page.on('pageerror',e=>report.errors.push(e.message));
  try{
   await page.goto(base+'/index.html?debug',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__rh?.ready,null,{timeout:25000});
   const audioBefore=await page.evaluate(()=>window.__rh.game.audio.ctx?.state);assert(['suspended','running'].includes(audioBefore));
   report.starts.push({attempt:attempt+1,ready:true,milliseconds:Date.now()-started,audioBefore});console.log(JSON.stringify(report.starts.at(-1)));
   if(!last)continue;
   await page.getByText('Arjan',{exact:true}).tap();await page.locator('[data-arrival-action=explore]').tap();await page.locator('[data-arrival-action=explore]').waitFor({state:'hidden'});await page.locator('#loading').waitFor({state:'hidden'});await page.waitForFunction(()=>window.__rh.game.audio.ctx?.state==='running');report.audioAfter='running after native gesture';
   await page.screenshot({path:out+'/opened-club.png'});
   await page.evaluate(()=>{const g=window.__rh.game;if(g.clock.paused)throw Error('Entering the club must resume normal play');for(const a of [...g.activities.active])g.cancelActivity(a);g.observationStarted=true;g.history.nextSocial=g.history.nextObject=g.everyday.next=1e12;g.clock.minutes=780;window.reviewWorld=g.world;g.openCharacter(g.actor('nia'));});
   await page.getByText('Challenge to Match',{exact:true}).tap();await page.waitForFunction(()=>window.__rh.championship().phase==='serving',null,{timeout:60000});
   await page.getByRole('button',{name:'Swing racket',exact:true}).tap();await page.locator('.championshipQuickReview').waitFor({state:'visible',timeout:30000});await page.screenshot({path:out+'/point-ended.png'});await page.locator('.championshipQuickReview').tap();
   assert.equal(await page.locator('#labSource').inputValue(),'championship');
   report.recording=await page.evaluate(()=>{const t=window.__rh.game.performanceLab.timeline;return{source:t.clip.source,kind:t.clip.kind,frames:t.clip.frames.length,contacts:t.clip.frames.filter(f=>f.contact).length,start:t.start,end:t.end};});
   assert.equal(report.recording.source,'game-recording');assert(report.recording.frames>2&&report.recording.contacts>0);
   await page.locator('[data-mode=court]').tap();await page.getByRole('combobox',{name:'Replay speed',exact:true}).selectOption('1');await page.getByRole('slider',{name:'Replay time',exact:true}).press('Home');
   await page.locator('[data-lab-action=play]').tap();await page.waitForFunction(()=>{const t=window.__rh.game.performanceLab.timeline;return t.playing&&t.time>t.start+.05;});
   await page.screenshot({path:out+'/actual-point-replay.png'});await page.waitForFunction(()=>!window.__rh.game.performanceLab.timeline.playing,null,{timeout:15000});
   report.replayEnd=await page.evaluate(()=>window.__rh.game.performanceLab.timeline.time);assert(Math.abs(report.replayEnd-report.recording.end)<.001);await page.screenshot({path:out+'/replay-finished.png'});
   await page.locator('[data-lab-action=close]').tap();await page.getByRole('button',{name:'Return to Club',exact:true}).tap();
   await page.waitForFunction(()=>{const g=window.__rh.game;return !g.championship.active&&!g.performanceLab.active&&!g.activities.reserved('court');});
   await page.waitForFunction(()=>window.__rh.game.camera.settled);
   report.club=await page.evaluate(()=>{const g=window.__rh.game;return{sameWorld:g.world===window.reviewWorld,gl:g.renderer.gl.getError(),audio:g.audio.ctx?.state,paused:g.clock.paused};});assert(report.club.sameWorld);assert.equal(report.club.gl,0);assert.equal(report.club.paused,false);assert(await page.locator('#tennisBtn').isVisible());assert(await page.locator('#tennisBtn').isEnabled());
   const walk=await page.evaluate(()=>{const g=window.__rh.game,p=g.player.position;for(const r of [2,4,6])for(const [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[r,r],[-r,-r]]){const target=p.clone().set(p.x+dx,0,p.z+dz),screen=g.camera.project(target);if(Math.abs(target.x)<12&&Math.abs(target.z)<9&&!g.world.nav.isBlocked(target.x,target.z)&&screen.x>10&&screen.x<innerWidth-10&&screen.y>10&&screen.y<innerHeight-10&&document.elementFromPoint(screen.x,screen.y)===g.renderer.canvas&&!g.pickWorld(screen.x,screen.y))return{before:{x:p.x,z:p.z},screen};}throw Error('No visible walkable club floor');});
   await page.touchscreen.tap(walk.screen.x,walk.screen.y);await page.waitForFunction(p=>{const c=window.__rh.game.player.position;return Math.hypot(c.x-p.x,c.z-p.z)>.08;},walk.before,{timeout:8000});report.club.walkedAfterReturn=true;await page.screenshot({path:out+'/returned-to-club.png'});
  }catch(e){report.failure={attempt:attempt+1,message:e.message};await page.screenshot({path:out+'/failure-'+attempt+'.png'});throw e;}
  finally{const video=page.video();await context.close();if(video)await video.saveAs(out+'/point-replay-return.webm');await browser.close();}
 }
 assert.deepEqual(report.errors,[]);report.passed=true;
}finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
