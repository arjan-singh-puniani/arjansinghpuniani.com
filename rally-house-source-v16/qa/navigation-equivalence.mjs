import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {Navigation} from '../dist/world/Navigation.js';
import {World} from '../dist/world/World.js';
import {Vec3} from '../dist/rendering/Math3D.js';
const [baseline,out]=process.argv.slice(2);
const {Navigation:Before}=await import(pathToFileURL(`${baseline}/world/Navigation.js`));
const obstacles=[...new World().nav.obstacles,{x:5,z:6,w:.04,d:2,rotation:.6},{x:-4,z:-5,w:1,d:1,radius:.6}];
const old=new Before(obstacles),next=new Navigation(obstacles);
let seed=73;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const pairs=Array.from({length:120},()=>[new Vec3(random()*26-13,0,random()*20-10),new Vec3(random()*26-13,0,random()*20-10)]);
for(const [a,b] of pairs)for(const padding of [0,.15,.22,.38])assert.equal(next.clearSegment(a,b,padding),old.clearSegment(a,b,padding),'Segment clearance changed');
for(const reserved of [false,true]){old.courtReserved=next.courtReserved=()=>reserved;for(const [a,b] of pairs)assert.deepEqual(next.clubPath(a,b).map(p=>[p.x,p.z]),old.clubPath(a,b).map(p=>[p.x,p.z]),'Walking route changed');}
old.courtReserved=next.courtReserved=()=>false;
const measure=nav=>{const t=performance.now();for(const [a,b] of pairs)nav.path(a,b);return performance.now()-t;};
const times={before:[],after:[]};
for(let i=0;i<8;i++){for(const which of i%2?['after','before']:['before','after'])times[which].push(measure(which==='before'?old:next));}
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
const report={segments:480,identicalRoutes:240,routeBatch:120,medianBeforeMs:median(times.before),medianAfterMs:median(times.after),times};
fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
