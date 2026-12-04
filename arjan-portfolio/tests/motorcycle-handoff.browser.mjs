import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium,webkit} from "playwright";
import AxeBuilder from "@axe-core/playwright";

const base=process.env.MOTORCYCLE_URL||"http://127.0.0.1:3227";
const out=process.env.QA_OUT||"/tmp/motorcycle-handoff-qa";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:false,args:process.platform==="darwin"?["--use-angle=metal","--enable-gpu","--ignore-gpu-blocklist"]:["--enable-gpu"]});
const results=[];
try {
  for(const [width,height] of [[1440,1000],[1024,768],[390,844],[320,740]]) {
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<500,reducedMotion:width<500?"reduce":"no-preference",permissions:["clipboard-read","clipboard-write"]});
    const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
    assert.equal((await page.goto(base+"/work/motorsport-neurotrauma-toolkit",{waitUntil:"domcontentloaded",timeout:90000})).status(),200);
    const frame=page.frameLocator('iframe[title="Interactive motorcycle deformation and fictional medical handoff"]');
    await frame.locator('#scene[data-ready="true"]').waitFor({timeout:60000});
    assert.equal(await page.locator('#case input[type="radio"]').count(),0);
    const box=await page.locator("iframe[title*=motorcycle]").boundingBox();assert.ok(box.y<440,`Motorcycle begins too low at ${width}`);
    await page.screenshot({path:`${out}/${width}-opening.png`});
    const act=frame.locator("#try-contact");if(width<500)await act.tap();else {await act.focus();await page.keyboard.press("Enter");}
    await frame.locator('#scene[data-settled="true"]').waitFor();
    const shape=await frame.locator("body").evaluate(()=>{
      const lab=window.motorcycleLab;
      const fork=lab.parts.get("fork"),wheel=lab.parts.get("front-wheel"),engine=lab.parts.get("engine");
      let top=0,bottom=0,engineChange=0,nearMount=Infinity,mountDisplacement=0;
      for(const mesh of fork.meshes)for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
        const original=mesh.userData.original,offset=i*3;
        const distance=Math.hypot(...[0,1,2].map(j=>mesh.geometry.attributes.position.array[offset+j]-original[offset+j]));
        if(original[offset+1]>fork.bounds.max.y-.001)top=Math.max(top,distance);
        bottom=Math.max(bottom,distance);
        const mountDistance=Math.abs(original[offset+1]-wheel.base.y);
        if(mountDistance<nearMount){nearMount=mountDistance;mountDisplacement=distance;}
      }
      for(const mesh of engine.meshes)for(let i=0;i<mesh.userData.original.length;i++)engineChange=Math.max(engineChange,Math.abs(mesh.geometry.attributes.position.array[i]-mesh.userData.original[i]));
      return {top,bottom,engineChange,mountDisplacement,wheelMoved:wheel.responseOffset.length(),wheelEdited:wheel.editedSurfaces,forkEdited:fork.editedSurfaces,finite:[...lab.parts.values()].every(p=>p.meshes.every(m=>m.geometry.attributes.position.array.every(Number.isFinite)))};
    });
    assert.ok(shape.top<.00001,"The held top of the fork must stay fixed");assert.ok(shape.bottom>.08);assert.ok(shape.wheelMoved>.02);assert.ok(Math.abs(shape.mountDisplacement-shape.wheelMoved)<.015,"The wheel must follow deformation at the fork attachment level");assert.equal(shape.engineChange,0);assert.ok(shape.wheelEdited>0&&shape.forkEdited>0&&shape.finite);
    assert.match(await frame.locator("#live-observations").innerText(),/Front fork/);
    const comparisonBefore=await frame.locator("body").evaluate(()=>{
      const lab=window.motorcycleLab;
      return {camera:lab.camera.position.toArray(),target:lab.orbit.target.toArray(),wheel:[...lab.parts.get("front-wheel").meshes[0].geometry.attributes.position.array],actions:lab.actions.length};
    });
    await frame.locator("#compare-original").click();
    assert.equal(await frame.locator("#capture-quick").isDisabled(),true,"The original reference must not be captured as edited geometry");
    assert.equal(await frame.locator("body").evaluate(()=>window.motorcycleLab.referenceBike.visible),true);
    assert.match(await frame.locator("#scene-caption").innerText(),/Original reconstruction/);
    await page.screenshot({path:`${out}/${width}-comparison.png`});
    await frame.locator("#compare-original").click();
    assert.deepEqual(await frame.locator("body").evaluate(()=>{
      const lab=window.motorcycleLab;
      return {camera:lab.camera.position.toArray(),target:lab.orbit.target.toArray(),wheel:[...lab.parts.get("front-wheel").meshes[0].geometry.attributes.position.array],actions:lab.actions.length};
    }),comparisonBefore,"Comparison must preserve the camera, edit geometry and action record");
    await page.locator("#case").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await page.screenshot({path:`${out}/${width}-contact.png`});
    if(width<500)await frame.locator("#capture-quick").tap();else await frame.locator("#capture-quick").click();
    await frame.locator("#capture-image").evaluate(img=>img.decode());
    assert.equal(await frame.locator("body").evaluate(()=>document.activeElement.id),"handoff-paper","Capture must move keyboard focus to its artifact");
    await page.screenshot({path:`${out}/${width}-capture.png`});
    assert.match(await frame.locator("#capture-time").innerText(),/Not an incident clock/);
    assert.match(await frame.locator("#captured-observations").innerText(),/wheel surfaces locally flattened/);
    assert.match(await frame.locator("#rider-observation").innerText(),/Not supplied/);
    await frame.locator("#rider-report").check();
    const rider=await frame.locator("#rider-observation").innerText();assert.match(rider,/Fictional rider reports headache and dizziness/);
    await frame.locator("#copy-handoff").click();
    const copied=await page.evaluate(()=>navigator.clipboard.readText());
    assert.match(copied,/VIRTUAL SCENE/);assert.match(copied,/not an incident time/);assert.match(copied,/acceptance are not supplied/);assert.match(copied,/Jacobdesigns/);assert.doesNotMatch(copied,/concussion confirmed|days to recover/i);
    await page.screenshot({path:`${out}/${width}-handoff.png`});
    const capturedImage=await frame.locator("#capture-image").getAttribute("src");
    await frame.locator("#dent").fill("45");await frame.locator("#dent").dispatchEvent("change");
    assert.equal(await frame.locator("#copy-handoff").isDisabled(),true);assert.equal(await frame.locator("#print-handoff").isDisabled(),true);
    assert.match(await frame.locator("#handoff-status").innerText(),/Scene changed after this capture/);
    assert.equal(await frame.locator("#capture-image").getAttribute("src"),capturedImage,"A captured view must not silently change");
    assert.equal(await frame.locator("#rider-observation").innerText(),rider,"Deformation must not change the independent rider report");
    await frame.locator("#capture-scene").click();assert.equal(await frame.locator("#copy-handoff").isDisabled(),false);
    await frame.locator("#capture-image").evaluate(img=>img.decode());
    await page.waitForTimeout(250);
    await page.evaluate(()=>window.postMessage({type:"motorcycle-height",height:5000},location.origin));await page.waitForTimeout(100);
    assert.notEqual(await page.locator("iframe[title*=motorcycle]").evaluate(el=>el.style.height),"5000px","Messages from another window must not resize the study");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.ok(await frame.locator("body").evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();
    await writeFile(`${out}/${width}-axe.json`,JSON.stringify(axe.violations,null,2));
    assert.deepEqual(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);
    assert.deepEqual(errors,[]);
    if(width===1440) {
      await frame.locator("body").evaluate(()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw new Error("Denied");}}});});
      await frame.locator("#copy-handoff").click();assert.equal(await frame.locator("#handoff-text").isVisible(),true);assert.match(await frame.locator("#handoff-status").innerText(),/Copy is unavailable/);
      const markerBefore=await frame.locator("body").evaluate(()=>window.motorcycleLab.contactMarker.position.toArray());
      await frame.locator("#part-select").selectOption("fork");
      await frame.locator("#assembly-tools summary").click();await frame.locator("#detach").click();
      await frame.locator("body").evaluate(()=>new Promise((resolve,reject)=>{const deadline=performance.now()+6000;const wait=()=>performance.now()>deadline?reject(new Error("Released fork did not settle")):window.motorcycleLab.parts.get("fork").moving?requestAnimationFrame(wait):resolve();wait();}));
      const markerAfter=await frame.locator("body").evaluate(async()=>{const T=await import("/hospitalsim/vendor/build/three.module.js");const lab=window.motorcycleLab;return {point:lab.contactMarker.position.toArray(),inside:new T.Box3().setFromObject(lab.parts.get("front-wheel").group).expandByScalar(.04).containsPoint(lab.contactMarker.position)};});
      assert.ok(markerAfter.inside,"The contact marker must stay with the deformed wheel when its connected fork is released");
      assert.ok(Math.hypot(...markerBefore.map((value,i)=>value-markerAfter.point[i]))>.1);

    }
    for(const id of ["shrouds","rear-wheel"]) {
      await frame.locator(`[data-contact="${id}"]`).click();
      await frame.locator('#scene[data-settled="true"]').waitFor();
      const study=await frame.locator("body").evaluate((_,id)=>{
        const lab=window.motorcycleLab;
        return {selected:lab.selected.id,edited:lab.parts.get(id).editedSurfaces,front:lab.parts.get("front-wheel").editedSurfaces,rider:document.getElementById("rider-observation").textContent};
      },id);
      assert.equal(study.selected,id);assert.ok(study.edited>0);assert.equal(study.front,0);assert.equal(study.rider,rider);
      assert.equal(await frame.locator("#copy-handoff").isDisabled(),true);
      await page.screenshot({path:`${out}/${width}-${id}.png`});
    }
    results.push({width,height,hardwareWebGL:true,heldRegionFixed:true,connectedWheelFollowsBend:true,rigidEnginePreserved:true,capturedImageAndSource:true,riderReportIndependent:true,staleCaptureBlocked:true,sameCameraComparison:true,threeIndependentContactStudies:true,copy:true,axeViolations:0});
    await context.close();
  }
  const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();
  await page.goto(base+"/motorcycle-mechanism-lab/index.html",{waitUntil:"domcontentloaded"});await page.locator('#scene[data-ready="true"]').waitFor({timeout:60000});
  await page.locator("#try-contact").click();await page.locator('#scene[data-settled="true"]').waitFor();await page.locator("#capture-scene").click();await page.locator("#rider-report").check();await page.locator("#capture-image").evaluate(img=>img.decode());
  await page.emulateMedia({media:"print"});await page.pdf({path:`${out}/motorcycle-captured-handoff.pdf`,preferCSSPageSize:true,printBackground:true});
  await context.close();
} finally {await browser.close();}
const safari=await webkit.launch();
try {
  const page=await safari.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  await page.goto(base+"/work/motorsport-neurotrauma-toolkit",{waitUntil:"domcontentloaded"});
  const frame=page.frameLocator('iframe[title="Interactive motorcycle deformation and fictional medical handoff"]');
  await frame.locator("body").evaluate(()=>new Promise((resolve,reject)=>{const end=performance.now()+60000;const wait=()=>window.motorcycleLab?resolve():document.getElementById("load-status").textContent.includes("unavailable")?resolve():performance.now()>end?reject(new Error("Model load timed out")):setTimeout(wait,100);wait();}));
  const rendered=await frame.locator("#scene").getAttribute("data-ready")==="true";
  if(rendered){await frame.locator("#try-contact").tap();await frame.locator("#capture-quick").tap();assert.match(await frame.locator("#captured-observations").innerText(),/Front fork/);await frame.locator("#rider-report").check();assert.match(await frame.locator("#rider-observation").innerText(),/Fictional rider/);}
  else assert.equal(await frame.locator(".poster").isVisible(),true);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`${out}/webkit-390-handoff.png`});
  results.push({browser:"WebKit",width:390,height:844,touch:true,reducedMotion:true,rendered,usableFallback:!rendered});
} finally {await safari.close();}
await writeFile(`${out}/results.json`,JSON.stringify({base,checkedAt:new Date().toISOString(),results},null,2));console.log(JSON.stringify(results,null,2));
