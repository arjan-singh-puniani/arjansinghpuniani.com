import fs from 'node:fs';import assert from 'node:assert/strict';
import {chromium,webkit,browserOptions} from './runtime.mjs';
import {enterClub} from './enter-club.mjs';
const [out,engine='chromium',base='http://127.0.0.1:18135/']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const browser=await(engine==='webkit'?webkit.launch({headless:true}):chromium.launch({...browserOptions,args:['--use-angle=metal']}));
const report={engine,errors:[],views:[]};let page;
try{
 page=await browser.newPage({viewport:{width:1440,height:900},recordVideo:{dir:out+'/video',size:{width:1440,height:900}}});page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 const url=new URL(base);url.searchParams.set('debug','');await page.goto(url.href);await page.waitForFunction(()=>window.__rh?.ready);assert.equal(await page.evaluate(()=>window.__rh.game.audio.ctx?.state),'suspended');await enterClub(page,'Arjan');await page.waitForFunction(()=>window.__rh.game.audio.ctx?.state==='running');report.audioState='running after user gesture';
 await page.evaluate(()=>{const g=window.__rh.game;for(const a of [...g.activities.active])g.cancelActivity(a);g.startChampionship(g.actor('leo'));for(let i=0;i<6000&&g.championship.phase!=='serving';i++)g.updateFixed(1/60);if(g.championship.phase!=='serving')throw Error('Match cannot start');g.canvas.focus();});
 await page.locator('#game').press('Space');await page.waitForFunction(()=>window.__rh.game.championship.phase==='pointResult',null,{timeout:30000});
 await page.locator('.championshipQuickReview').click();await page.locator('[data-mode=ball]').click();
 await page.evaluate(()=>{const g=window.__rh.game,l=g.performanceLab;l.timeline.playing=false;const contact=l.timeline.clip.frames.find(f=>f.contact);if(!contact)throw Error('No real contact');if(!contact.opponent)throw Error('Opponent missing from recording');window.rideContact=contact.time;l.timeline.seek(contact.time+.45);window.beforeBall=JSON.stringify(l.timeline.clip.frames.map(f=>f.ball));});
 for(const [width,height] of [[1440,900],[402,874],[844,390]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(300);await page.screenshot({path:out+`/ball-${width}.png`});
  const state=await page.evaluate(()=>{const g=window.__rh.game,l=g.performanceLab,r=l.layer.querySelector('.lab-journey').getBoundingClientRect(),close=l.layer.querySelector('[data-lab-action=close]').getBoundingClientRect();return{mode:l.timeline.mode,finite:[...Object.values(g.camera.position),...Object.values(g.camera.target)].every(Number.isFinite),overflow:document.documentElement.scrollWidth>innerWidth,mapVisible:r.width>0&&r.bottom<innerHeight,closeVisible:close.right<=innerWidth,sourceVisible:l.source.getBoundingClientRect().height>=44,gl:g.renderer.gl.getError()};});assert.equal(state.mode,'ball');assert(state.finite&&state.mapVisible&&state.closeVisible&&state.sourceVisible&&!state.overflow);assert.equal(state.gl,0);report.views.push({width,height,...state});
 }
 const slider=page.getByRole('slider',{name:'Replay time'});await slider.focus();await slider.press('Home');await slider.press('ArrowRight');assert.equal(await page.evaluate(()=>window.__rh.game.performanceLab.timeline.playing),false);
 await page.setViewportSize({width:1440,height:900});await page.locator('[data-lab-action=play]').click();await page.waitForTimeout(4000);await page.locator('[data-lab-action=play]').click();
 await page.evaluate(()=>{const g=window.__rh.game;g.settings.reducedMotion=true;g.performanceLab.timeline.seek(window.rideContact+.45);});await page.waitForTimeout(200);await page.screenshot({path:out+'/reduced-motion.png'});
 assert.equal(await page.evaluate(()=>window.__rh.game.camera.position.y),25);
 await page.locator('[data-mode=body]').click();await page.waitForTimeout(200);assert(await page.evaluate(()=>window.__rh.game.camera.fov<1));
 assert.equal(await page.evaluate(()=>JSON.stringify(window.__rh.game.performanceLab.timeline.clip.frames.map(f=>f.ball))===window.beforeBall),true);
 await page.locator('[data-lab-action=close]').click();assert.equal(await page.evaluate(()=>window.__rh.game.performanceLab.active),false);assert.deepEqual(report.errors,[]);report.passed=true;
}finally{if(page){const video=page.video();await page.close();await video.saveAs(out+'/replay.webm');fs.unlinkSync(await video.path());}await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
