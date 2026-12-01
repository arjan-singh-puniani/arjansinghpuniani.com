import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,browserOptions} from './runtime.mjs';
const [out,baseline]=process.argv.slice(2),results=[],browser=await chromium.launch({...browserOptions,args:['--use-angle=metal']});
try{for(const label of ['before','after']){
 const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(label==='before')await page.route('**/dist/**/*.js',r=>r.fulfill({path:baseline+'/'+new URL(r.request().url()).pathname.split('/dist/')[1],contentType:'text/javascript'}));
 await page.goto('http://127.0.0.1:18135/?debug');await page.waitForFunction(()=>window.__rh?.ready);await page.getByText('Arjan',{exact:true}).click();await page.locator('.arrival-play').click();await page.locator('.championshipHud[data-phase=serving]').waitFor();
 await page.evaluate(()=>{
  const g=window.__rh.game;window.matchQA={contacts:0,costs:[],frames:[],last:0};
  const contact=g.interactiveMatch.callbacks.onRallyContact;g.interactiveMatch.callbacks.onRallyContact=(...args)=>{window.matchQA.contacts++;contact?.(...args);};
  const record=g.motionRecorder.record.bind(g.motionRecorder);g.motionRecorder.record=(...args)=>{const t=performance.now();record(...args);window.matchQA.costs.push(performance.now()-t);};
  const sample=g.perf.sample.bind(g.perf);g.perf.sample=(v,now)=>{sample(v,now);const q=window.matchQA;if(q.last)q.frames.push(now-q.last);q.last=now;};
  g.matchInput.queueSwing();window.matchPlay=setInterval(()=>{const m=g.interactiveMatch;if(m.playerCue()==='swing'||g.championship.phase==='serving'&&g.championship.snapshot().server==='player'&&m.playerCue()!=='serving')g.matchInput.queueSwing(m.rallyLength%3===0?'lob':'drive');const gap=m.receiver==='player'&&m.ball.active?m.ball.position.x-g.player.position.x:0;g.matchInput.setTouchMovement(Math.abs(gap)>.35?Math.sign(gap):0,0);},70);
 });
 await page.waitForTimeout(2500);await page.evaluate(()=>{window.matchQA.costs=[];window.matchQA.frames=[];window.matchQA.last=0;});await page.waitForTimeout(15000);
 const data=await page.evaluate(()=>{clearInterval(window.matchPlay);const q=window.matchQA,g=window.__rh.game,stats=a=>{a.sort((a,b)=>a-b);return {count:a.length,mean:a.reduce((a,b)=>a+b,0)/a.length,p95:a[Math.floor(a.length*.95)],max:a.at(-1)};};return {contacts:q.contacts,recordMs:stats(q.costs),frameMs:stats(q.frames),over40:q.frames.filter(t=>t>40).length,buffer:g.motionRecorder.clip.frames.length,opponentSamples:g.motionRecorder.clip.frames.filter(f=>f.opponent).length,gl:g.renderer.gl.getError()};});
 assert(data.contacts>=5,'The comparison must contain an actual rally');assert(data.buffer<=360);assert.equal(data.gl,0);assert.deepEqual(errors,[]);if(label==='after')assert(data.opponentSamples>0);
 results.push({label,errors,...data});console.log(JSON.stringify(results.at(-1)));fs.writeFileSync(out,JSON.stringify(results,null,2));await context.close();
}}finally{await browser.close();}
