import fs from 'node:fs';import assert from 'node:assert/strict';
import {chromium,webkit,browserOptions} from './runtime.mjs';import {enterClub} from './enter-club.mjs';
const out=process.env.QA_OUT??'/tmp/rally-eala-smile',base=process.env.QA_BASE_URL??'http://127.0.0.1:18816',mobile=process.env.QA_ENGINE==='webkit';fs.mkdirSync(out,{recursive:true});
const browser=await(mobile?webkit:chromium).launch(mobile?{headless:true,...process.env.WEBKIT_EXECUTABLE?{executablePath:process.env.WEBKIT_EXECUTABLE}:{}}:{...browserOptions,args:['--use-angle=metal']});
const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1080,height:1000},recordVideo:{dir:out+'/video',size:mobile?{width:390,height:844}:{width:1080,height:1000}}}),page=await context.newPage(),report={errors:[],views:[]};page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto(base+'/index.html?debug',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__rh?.ready,null,{timeout:60000});await enterClub(page,'Arjan');await page.locator('#loading').waitFor({state:'hidden'});
 await page.evaluate(()=>{const g=window.__rh.game;for(const a of [...g.activities.active])g.cancelActivity(a);g.observationStarted=true;g.history.nextSocial=g.history.nextObject=g.everyday.next=1e12;g.clock.paused=true;g.clock.minutes=780;g.settings.visuals='detail';g.renderer.renderScale=1;const c=g.actor('eala');window.smileWorld=g.world;window.smileActor=c;for(const other of g.characters)if(other!==c)other.meshes=()=>[];g.player.meshes=()=>[];c.position.set(1,0,6.4);c.yaw=c.targetYaw=0;c.path=[];c.target=null;c.racketStowed=true;c.matchCompetitor=false;c.setEmotion('neutral');c.setAnimation('idle');for(let i=0;i<180;i++)c.update(1/60);g.updateFixed=()=>{};for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.setProperty('visibility','hidden','important');});
 for(const emotion of ['neutral','friendly','proud','neutral']){
  // Real Character emotion damping drives the existing GPU morphs, with no render/module overrides.
  await page.evaluate(async emotion=>{const c=window.smileActor;c.setEmotion(emotion,6);for(let i=0;i<100;i++){c.update(1/60);await new Promise(requestAnimationFrame);}},emotion);
  for(const [name,angle] of [['front',0],['three-quarter',.65],['profile',1.57]]){
   const data=await page.evaluate(({angle,mobile})=>{const g=window.__rh.game,c=window.smileActor,k=g.camera;k.projectionOffset.set(0,0,0);k.autoFrame=false;k.fov=26*Math.PI/180;k.target.set(c.position.x,c.analysisPose().head.y+.025,c.position.z);k.distance=mobile?2.8:1.75;k.azimuth=angle;k.elevation=.01;k.pin();k.update(0);g.render(performance.now());const parts=c.meshes(),skin=parts.find(m=>m.rig&&m.material==='humanSkin');return {emotion:c.emotion,expression:skin.expression,geometry:skin.skin.id,worldUnchanged:g.world===window.smileWorld,gl:g.renderer.gl.getError()};},{angle,mobile});
   assert.equal(data.gl,0);assert(data.worldUnchanged);if(emotion==='neutral')assert(data.expression[0]<.02);if(emotion==='proud')assert(data.expression[0]>.99&&data.expression[1]<.1);if(emotion==='friendly')assert(data.expression[0]>.3&&data.expression[0]<.9,JSON.stringify(data));
   await page.waitForTimeout(100);await page.screenshot({path:out+'/'+emotion+'-'+name+'.png'});report.views.push({name,...data});
  }
 }
 assert.equal(new Set(report.views.map(v=>v.geometry)).size,1,'The neutral/smile transition cannot replace the head');assert.deepEqual(report.errors,[]);report.passed=true;
}finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));const video=page.video();await context.close();await video.saveAs(out+'/expression-transition.webm');await browser.close();}
console.log(JSON.stringify({passed:report.passed,views:report.views.length,errors:report.errors}));
