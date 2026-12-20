import fs from 'node:fs';import assert from 'node:assert/strict';
import {chromium,webkit,browserOptions} from './runtime.mjs';import {enterClub} from './enter-club.mjs';
const out=process.env.QA_OUT??'/tmp/rally-cast-surfaces',base=process.env.QA_BASE_URL??'http://127.0.0.1:18816',mobile=process.env.QA_ENGINE==='webkit';fs.mkdirSync(out,{recursive:true});
const minutes=Number(process.env.QA_MINUTES??780);
const emotion=process.env.QA_EMOTION??'neutral';
const browser=await(mobile?webkit:chromium).launch(mobile?{headless:true,...process.env.WEBKIT_EXECUTABLE?{executablePath:process.env.WEBKIT_EXECUTABLE}:{}}:{...browserOptions,args:['--use-angle=metal']});
const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1080,height:1000},recordVideo:{dir:out+'/video'}}),page=await context.newPage(),report={errors:[],views:[]};page.on('pageerror',e=>report.errors.push(e.message));
try{
 await page.goto(base+'/index.html?debug',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__rh?.ready,null,{timeout:60000});await enterClub(page,'Arjan');await page.locator('#loading').waitFor({state:'hidden'});
 await page.evaluate(minutes=>{const g=window.__rh.game;for(const a of [...g.activities.active])g.cancelActivity(a);g.observationStarted=true;g.history.nextSocial=g.history.nextObject=g.everyday.next=1e12;g.clock.paused=true;g.clock.minutes=minutes;g.settings.visuals='detail';g.renderer.renderScale=1;window.surfaceWorld=g.world;g.updateFixed=()=>{};g.player.meshes=()=>[];for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.setProperty('visibility','hidden','important');},minutes);
 for(const id of ['coach','mika','nia']){
  await page.evaluate(({id,emotion})=>{const g=window.__rh.game,c=g.actor(id);for(const other of g.characters){delete other.meshes;if(other!==c)other.meshes=()=>[];}c.position.set(1,0,6.4);c.yaw=c.targetYaw=0;c.path=[];c.target=null;c.racketStowed=true;c.matchCompetitor=false;c.spectating=false;c.socialGesture='none';c.acting.setRole('none');c.setInteractionTarget(undefined);c.setLook(undefined);c.setEmotion(emotion,60);c.setAnimation('idle');window.surfaceActor=c;for(let i=0;i<240;i++)c.update(1/60);},{id,emotion});
  for(const [name,angle,body] of [['front',0,false],['three-quarter',.65,false],['profile',1.57,false],['body',.65,true]]){
   const data=await page.evaluate(({angle,body,mobile})=>{const g=window.__rh.game,c=window.surfaceActor,k=g.camera;k.projectionOffset.set(0,0,0);k.autoFrame=false;k.fov=(body?35:26)*Math.PI/180;k.target.set(c.position.x,body?c.analysisPose().head.y*.53:c.analysisPose().head.y+.025,c.position.z);k.distance=body?5.2:mobile?2.8:1.75;k.azimuth=angle;k.elevation=.01;k.pin();k.update(0);g.render(performance.now());const parts=c.meshes(),skin=parts.find(m=>m.rig&&m.material==='humanSkin'),hair=parts.filter(m=>m.material==='groomedHair');return{worldUnchanged:g.world===window.surfaceWorld,gl:g.renderer.gl.getError(),skin:skin.skin.id,skinResolution:[skin.diffuse.naturalWidth,skin.diffuse.naturalHeight],hair:hair.map(m=>({id:m.skin?.id??m.kind,textured:!!m.diffuse,triangles:m.skin?.positions.length/9??0}))};},{angle,body,mobile});
   assert(data.worldUnchanged);assert.equal(data.gl,0);assert(data.hair.length>0);
   if(!process.env.QA_BEFORE){assert.deepEqual(data.skinResolution,[2048,2048]);assert(data.hair.every(h=>h.textured&&h.triangles>0));const expression=await page.evaluate(()=>window.surfaceActor.meshes().find(m=>m.material==='humanSkin'&&m.rig).expression);if(emotion==='neutral')assert(expression[1]<.01,'Neutral cannot force the jaw open');if(emotion==='proud')assert(expression[0]>.7,'Relaxed idle must retain expressive smiles');}
   await page.waitForTimeout(100);await page.screenshot({path:out+'/'+id+'-'+name+'.png'});report.views.push({id,name,minutes,...data});
  }
  for(const side of [-1,1]){
   await page.evaluate(async side=>{const g=window.__rh.game,c=window.surfaceActor,target=c.position.clone();target.x+=side*3;target.y=c.analysisPose().head.y;target.z+=3;c.setLook(target);const k=g.camera;k.fov=26*Math.PI/180;k.target.set(c.position.x,c.analysisPose().head.y+.025,c.position.z);k.distance=innerWidth<500?2.8:1.75;k.azimuth=0;k.elevation=.01;k.pin();for(let i=0;i<90;i++){c.update(1/60);await new Promise(requestAnimationFrame);}},side);
   await page.screenshot({path:out+'/'+id+'-turn-'+side+'.png'});assert.equal(await page.evaluate(()=>window.__rh.game.renderer.gl.getError()),0);
  }
 }
 assert.deepEqual(report.errors,[]);report.passed=true;
}finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));const video=page.video();await context.close();await video.saveAs(out+'/cast-surfaces.webm');await browser.close();}
console.log(JSON.stringify({passed:report.passed,views:report.views.length,errors:report.errors}));
