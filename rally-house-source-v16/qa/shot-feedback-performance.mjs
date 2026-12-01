import assert from 'node:assert/strict';
import fs from 'node:fs';
import {webkit} from './runtime.mjs';
const [base,out]=process.argv.slice(2);assert(base&&out);
const browser=await webkit.launch({headless:true}),errors=[];
try{
 const page=await browser.newPage({viewport:{width:402,height:874},isMobile:true,hasTouch:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?debug');await page.waitForFunction(()=>window.__rh?.ready);
 await page.getByText('Arjan',{exact:true}).click();await page.locator('.arrival-play').click();await page.locator('.championshipHud[data-phase=serving]').waitFor();
 await page.evaluate(()=>{
  const g=window.__rh.game,m=g.interactiveMatch;g.settings.visuals='detail';window.readControl=m.shotControl.bind(m);window.contacts=0;
  const contact=m.callbacks.onRallyContact;m.callbacks.onRallyContact=(...args)=>{window.contacts++;contact?.(...args);};
  g.matchInput.queueSwing();window.playLoop=setInterval(()=>{
   if(m.playerCue()==='swing'||g.championship.phase==='serving'&&g.championship.snapshot().server==='player'&&m.playerCue()!=='serving')g.matchInput.queueSwing(m.rallyLength%3===0?'lob':'drive');
   const gap=m.receiver==='player'&&m.ball.active?m.ball.position.x-g.player.position.x:0;g.matchInput.setTouchMovement(Math.abs(gap)>.35?Math.sign(gap):0,0);
  },70);
 });
 await page.waitForTimeout(10000);
 const samples=[];
 // Same live session and fixed resolution isolate the new readout from reload/adaptive-resolution variance.
 for(const enabled of [false,true,true,false,false,true]){
  await page.evaluate(enabled=>{window.__rh.game.interactiveMatch.shotControl=enabled?window.readControl:()=>null;},enabled);
  await page.waitForTimeout(1000);
  samples.push({enabled,...await page.evaluate(async()=>{
   const frames=[],start=performance.now(),contacts=window.contacts;let previous=start;
   await new Promise(resolve=>{function tick(t){frames.push(t-previous);previous=t;t-start<10000?requestAnimationFrame(tick):resolve();}requestAnimationFrame(tick);});
   frames.shift();frames.sort((a,b)=>a-b);return {frames:frames.length,p50:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)],over50:frames.filter(x=>x>50).length,contacts:window.contacts-contacts,renderScale:window.__rh.game.renderer.renderScale};
  })});
  console.log(JSON.stringify(samples.at(-1)));
 }
 assert.deepEqual(errors,[]);assert(samples.every(s=>s.contacts>0&&s.renderScale===1));
 fs.writeFileSync(out,JSON.stringify({environment:'WebKit on Mac; touch viewport emulation, fixed resolution, same-session readout on/off; not physical iPhone',samples,errors},null,2));
}finally{await browser.close();}
