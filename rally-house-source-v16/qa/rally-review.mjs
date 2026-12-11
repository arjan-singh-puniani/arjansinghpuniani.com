import {enterClub} from './enter-club.mjs';
import {RACKET} from '../dist/animation/RacketGeometry.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {homedir} from 'node:os';
import {chromium,firefox,webkit,browserOptions} from './runtime.mjs';
const engine=process.env.QA_ENGINE??'chromium',width=Number(process.env.QA_WIDTH??1440);
const out=process.env.QA_OUT??`evidence/portfolio-review-20261018/${engine}-${width}`;
fs.mkdirSync(out,{recursive:true});
const wk=path.join(homedir(),'Library/Caches/ms-playwright/webkit-2359/pw_run.sh');
const browser=await {chromium,firefox,webkit}[engine].launch(engine==='chromium'?{...browserOptions,args:['--use-angle=metal']}:{headless:true,...engine==='webkit'&&fs.existsSync(wk)?{executablePath:wk}:{}});
const context=await browser.newContext({viewport:{width,height:width===390?844:900},...(process.env.QA_VIDEO?{recordVideo:{dir:out+'/raw-video',size:{width,height:width===390?844:900}}}:{})}),page=await context.newPage();
const report={engine,width,errors:[],http:[],returns:[],input:'Actual UI challenge, keyboard movement/serve/attempted returns and review button; controlled initial club availability'};
page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)report.http.push([r.status(),r.url()]);});
try{
 await page.goto(`${process.env.QA_BASE_URL??'http://127.0.0.1:8078'}/?debug`,{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__rh?.ready);
 await enterClub(page,process.env.QA_AVATAR??'Taylor');await page.locator('#loading').waitFor({state:'hidden'});
 await page.evaluate(opponent=>{const g=window.__rh.game;for(const a of [...g.activities.active])g.cancelActivity(a);g.observationStarted=true;g.history.nextSocial=g.history.nextObject=g.everyday.next=1e12;g.clock.paused=true;g.clock.minutes=780;g.settings.visuals='detail';g.camera.frameAcademy();for(let i=0;i<240;i++)g.camera.update(1/60);g.camera.pin();window.reviewWorld={world:g.world,player:g.player,cast:[...g.characters],objects:[...g.world.objects],meshes:JSON.stringify(g.world.meshes)};g.openCharacter(g.actor(opponent));},process.env.QA_OPPONENT??'leo');
 await page.getByText('Challenge to Match',{exact:true}).click();
 await page.waitForFunction(()=>window.__rh.championship().phase==='serving',null,{timeout:60000});
 assert.equal(await page.locator('.championshipReview:visible').count(),0,'No replay invitation before an actual contact');
 await page.keyboard.down('d');await page.waitForTimeout(250);await page.keyboard.up('d');await page.keyboard.press('Space');
 await page.waitForFunction(()=>window.__rh.game.motionRecorder.clip.frames.some(f=>f.contact));
 for(let i=0;i<2;i++){
  await page.waitForFunction(()=>{const g=window.__rh.game,m=g.interactiveMatch;if(!m?.ball.active||m.receiver!=='player'||m.pending)return false;const t=m.timeToStrikePlane(g.player);return t>.68&&t<.95;},null,{timeout:15000});
  const last=await page.evaluate(()=>window.__rh.game.motionRecorder.clip.frames.filter(f=>f.contact).at(-1).time);
  await page.keyboard.press('Space');await page.waitForFunction(last=>{const g=window.__rh.game;return g.motionRecorder.clip.frames.some(f=>f.contact&&f.time>last)||!['rally','serving'].includes(g.championship.phase);},last);
  const returned=await page.evaluate(last=>window.__rh.game.motionRecorder.clip.frames.some(f=>f.contact&&f.time>last),last);report.returns.push(returned);if(!returned)break;
 }
 // Stop returning and let the real point finish; do not manufacture a score.
 await page.locator('.championshipQuickReview').waitFor({state:'visible',timeout:20000});
 await page.screenshot({path:`${out}/after-rally.png`});
 report.contact=await page.evaluate(()=>{const g=window.__rh.game;window.reviewClip=g.motionRecorder.clip;const frames=g.motionRecorder.clip.frames,contacts=frames.filter(f=>f.contact);return {count:contacts.length,time:contacts.at(-1).time,frames:frames.length};});
 await page.locator('.championshipQuickReview').click();await page.waitForFunction(()=>window.__rh.game.performanceLab.active);
 await page.waitForFunction(()=>{const c=window.__rh.game.camera;return Math.abs(c.distance-c.desiredDistance)<.03&&Math.hypot(c.target.x-c.desiredTarget.x,c.target.y-c.desiredTarget.y,c.target.z-c.desiredTarget.z)<.03;},null,{timeout:20000});
 report.review=await page.evaluate(()=>{const g=window.__rh.game,q=window.reviewWorld,t=g.performanceLab.timeline;return {sameWorld:g.world===q.world,samePlayer:g.player===q.player,sameCast:g.characters.every((c,i)=>c===q.cast[i]),sameObjects:g.world.objects.every((o,i)=>o===q.objects[i]),sameMeshes:JSON.stringify(g.world.meshes)===q.meshes,sameRecording:t.clip===window.reviewClip,source:t.clip.source,contact:t.frame.contact,time:t.time,playing:t.playing,speed:t.speed,input:g.matchInput.enabled,match:!!g.interactiveMatch,reserved:g.activities.reserved('court'),competitors:[g.player,...g.characters].some(c=>c.matchCompetitor),gl:g.renderer.gl.getError()};});
 for(const key of ['sameWorld','samePlayer','sameCast','sameObjects','sameMeshes','sameRecording','contact'])assert(report.review[key],key);
 assert.equal(report.review.time,report.contact.time);assert.equal(report.review.source,'game-recording');
 for(const key of ['playing','input'])assert.equal(report.review[key],false,key);
 for(const key of ['match','reserved','competitors'])assert.equal(report.review[key],true,key);
 assert.equal(report.review.speed,.25);assert.equal(report.review.gl,0);
 assert.equal(await page.locator('.lab-transport select').inputValue(),'0.25');
 report.framing=await page.evaluate(headHalfHeight=>{const g=window.__rh.game,f=g.performanceLab.timeline.frame,p=f.pose,racket=f.body.find(m=>m.id==='racket-string');return {head:g.camera.project(p.head),racketTop:racket?g.camera.project(p.racketCenter.clone().add(p.racketCenter.clone().sub(p.racketGrip).normalize().scale(headHalfHeight))):null,feet:[g.camera.project(p.footL),g.camera.project(p.footR)],panel:document.querySelector('.lab-panel').getBoundingClientRect().toJSON()};},RACKET.headHalfHeight);
 assert(report.framing.head.y>72,'Head clears the analysis header');
 assert(report.framing.racketTop&&report.framing.racketTop.y>72,'Racket head clears the analysis header');
 for(const foot of report.framing.feet){assert(foot.x>8&&foot.x<width-8);assert(foot.y<(width===390?report.framing.panel.top:790)-8,'Body clears analysis controls');}
 await page.screenshot({path:`${out}/contact-review.png`});
 report.clarity=await page.evaluate(()=>{const l=window.__rh.game.performanceLab,f=l.timeline.frame;return {state:f.state,shot:l.shotName.textContent,definition:l.definition.textContent,annotation:l.annotation.textContent};});
 assert(report.clarity.shot.startsWith({serve:'Serve',swingForehand:'Forehand',swingBackhand:'Backhand',volley:'Volley'}[report.clarity.state]),'Shot phases match the visible stroke');
 assert.match(report.clarity.definition,/upper arm and forearm/);assert.match(report.clarity.definition,/0° = straight/);
 for(const phase of ['load','contact','finish']){
  const button=page.locator('[data-stroke-phase='+phase+']');
  if(!await button.count())continue;
  await button.click();
  const comparison=await page.evaluate(async()=>{const l=window.__rh.game.performanceLab,{value}=await import('./dist/analysis/MotionCapture.js');return {focus:l.timeline.focus,actual:l.readout.textContent,expected:value(l.timeline.frame,'elbow').toFixed(0)+'°',annotation:l.annotation.textContent,shot:l.shotName.textContent};});
  assert.equal(comparison.focus,'elbow','Phase comparison retains the same measurement');assert.equal(comparison.actual,comparison.expected);assert(comparison.annotation.endsWith(comparison.actual));assert.equal(comparison.shot,report.clarity.shot);
 }
 await page.locator('[data-joint=ankle]').click();assert.match(await page.locator('.lab-readout').textContent(),/cu$/);assert.match(await page.locator('.lab-definition').textContent(),/not an ankle bend angle/);
 await page.locator('[data-joint=elbow]').click();
 if(report.contact.count>1){await page.getByRole('button',{name:'Previous shot',exact:true}).click();await page.getByRole('button',{name:'Next shot',exact:true}).click();}
 else {assert(await page.getByRole('button',{name:'Previous shot',exact:true}).isDisabled());assert(await page.getByRole('button',{name:'Next shot',exact:true}).isDisabled());}
 await page.locator('[data-stroke-phase=contact]').click();
 await page.locator('[data-lab-action=play]').click();await page.waitForTimeout(450);await page.locator('[data-lab-action=play]').click();
 assert(await page.evaluate(()=>{const l=window.__rh.game.performanceLab;return l.timeline.time>l.review.frames[0].time&&l.timeline.time<=l.review.frames.at(-1).time;}),'Replay advances within the selected shot');
 report.shotReplay=await page.evaluate(()=>{const l=window.__rh.game.performanceLab;return {start:l.review.frames[0].time,end:l.review.frames.at(-1).time,contact:l.review.contact.time,scope:l.viewFrames===l.review.frames,slowContact:l.contactLens,description:l.usefulness.textContent};});
 assert(report.shotReplay.scope);assert.equal(report.shotReplay.slowContact,false,'No hidden slowdown behind the selected playback speed');
 assert.match(report.shotReplay.description,/from setup to contact|into the finish/);
 for(const speed of ['0.25','1']){
  await page.locator('.lab-transport select').selectOption(speed);await page.locator('[data-lab-action=play]').click();
  await page.waitForFunction(()=>!window.__rh.game.performanceLab.timeline.playing,null,{timeout:15000});
  const finish=await page.evaluate(()=>{const l=window.__rh.game.performanceLab;return {time:l.timeline.time,contact:l.review.contact.time};});
  assert.equal(finish.time,report.shotReplay.end,'Playback stops at the selected shot’s finish');assert.equal(finish.contact,report.shotReplay.contact);
 }
 await page.locator('.lab-transport input').fill('0');await page.locator('.lab-transport input').dispatchEvent('input');
 assert.equal(await page.evaluate(()=>window.__rh.game.performanceLab.timeline.time),report.shotReplay.start);
 await page.locator('[data-stroke-phase=contact]').click();await page.evaluate(()=>window.__rh.game.performanceLab.panel.scrollTop=0);
 await page.screenshot({path:`${out}/contact-review.png`});
 const {default:AxeBody}=await import('../../arjan-portfolio/node_modules/@axe-core/playwright/dist/index.js');report.bodyAccessibility=(await new AxeBody({page}).include('.performance-lab').analyze()).violations.map(v=>({id:v.id,nodes:v.nodes.length}));assert.deepEqual(report.bodyAccessibility,[]);

 await page.locator('[data-mode=court]').click();await page.waitForFunction(()=>window.__rh.game.camera.settled);
 report.court=await page.evaluate(async()=>{const g=window.__rh.game,{COURT}=await import('./dist/tennis/CourtGeometry.js'),V=g.player.position.constructor,panel=g.performanceLab.panel.getBoundingClientRect(),top=g.performanceLab.layer.querySelector('header').getBoundingClientRect().bottom,bottom=panel.left>innerWidth/2?g.performanceLab.transport.getBoundingClientRect().top:panel.top,right=panel.left>innerWidth/2?panel.left:innerWidth;return {top,bottom,right,corners:[-1,1].flatMap(x=>[-1,1].map(z=>g.camera.project(new V(COURT.centerX+x*COURT.doublesHalfWidth,0,z*COURT.halfLength))))};});
 for(const p of report.court.corners)assert(p.x>8&&p.x<report.court.right-8&&p.y>report.court.top+8&&p.y<report.court.bottom-8,'The full court clears the analysis panel and transport');
 assert.equal(await page.locator('.lab-metrics').isVisible(),false,'Footwork shows spatial information instead of an unrelated joint angle');
 if(report.contact.count>1){
  await page.getByRole('button',{name:'Previous shot',exact:true}).click();
  assert(await page.evaluate(async()=>{const l=window.__rh.game.performanceLab,{strokeChange}=await import('./dist/analysis/ServeSnapshots.js');return l.usefulness.textContent===strokeChange(l.review,l.timeline.focus); }),'A whole-recording timeline still updates the selected shot’s explanation');
  await page.getByRole('button',{name:'Next shot',exact:true}).click();
 }

 const {default:AxeBuilder}=await import('../../arjan-portfolio/node_modules/@axe-core/playwright/dist/index.js');report.accessibility=(await new AxeBuilder({page}).include('.performance-lab').analyze()).violations.map(v=>({id:v.id,nodes:v.nodes.length}));assert.deepEqual(report.accessibility,[]);
 await page.screenshot({path:`${out}/vector-court.png`});
 if(process.env.QA_OPPONENT){
  const source=page.locator('#labSource');assert(await source.locator('option[value=opponent]').count(),'Opponent contacts must be independently viewable');
  await source.selectOption('opponent');await page.locator('[data-mode=body]').click();await page.locator('[data-stroke-phase=contact]').click();
  await page.waitForFunction(()=>window.__rh.game.camera.settled);await page.evaluate(()=>window.__rh.game.performanceLab.panel.scrollTop=0);
  report.opponentReview=await page.evaluate(()=>{const l=window.__rh.game.performanceLab,f=l.timeline.frame;return {root:{...f.root},camera:{...window.__rh.game.camera.position},name:f.actorName,id:f.actorId,handedness:f.pose.handedness,contact:f.contact,source:l.timeline.clip.source,label:l.metricName.textContent,comparison:l.comparison.textContent}});
  assert((report.opponentReview.camera.z-report.opponentReview.root.z)*-Math.sign(report.opponentReview.root.z)>0,'Opponent replay is viewed from the court side, not through the perimeter wall');assert.equal(report.opponentReview.id,process.env.QA_OPPONENT);assert.equal(report.opponentReview.contact,true);assert.equal(report.opponentReview.source,'game-recording');assert(report.opponentReview.label.startsWith(process.env.QA_OPPONENT==='eala'?'Left':'Right'));
  await page.screenshot({path:`${out}/opponent-contact.png`});
 }
 await page.locator('[data-lab-action=close]').click();
 report.returned=await page.evaluate(()=>{const g=window.__rh.game;return {lab:g.performanceLab.active,match:g.championship.active,world:g.world===window.reviewWorld.world,court:g.activities.reserved('court')};});
 assert.deepEqual(report.returned,{lab:false,match:true,world:true,court:true});
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.http,[]);report.passed=true;
}catch(error){report.failure=error.message;await page.screenshot({path:`${out}/failure.png`}).catch(()=>{});throw error;}
finally{fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2)+'\n');const video=page.video();try{await context.close();if(video)await video.saveAs(`${out}/playthrough.webm`);}finally{await browser.close();}}
console.log(JSON.stringify(report));
