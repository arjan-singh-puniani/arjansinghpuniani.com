import {enterClub} from './enter-club.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,browserOptions} from './runtime.mjs';
const out=process.env.QA_OUT??'qa/arcade-feel';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({...browserOptions,args:['--use-angle=metal']});const results=[];
try{
 for(const avatar of ['Taylor','Arjan'])for(const touch of [false,true]){
  const context=await b.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:800},hasTouch:touch,...(process.env.QA_VIDEO?{recordVideo:{dir:out+'/raw',size:touch?{width:844,height:390}:{width:1280,height:800}}}:{})}),page=await context.newPage(),errors=[];page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(`${process.env.QA_BASE_URL??'http://127.0.0.1:8078'}/?debug`);await page.waitForFunction(()=>window.__rh?.ready);await enterClub(page,avatar);await page.locator('#loading').waitFor({state:'hidden'});
  await page.evaluate(()=>{const g=window.__rh.game;g.clock.paused=true;g.camera.frameAcademy();g.settings.reducedMotion=true;for(const a of [...g.activities.active])g.cancelActivity(a);g.openCharacter(g.characters.find(c=>c.id==='leo'));});
  await page.waitForTimeout(200);await page.evaluate(()=>window.__rh.game.settings.reducedMotion=false);await page.getByText('Challenge to Match',{exact:true}).click();await page.waitForFunction(()=>window.__rh.game.championship.phase==='serving',null,{timeout:60000});
  await page.waitForFunction(()=>{const w=window.__rh.game.world;return w.meshes.filter(m=>m.id==='court-pendant').every(m=>(w.fixtureVisibility.get(m)??1)<.001);});
  await page.evaluate(()=>{
   const g=window.__rh.game,m=g.interactiveMatch,callback=m.callbacks.onRallyContact;
   window.footwork={movingFrames:0,steppingFrames:0,anchors:0,maxShoeDrift:0};
   const original=g.updateFixed.bind(g);let last=null;
   g.updateFixed=dt=>{original(dt);const c=g.player,state=c.state;
    if(state==='swingForehand'||state==='swingBackhand'){
     const k=c.debugKinematics(),current={root:{...c.position},state,feet:[k.leftFoot,k.rightFoot],planted:[k.leftFootPlanted,k.rightFootPlanted]};
     if(last?.state===state&&Math.hypot(c.position.x-last.root.x,c.position.z-last.root.z)>1e-6){
      window.footwork.movingFrames++;if(c.strokeStepping)window.footwork.steppingFrames++;
      for(let i=0;i<2;i++)if(current.planted[i]&&last.planted[i]){window.footwork.anchors++;const a=current.feet[i],b=last.feet[i];window.footwork.maxShoeDrift=Math.max(window.footwork.maxShoeDrift,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));}
     }last=current;
    }else last=null;
   };
   window.arcadeContacts=[];m.callbacks.onRallyContact=(side,quality)=>{window.arcadeContacts.push({side,quality,frame:performance.now(),gap:m.lastContact?Math.hypot(m.lastContact.x-m.pending.hitter.racketContactFrame().center.x,m.lastContact.z-m.pending.hitter.racketContactFrame().center.z):0});callback?.(side,quality);};
  });
  const start=await page.evaluate(()=>window.__rh.game.player.position.x);
  const move=async(direction,ms)=>{
   if(touch){const box=await page.locator('.championshipTouchPad').boundingBox(),cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:11,x:box.x+box.width*(direction>0?.95:.05),y:box.y+box.height*.5}]});await page.waitForTimeout(ms);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
   else {const key=direction>0?'d':'a';await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);}
  };
  await move(1,250);
  const movement=await page.evaluate(start=>window.__rh.game.player.position.x-start,start);assert(movement>1.1,'Real input is responsive');
  if(touch)await page.locator('.championshipSwing').tap();else await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.arcadeContacts.length>=1);
  for(let i=0;i<3;i++){
   // Intentionally press well before the conventional animation contact lead.
   await page.waitForFunction(()=>{const m=window.__rh.game.interactiveMatch;if(!m?.ball.active||m.receiver!=='player'||m.pending)return false;const t=m.timeToStrikePlane(window.__rh.game.player);return t>.68&&t<.95;});
   const before=await page.evaluate(()=>window.arcadeContacts.filter(c=>c.side==='player').length);
   if(touch)await page.locator('.championshipSwing').tap();else await page.keyboard.press('Space');
   await page.waitForFunction(()=>['swingForehand','swingBackhand'].includes(window.__rh.game.player.state));
   await move(i%2?1:-1,130);
   if(i===0)await page.screenshot({path:`${out}/${avatar.toLowerCase()}-${touch?'touch':'desktop'}-moving.png`});
   await page.waitForFunction(n=>window.arcadeContacts.filter(c=>c.side==='player').length>n,before);
  }
  await page.screenshot({path:`${out}/${avatar.toLowerCase()}-${touch?'touch':'desktop'}-rally.png`});
  const contacts=await page.evaluate(()=>window.arcadeContacts);assert(contacts.filter(c=>c.side==='player').every(c=>c.quality!=='frame'&&c.gap<.12));
  const fixtureOpacity=await page.evaluate(()=>{const w=window.__rh.game.world;return Math.max(...w.meshes.filter(m=>m.id==='court-pendant').map(m=>w.fixtureVisibility.get(m)??1));});assert(fixtureOpacity<.001,'Hanging lights cannot cover the active court');
  const footwork=await page.evaluate(()=>window.footwork);assert(footwork.movingFrames>5);assert.equal(footwork.steppingFrames,footwork.movingFrames,'Every moving adult groundstroke uses court steps');assert(footwork.anchors>0,'Moving shots retain planted support frames');assert(footwork.maxShoeDrift<1e-6,'The visible planted shoes do not skate');
  const active=await page.locator('.spatial-layer').isVisible();assert.equal(active,false);
  await page.locator('.championshipExit').click();await page.waitForFunction(()=>!window.__rh.game.championship.active);assert(await page.locator('.spatial-layer').isVisible());
  const restored=await page.evaluate(()=>({speed:window.__rh.game.player.getCourtSpeedScale(),competitor:window.__rh.game.player.matchCompetitor}));assert.equal(restored.speed,1);assert.equal(restored.competitor,false);assert.deepEqual(errors,[]);
  results.push({avatar,touch,movement,fixtureOpacity,footwork,contacts,restored,errors});console.log(avatar,touch?'Touch rally PASS':'Keyboard rally PASS',movement,contacts.length,footwork);const video=page.video();await context.close();if(video)await video.saveAs(`${out}/${avatar.toLowerCase()}-${touch?'touch':'desktop'}.webm`);
 }
 fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));
}finally{await b.close()}
