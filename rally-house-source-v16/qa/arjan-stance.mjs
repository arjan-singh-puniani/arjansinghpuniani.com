import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,browserOptions} from './runtime.mjs';

const [out,motion='normal']=process.argv.slice(2);assert(out);fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({...browserOptions,args:['--use-angle=metal']});
const report={motion,errors:[],frames:[],method:'Production Character and Renderer; fixed diagnostic camera, 60 Hz pose samples, followed by real-time idle → walk → stop.'};
try{
 const context=await browser.newContext({viewport:{width:800,height:900},reducedMotion:motion==='reduced'?'reduce':'no-preference',recordVideo:{dir:out,size:{width:800,height:900}}});
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));
 if(process.env.QA_BASELINE_DIR)for(const name of ['entities/Character.js','animation/TaylorBody.js'])await page.route(`**/dist/${name}`,route=>route.fulfill({path:`${process.env.QA_BASELINE_DIR}/${name.split('/').at(-1)}`,contentType:'text/javascript'}));
 await page.goto('http://127.0.0.1:18135/?debug');await page.waitForFunction(()=>window.__rh?.ready);
 await page.evaluate(async motion=>{
  const [{Character},{playerSpec},{Navigation},{Vec3}]=await Promise.all([import('/dist/entities/Character.js'),import('/dist/content/PlayerAvatars.js'),import('/dist/world/Navigation.js'),import('/dist/rendering/Math3D.js')]);
  const g=window.__rh.game;g.clock.paused=true;g.settings.reducedMotion=motion==='reduced';g.settings.visuals='detail';g.renderer.renderScale=1;
  const style=document.createElement('style');style.textContent='#app *:not(canvas){display:none!important}';document.head.append(style);
  let c,previous=0,start=0,walked=false;const reset=()=>{c=new Character(playerSpec('arjan'),new Vec3(),new Navigation([]),{});c.racketStowed=true;};reset();
  const camera=g.camera;camera.autoFrame=false;camera.aspect=g.renderer.resize();camera.target.set(0,1.25,0);camera.distance=4.9;camera.azimuth=.35;camera.elevation=.04;camera.pin();camera.update(0);
  const stage=[{kind:'roundBox',position:new Vec3(0,-.06,0),scale:new Vec3(8,.10,8),color:'#ded6bd',material:'stone'}];
  window.__stance={sample(time,angle){start=0;reset();for(let i=0;i<Math.round(time*60);i++)c.update(1/60);camera.azimuth=angle;camera.pin();camera.update(0);g.render();const p=c.analysisPose();return {time,angle,rest:p.handRestWeight,feet:Vec3.sub(p.footR,p.footL).len(),gl:g.renderer.gl.getError()};},play(){reset();start=previous=performance.now();walked=false;camera.target.x=.7;camera.distance=7;camera.azimuth=.35;camera.pin();camera.update(0);}};
  g.render=()=>{if(start){const now=performance.now(),dt=Math.min((now-previous)/1000,.05);previous=now;if(!walked&&now-start>11000){c.goTo(new Vec3(1.4,0,0));walked=true;}c.update(dt);}g.renderer.render([...stage,...c.meshes()],camera.viewProjection(),g.world.lighting(780,0),camera.position);};
 },motion);
 for(const [name,time,angle] of [['hips-front',3,0],['hips-quarter',3,.55],['transition',7.2,.35],['relaxed-front',11,0],['relaxed-quarter',11,.55],['relaxed-side',11,1.5]]){
  const data=await page.evaluate(([time,angle])=>window.__stance.sample(time,angle),[time,angle]);assert.equal(data.gl,0);await page.screenshot({path:`${out}/${name}.png`});report.frames.push({name,...data});
 }
 await page.evaluate(()=>window.__stance.play());await page.waitForTimeout(16500);await page.screenshot({path:`${out}/stopped.png`});
 assert.deepEqual(report.errors,[]);await context.close();await page.video().saveAs(`${out}/play.webm`);
}finally{await browser.close();fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report));
