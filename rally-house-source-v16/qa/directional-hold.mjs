import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [base,out,engine='chromium']=process.argv.slice(2);assert(base&&out);fs.mkdirSync(out,{recursive:true});
const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{...browserOptions,args:['--use-angle=metal']});
const report={engine,fixture:'Controlled incoming ball; real browser keyboard holds and live contact pipeline',shots:[],errors:[]};
try{
 const page=await browser.newPage({viewport:engine==='webkit'?{width:402,height:874}:{width:1440,height:900}});
 page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(20000);
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.goto(base+'?debug');await page.waitForFunction(()=>window.__rh?.ready);await page.getByText('Arjan',{exact:true}).click();await page.locator('.arrival-play').click();await page.locator('.championshipHud[data-phase=serving]').waitFor({timeout:20000});
 for(const [name,hold] of [['tap',50],['hold',550]]){
  await page.evaluate(()=>{
   const g=window.__rh.game,m=g.interactiveMatch;g.matchInput.reset();g.matchInput.setEnabled(true);g.clock.paused=false;g.championship.phase='serving';m.startPoint('player');g.player.position.set(1,0,6.65);m.opponent.position.set(1,0,-6.65);m.shotSequence=0;window.shapedContact=null;
   if(!m.originalHit)m.originalHit=m.callbacks.onHit;
   m.callbacks.onHit=(...args)=>{const p=m.pending;window.shapedContact={topspin:p.topspin,target:{...p.target},quality:p.quality,gap:m.stagedBall(p).clone().sub(p.hitter.racketContactFrame().center).len()};m.originalHit?.(...args);};
  });
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(hold);
  await page.evaluate(()=>{const g=window.__rh.game,m=g.interactiveMatch;g.championship.phase='rally';m.receiver='player';m.flightHitter='opponent';m.rallyLength=8;m.firstBounceSeen=true;m.ball.active=true;m.ball.bounces=1;m.ball.position.set(g.player.position.x,1.1,g.player.position.z-1.75);m.ball.velocity.set(0,2,6);});
  await page.keyboard.press('Space');await page.keyboard.up('ArrowRight');
  await page.waitForFunction(()=>window.shapedContact,{timeout:5000});
  const shot=await page.evaluate(()=>window.shapedContact);assert(shot.gap<.12);report.shots.push({name,...shot});
  await page.screenshot({path:out+'/'+name+'.png'});
 }
 assert(report.shots[1].topspin>report.shots[0].topspin+.3);assert(report.shots[1].target.x>report.shots[0].target.x);assert.deepEqual(report.errors,[]);report.passed=true;
}catch(e){report.failure=e.message;throw e;}finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report));
