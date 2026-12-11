import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [out,dist=fileURLToPath(new URL('../dist/',import.meta.url))]=process.argv.slice(2);
const load=name=>import(pathToFileURL(`${dist}/${name}.js`));
const [{Character},{Navigation},{Vec3},{playerSpec}]=await Promise.all(['entities/Character','world/Navigation','rendering/Math3D','content/PlayerAvatars'].map(load));
const current=process.argv[3]===undefined;
const rows=[];
for(const hz of [30,60,120])for(const angle of [0,Math.PI/4,Math.PI/2])for(const moving of [false,true]){
 const point=(x,z)=>new Vec3(x*Math.cos(angle)-z*Math.sin(angle),0,x*Math.sin(angle)+z*Math.cos(angle));
 const nav=new Navigation(),a=new Character(playerSpec('arjan'),point(-2,0),nav,{}),b=new Character(playerSpec('taylor'),point(moving?2:0,0),nav,{});
 const actors=[a,b];a.crowd=b.crowd=actors;a.yaw=a.targetYaw=Math.atan2(Math.cos(angle),Math.sin(angle));
 b.yaw=b.targetYaw=a.yaw+Math.PI;
 const goals=[point(2,0),point(-2,0)];a.goTo(goals[0]);if(moving)b.goTo(goals[1]);
 let searches=0,searchMs=0,minimum=Infinity,stopped=0,elapsed=0,furthest=-2,maxRetreat=0;
 const original=Navigation.prototype.path;
 Navigation.prototype.path=function(...args){const t=performance.now();searches++;try{return original.apply(this,args);}finally{searchMs+=performance.now()-t;}};
 try{for(let i=0;i<hz*15;i++){
  for(const c of actors){const before=c.position.clone(),walking=c.pathIndex<c.path.length;c.update(1/hz);if(walking&&Vec3.sub(c.position,before).len()<1e-7)stopped++;
   minimum=Math.min(minimum,Vec3.sub(a.position,b.position).len());}
  const progress=a.position.x*Math.cos(angle)+a.position.z*Math.sin(angle);furthest=Math.max(furthest,progress);maxRetreat=Math.max(maxRetreat,furthest-progress);
  elapsed=(i+1)/hz;if(Vec3.sub(a.position,goals[0]).len()<.001&&(!moving||Vec3.sub(b.position,goals[1]).len()<.001))break;
 }}finally{Navigation.prototype.path=original;}
 const arrived=Vec3.sub(a.position,goals[0]).len()<.001&&(!moving||Vec3.sub(b.position,goals[1]).len()<.001);
 assert(minimum>=.82-1e-9,'Pedestrian bodies overlap');assert(arrived,'Pedestrian failed to arrive');
 rows.push({hz,angle,moving,elapsed,stoppedSeconds:stopped/hz,searches,searchMs,minimum,maxRetreat,arrived});
}
const report={rows,totalSearches:rows.reduce((n,r)=>n+r.searches,0),totalStoppedSeconds:rows.reduce((n,r)=>n+r.stoppedSeconds,0),totalSearchMs:rows.reduce((n,r)=>n+r.searchMs,0)};
if(current){
 const [{World},{destinations}]=await Promise.all(['world/World','content/content'].map(load));
 const nav=new World().nav;
 for(const x of [-10.15,-9.15,-8.15]){
  assert(nav.isBlocked(x,-4.7),'The café stool seat is a solid obstacle');
  assert(!nav.clearSegment(new Vec3(x,0,-3.8),new Vec3(x,0,-5)),'A route cannot cross a stool');
 }
 for(const offset of [-1,-.55,0,.55,1]){
  const goal=destinations.cafe.clone().add(new Vec3(offset,0,0));
  assert(!nav.isBlocked(goal.x,goal.z),'Café visitors stand clear of the seats');
  assert(nav.clubPath(destinations.entrance,goal).length,'The café interaction remains reachable');
 }
 const a=new Character(playerSpec('arjan'),new Vec3(-9,0,-3.8),nav,{}),b=new Character(playerSpec('taylor'),new Vec3(-7,0,-3.8),nav,{});
 a.crowd=b.crowd=[a,b];a.goTo(new Vec3(-5,0,-3.8));
 for(let i=0;i<600;i++){a.update(1/60);assert(!nav.isBlocked(a.position.x,a.position.z),'Avoiding a person cannot clip the stool row');assert(Vec3.sub(a.position,b.position).len()>=.82);}
 assert(Vec3.sub(a.position,new Vec3(-5,0,-3.8)).len()<.001,'A walker passes both the stools and the café guest');
}
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({...report,rows:rows.length}));
