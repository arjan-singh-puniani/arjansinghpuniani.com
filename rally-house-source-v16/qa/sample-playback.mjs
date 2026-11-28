import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,browserOptions} from './runtime.mjs';
const [base='http://127.0.0.1:18135/',out='evidence/directional-hold-20261128/listening-playback.json']=process.argv.slice(2);
const folder='evidence/directional-hold-20261128/',url=new URL(folder+'listen-before-drive-clean-4.wav',base);
const full=await fetch(url),data=new Uint8Array(await full.arrayBuffer());assert.equal(full.status,200);assert.equal(Number(full.headers.get('content-length')),data.length);
for(const [range,status,start,end] of [['bytes=0-15',206,0,16],['bytes=16-',206,16,data.length],['bytes=-12',206,data.length-12,data.length],['bytes=99999999-',416],['bytes=4-1',416],['bytes=oops',416]]){
 const r=await fetch(url,{headers:{Range:range}});assert.equal(r.status,status,range);
 if(status===206){assert.deepEqual(new Uint8Array(await r.arrayBuffer()),data.slice(start,end));assert.equal(r.headers.get('content-range'),`bytes ${start}-${end-1}/${data.length}`);}
}
const head=await fetch(url,{method:'HEAD'});assert.equal(Number(head.headers.get('content-length')),data.length);assert.equal((await head.arrayBuffer()).byteLength,0);
const rows=[];
for(const [engine,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch(engine==='chromium'?browserOptions:{headless:true});
 try{
  const p=await b.newPage();p.setDefaultTimeout(10000);await p.goto(new URL(folder+'comparison.html',base).href);
  for(const index of [0,1]){
   await p.locator('.listen').nth(index).click();await p.waitForFunction(i=>document.querySelectorAll('audio')[i].currentTime>.1,index,{timeout:10000});
   const row=await p.locator('audio').nth(index).evaluate(a=>({duration:a.duration,time:a.currentTime,error:a.error?.message??null}));assert(row.duration>2&&row.error===null);rows.push({engine,index,...row});
  }
  assert(await p.locator('audio').first().evaluate(a=>a.paused),'Comparison samples never overlap');
 }finally{await b.close();}
}
fs.writeFileSync(out,JSON.stringify({ranges:'PASS',playback:rows},null,2));console.log(JSON.stringify(rows));
