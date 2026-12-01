import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,browserOptions} from './runtime.mjs';
const [base,out,label='after',motion='normal']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({...browserOptions,args:['--use-angle=metal']});let page;
try{
 page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:motion==='reduced'?'reduce':'no-preference',recordVideo:{dir:out+'/raw',size:{width:1280,height:800}}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(process.env.QA_BASELINE_RENDERER)await page.route('**/dist/rendering/Renderer.js',r=>r.fulfill({path:process.env.QA_BASELINE_RENDERER,contentType:'text/javascript'}));
 if(process.env.QA_BASELINE_GAME)await page.route('**/dist/Game.js',r=>r.fulfill({path:process.env.QA_BASELINE_GAME,contentType:'text/javascript'}));
 await page.goto(base+'?debug');await page.waitForFunction(()=>window.__rh?.ready);await page.getByText('Arjan',{exact:true}).click();await page.locator('[data-arrival-action=explore]').click();
 await page.evaluate(motion=>{const g=window.__rh.game;g.settings.reducedMotion=motion==='reduced';g.camera.focus(-6,-3,21,.8);g.player.goTo({x:-9,y:0,z:3.5},'idle');},motion);await page.waitForTimeout(1500);
 const started=Date.now();await page.screenshot({path:out+'/start.png'});
 await page.waitForTimeout(1500);
 // Exercise real camera input as well as walking; this was part of the user's complaint.
 await page.keyboard.down('Shift');await page.mouse.move(640,340);await page.mouse.down();
 for(let i=1;i<=35;i++){await page.mouse.move(640-i*4,340);await page.waitForTimeout(20);}
 await page.mouse.up();await page.keyboard.up('Shift');await page.waitForTimeout(1300);await page.evaluate(()=>{const g=window.__rh.game;g.player.goTo({x:-9,y:0,z:-4.5},'idle');});
 await page.waitForTimeout(6500);await page.screenshot({path:out+'/finish.png'});
 assert.equal(await page.evaluate(()=>window.__rh.game.renderer.gl.getError()),0);
 if(motion==='reduced')assert(await page.evaluate(()=>window.__rh.game.camera.settled),'Reduced-motion camera settles after the drag');
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/report.json',JSON.stringify({label,motion,errors,elapsedMs:Date.now()-started,scenario:'Existing navigation: entrance → reception → café, autonomous NPCs, matched camera target and Shift-drag orbit. Playwright video is for motion review, not an FPS measurement.'},null,2));
}finally{if(page){const video=page.video();await page.close();await video.saveAs(out+'/play.webm');fs.unlinkSync(await video.path());}await browser.close();}
