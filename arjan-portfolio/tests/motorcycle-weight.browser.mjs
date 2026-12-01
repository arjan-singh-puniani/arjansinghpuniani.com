import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
import {visibleSurface} from "./motorcycle-browser-utils.mjs";
const base=process.env.MOTORCYCLE_URL||"http://127.0.0.1:3232",out=process.env.QA_OUT||"/tmp/motorcycle-weight-qa";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:false,args:["--use-angle=metal","--enable-gpu","--ignore-gpu-blocklist"]});
const results=[];
try {
 for(const [width,height] of [[1440,1000],[390,844]]) {
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<500,recordVideo:{dir:out+"/video",size:{width,height}}});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/motorcycle-mechanism-lab/index.html",{waitUntil:"domcontentloaded"});await page.locator('#scene[data-ready="true"]').waitFor({timeout:60000});
  await page.locator(".scene-toolbar").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
  await page.locator('[data-mode="pull"]').click();
  const surface=await visibleSurface(page,"fork",60,true);assert.ok(surface,"Upper fork must expose a grabbable surface");
  const before=await page.evaluate(()=>window.motorcycleLab.parts.get("fork").group.getWorldQuaternion(window.motorcycleLab.camera.quaternion.clone()).toArray());
  const target={x:surface.x-(width<500?45:95),y:surface.y-45};
  let cdp;
  if(width<500){cdp=await context.newCDPSession(page);await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[surface]});}
  else{await page.mouse.move(surface.x,surface.y);await page.mouse.down();}
  for(let step=1;step<=20;step++){
   const point={x:surface.x+(target.x-surface.x)*step/20,y:surface.y+(target.y-surface.y)*step/20};
   if(cdp)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[point]});else await page.mouse.move(point.x,point.y);
   await page.waitForTimeout(30);
  }
  await page.waitForTimeout(500);
  const grip=await page.evaluate(()=>{
   const lab=window.motorcycleLab,entry=lab.dynamics.entries.get("fork"),points=lab.dynamics.grabPoints();
   return {released:lab.parts.get("fork").released,mass:entry?.body.mass,lag:points?Math.hypot(...points.anchor.map((x,i)=>x-points.target[i])):0,quaternion:lab.parts.get("fork").group.getWorldQuaternion(lab.camera.quaternion.clone()).toArray(),childParent:lab.parts.get("front-wheel").group.parent.name,finite:entry?.body.position.toArray().every(Number.isFinite)};
  });
  assert.ok(grip.released&&grip.finite);assert.ok(grip.mass>10);assert.ok(grip.lag>.005,"A weighted grab must not teleport its contact point to the pointer");assert.equal(grip.childParent,"fork");assert.ok(grip.quaternion.some((value,i)=>Math.abs(value-before[i])>.005),"An off-centre grab must rotate the connected island");
  await page.screenshot({path:`${out}/${width}-weighted-grab.png`});
  if(cdp){await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();}else await page.mouse.up();
  await page.waitForFunction(()=>!window.motorcycleLab.parts.get("fork").moving,null,{timeout:10000});
  await page.locator("#fit-view").click();await page.waitForTimeout(250);
  const settled=await page.evaluate(()=>{
   const lab=window.motorcycleLab,body=lab.dynamics.entries.get("fork").body;
   return {quaternion:lab.parts.get("fork").group.quaternion.toArray(),velocity:body.velocity.length(),angularVelocity:body.angularVelocity.length(),sleeping:body.sleepState===2,contactCount:lab.dynamics.world.contacts.length};
  });
  assert.ok(settled.sleeping);assert.ok(settled.velocity<.07&&settled.angularVelocity<.07);
  await page.screenshot({path:`${out}/${width}-settled.png`});
  assert.deepEqual(errors,[]);await page.waitForTimeout(500);
  const video=page.video();await context.close();await video.saveAs(`${out}/${width}-weighted-grab.webm`);
  results.push({width,height,mouse:width>=500,touch:width<500,grip,settled,errors});
 }
}finally{await browser.close();}
await writeFile(out+"/results.json",JSON.stringify({base,checkedAt:new Date().toISOString(),results},null,2));console.log(JSON.stringify(results,null,2));
