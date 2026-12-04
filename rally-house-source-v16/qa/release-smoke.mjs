import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,browserOptions} from './runtime.mjs';
const [base,out]=process.argv.slice(2);assert(base&&out);fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({...browserOptions,args:['--use-angle=metal']}),report={base,views:[],errors:[],http:[]};
try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:402,height:874}:{width:1280,height:900},hasTouch:mobile,isMobile:mobile}),page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)report.http.push({status:r.status(),url:r.url()});});
  await page.goto(new URL('/playground/rally-house',base).href);
  await page.getByRole('link',{name:'Play Rally House ↗',exact:true}).click();
  if(mobile)await page.waitForURL('**/rally-house/index.html');
  else await page.locator('iframe[title="Play Rally House"]').waitFor();
  const game=mobile?page:page.frameLocator('iframe[title="Play Rally House"]');
  await game.locator('.arrival-play').waitFor();await game.locator('.arrival-avatar[data-avatar="arjan"]').click();await game.locator('.arrival-play').click();
  await game.locator('.championshipHud[data-phase="serving"]').waitFor({timeout:60000});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);
  if(mobile){const swing=game.getByRole('button',{name:'Swing racket',exact:true});assert(await swing.isVisible());const bounds=await swing.boundingBox();assert(bounds.width>=44&&bounds.height>=44);report.touchSwingSize=bounds;}
  await page.screenshot({path:out+(mobile?'/phone.png':'/desktop.png')});
  report.views.push({mobile,url:page.url(),serving:true,overflow});await context.close();
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.http,[]);report.passed=true;
}finally{await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
