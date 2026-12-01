import assert from 'node:assert/strict';import fs from 'node:fs';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [base,out,engine='chromium']=process.argv.slice(2);assert(base&&out);fs.mkdirSync(out,{recursive:true});
const b=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{...browserOptions,args:['--use-angle=metal']}),report={engine,fixture:'Presentation states on the paused live court; gameplay separately tested',errors:[],states:[]};
try{
 for(const [width,height,mobile] of engine==='webkit'?[[402,874,true],[874,402,true],[320,568,true]]:[[1440,900,false],[640,240,false]]){
  const context=await b.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'}),p=await context.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>report.errors.push(e.message));
  await p.goto(base+'?debug');await p.waitForFunction(()=>window.__rh?.ready);await p.getByText('Arjan',{exact:true}).click();await p.locator('.arrival-play').click();await p.locator('.championshipHud[data-phase=serving]').waitFor();
  await p.addStyleTag({content:'.championshipHud:not(#feedback-fixture){display:none!important}'});
  for(const state of ['neutral','building','full','locked','lob','paused','serve']){
   const details=await p.evaluate(state=>{
    const g=window.__rh.game,m=g.interactiveMatch,i=g.matchInput,h=g.championshipHud;g.clock.paused=true;i.reset();i.setEnabled(true);m.pending=null;m.rallyLength=4;m.receiver='player';
    document.getElementById('feedback-fixture')?.remove();
    if(!['neutral','serve'].includes(state)){i.setTouchMovement(1,0);i.update(state==='building'?.225:.5);}
    if(['locked','lob'].includes(state)){i.queueSwing(state==='lob'?'lob':'drive');i.setTouchMovement(-1,0);}
    const control=m.shotControl(),snapshot={...g.championship.snapshot(),phase:state==='serve'?'serving':'rally',server:'player'};
    h.render(snapshot,'Arjan','Leo','none',true,state==='paused',false,false,undefined,control);
    const clone=h.root.cloneNode(true);clone.id='feedback-fixture';document.body.append(clone);
    const panel=clone.querySelector('.championshipShotControl');return {state,hidden:panel.hidden,text:panel.textContent,amount:panel.querySelector('meter').value,locked:panel.dataset.locked};
   },state);
   if(['paused','serve'].includes(state))assert(details.hidden);else{
    assert(!details.hidden);if(state==='locked'){assert(details.text.includes('Right drive'));assert(details.text.includes('Locked in'));}if(state==='lob')assert(details.text.includes('Lob'));
    const panel=p.locator('#feedback-fixture .championshipShotControl'),r=await panel.boundingBox();assert(r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,'Feedback remains within viewport');
    for(const selector of ['.championshipSwing','.championshipLob','.championshipTouchPad','.championshipPause','.championshipScore','.championshipControlsHint']){
     const item=p.locator('#feedback-fixture '+selector);if(await item.isVisible()){const a=await item.boundingBox();assert(!(r.x<a.x+a.width&&r.x+r.width>a.x&&r.y<a.y+a.height&&r.y+r.height>a.y),'Feedback overlaps '+selector);}
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   if(['building','locked'].includes(state))await p.screenshot({path:out+`/${width}-${state}.png`});report.states.push({width,height,mobile,...details});
  }
  await context.close();
 }
 assert.deepEqual(report.errors,[]);report.passed=true;
}finally{await b.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify({engine,states:report.states.length,passed:report.passed,errors:report.errors}));
