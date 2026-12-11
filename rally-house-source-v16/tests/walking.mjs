import assert from 'node:assert/strict';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Vec3,transformPoint,compose} from '../dist/rendering/Math3D.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';
const results=[];
for(const id of ['coach','mika','leo','nia'])for(const hz of [30,60,120]){
 const c=new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(0,0,0),new Navigation(),{});
 c.path=[new Vec3(0,0,3),new Vec3(3,0,3),new Vec3(3,0,0)];
 let previous=null,slide=0,jump=0,height=0,maxSpeed=0,states=new Set();
 for(let i=0;i<hz*14;i++){
  const root=c.position.clone();c.update(1/hz);const k=c.debugKinematics();states.add(c.state);
  maxSpeed=Math.max(maxSpeed,Vec3.sub(root,c.position).len()*hz);
  for(const side of ['left','right']){
   const f=k[side+'Foot'];assert(Number.isFinite(f.x+f.y+f.z));assert(f.y>=.085,'Shoe below ground');height=Math.max(height,f.y);
   if(previous){const d=Vec3.sub(f,previous[side+'Foot']).len();jump=Math.max(jump,d);if(k[side+'FootPlanted']&&previous[side+'FootPlanted'])slide=Math.max(slide,d);}
  }
  if(i%hz===0){
   const mesh=c.meshes().find(m=>m.skin?.id==='char-pants-v1');
   for(const [bone,point,foot] of [[12,new Vec3(-.17,.11,.08),k.rightFoot],[14,new Vec3(.17,.11,.08),k.leftFoot]]){
    const local=transformPoint(mesh.boneMatrices.slice(bone*16,bone*16+16),point),world=transformPoint(compose(mesh.position,mesh.rotation),local);
    assert(Math.hypot(world.x-foot.x,world.y-foot.y,world.z-foot.z)<.0001,'Trouser ankle detached from shoe');
   }
  }
  previous=k;
 }
 assert(Vec3.sub(c.position,new Vec3(3,0,0)).len()<.001,'Route did not finish');
 assert(!states.has('jog'),'Unexpected jogging');assert(slide<.00001,'Planted foot slid');assert(jump<7.5/hz+.01,`Foot discontinuity ${jump}`);assert(maxSpeed<=c.speed+.001);assert(height>.15&&height<.23);
 results.push({id,hz,slide,maxFootFrameDistance:jump,maxSpeed});
}
console.log(JSON.stringify(results,null,2));console.log('12 walking scenarios passed (four members, three update rates, starts, corners and stops).');

const nav=new Navigation([{x:0,z:0,w:2,d:2}]);
const start=new Vec3(-3,0,-2),path=nav.path(start,new Vec3(3,0,2));assert(path.length);
let prev=start;for(const end of path){for(let t=0;t<=1;t+=.002){const v=Vec3.lerp(prev,end,t);assert(!nav.isBlocked(v.x,v.z),'Smoothed route clips furniture');}prev=end;}
assert.equal(new Navigation().path(new Vec3(0,0,0),new Vec3(.1,0,0)).length,1,'Small destination discarded');
console.log('Obstacle clearance, small destinations and animated ankle attachment passed.');

// Waiting for a blocked aisle must land the airborne shoe, then resume without a snap.
for(const avatar of ['arjan','taylor'])for(const hz of [30,60,120]){
 const nav=new Navigation(),c=new Character(playerSpec(avatar),new Vec3(),nav,{});
 const reference=new Character(playerSpec(avatar),new Vec3(),new Navigation(),{});reference.goTo(new Vec3(0,0,8));let normalPeak=0,normalPrevious=reference.walkCycle.feet.map(f=>f.clone());
 for(let i=0;i<hz*4;i++){reference.update(1/hz);for(let j=0;j<2;j++)normalPeak=Math.max(normalPeak,Vec3.sub(reference.walkCycle.feet[j],normalPrevious[j]).len());normalPrevious=reference.walkCycle.feet.map(f=>f.clone());}
 c.goTo(new Vec3(0,0,4));
 for(let i=0;i<hz*2;i++){c.update(1/hz);if(c.walkCycle.feet.some(f=>f.y>.13))break;}
 assert(c.walkCycle.feet.some(f=>f.y>.13),'Fixture pauses a genuinely airborne step');
 const feet=c.walkCycle.feet.map(f=>f.clone()),root=c.position.clone();nav.limitStep=()=>0;
 for(let i=0;i<hz/2;i++)c.update(1/hz);
 assert(Vec3.sub(root,c.position).len()<1e-9,'Waiting does not move the player root');
 for(let i=0;i<2;i++){const foot=c.walkCycle.feet[i];assert(Math.abs(foot.y-.11)<1e-9,'Blocked walkers land both shoes');assert(Math.hypot(foot.x-feet[i].x,foot.z-feet[i].z)<1e-9,'Waiting feet do not slide');}
 nav.limitStep=(_a,_b,step)=>step;let previous=c.walkCycle.feet.map(f=>f.clone()),resumedPeak=0;
 for(let i=0;i<hz*5;i++){c.update(1/hz);for(let j=0;j<2;j++)resumedPeak=Math.max(resumedPeak,Vec3.sub(c.walkCycle.feet[j],previous[j]).len());previous=c.walkCycle.feet.map(f=>f.clone());}
 assert(resumedPeak<=normalPeak*1.1+.01,`${avatar} ${hz} Hz: restart exceeds normal stride speed (${resumedPeak} vs ${normalPeak})`);
 assert(Vec3.sub(c.position,new Vec3(0,0,4)).len()<.001,'Walking resumes after the aisle clears');
 const briefNav=new Navigation(),brief=new Character(playerSpec(avatar),new Vec3(),briefNav,{});brief.goTo(new Vec3(0,0,8));
 for(let i=0;i<hz*2;i++){brief.update(1/hz);if(brief.horizontalSpeed>1.5&&brief.walkCycle.feet.some(f=>f.y>.13))break;}
 const airborne=brief.walkCycle.feet.map(f=>f.clone());briefNav.limitStep=()=>0;brief.update(1/hz);
 for(let j=0;j<2;j++)assert(Vec3.sub(brief.walkCycle.feet[j],airborne[j]).len()<1e-9,'A one-frame route change keeps the existing step instead of restarting it');
}
console.log('Blocked-aisle landing and smooth resumption passed at 30/60/120 Hz.');

for(const obstacle of [{x:0,z:0,w:.04,d:2},{x:0,z:0,w:.04,d:2,rotation:.6},{x:0,z:0,w:1,d:1,radius:.5}]){
 const nav=new Navigation([obstacle]),inside=new Vec3(),outside=new Vec3(3,0,3);
 assert(!nav.clearSegment(inside,outside),'An occupied starting point is rejected');
 assert(!nav.clearSegment(outside,inside),'An occupied endpoint is rejected');
 assert(!nav.clearSegment(inside,inside),'A stationary point inside furniture is blocked');
 assert(!nav.clearSegment(new Vec3(-3,0,0),new Vec3(3,0,0)),'Thin and round obstacles cannot be tunneled through');
 assert(nav.clearSegment(outside,outside),'A stationary point on open floor is clear');
 assert(!nav.clearSegment(outside,new Vec3(13,0,3)),'Segments stay inside the club');
}
