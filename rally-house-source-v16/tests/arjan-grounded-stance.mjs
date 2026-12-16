import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Character} from '../dist/entities/Character.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';
import {Vec3,compose,transformPoint} from '../dist/rendering/Math3D.js';
import {arjanFootMeshes} from '../dist/animation/TaylorAppearance.js';
import {TAYLOR_BODY} from '../dist/animation/TaylorBody.js';
import {Navigation} from '../dist/world/Navigation.js';
import {loadArjanUpperBody} from '../dist/animation/ArjanUpperBody.js';

globalThis.fetch=async url=>new Response(fs.readFileSync(new URL(url)));
await loadArjanUpperBody();
let frames=0,maxHandStep=0;
for(const state of ['idle','watch'])for(const hz of [30,60,120])for(const yaw of [0,Math.PI/2,Math.PI]){
 const c=new Character(playerSpec('arjan'),new Vec3(),new Navigation([]),{});
 c.racketStowed=true;c.yaw=c.targetYaw=yaw;c.trigger(state);
 const right=new Vec3(Math.cos(yaw),0,-Math.sin(yaw));
 let previous=null,hips=false,raised=false;
 for(let i=0;i<hz*20;i++){
  c.update(1/hz);const p=c.analysisPose();
  if(i<hz){previous=p;continue;}
  const shoulders=Vec3.lerp(p.shoulderL,p.shoulderR,.5),feet=Vec3.lerp(p.footL,p.footR,.5);
  assert(Math.abs(p.shoulderL.y-p.shoulderR.y)<.001,'Arjan rests with level shoulders');
  assert(Math.abs(p.hipL.y-p.hipR.y)<.001,'Arjan rests with level hips');
  assert(Math.abs(Vec3.dot(Vec3.sub(shoulders,p.pelvisCenter),right))<.005,'The torso stacks above the pelvis without a sideways hip lean');
  assert(Math.abs(Vec3.dot(Vec3.sub(p.pelvisCenter,feet),right))<.02,'Resting weight stays between both feet');
  for(const side of ['L','R']){
   const pitch=p['footPitch'+side],angle=p['footYaw'+side];
   const toe=p['foot'+side].clone().add(transformPoint(compose(new Vec3(),new Vec3(pitch,angle,0),new Vec3(1,1,1)),new Vec3(0,-.105,.20)));
   const anchor=c.worldLocal(side==='L'?-.28:.28,.005,.05).add(new Vec3(Math.sin(angle)*.20,0,Math.cos(angle)*.20));
   assert(Vec3.sub(toe,anchor).len()<1e-6,'A calf raise pivots on the same planted forefoot rather than hopping');
   assert(Math.abs(Vec3.sub(p['hip'+side],p['knee'+side]).len()-TAYLOR_BODY.thigh)<1e-5,'Calf raises preserve thigh length');
   assert(Math.abs(Vec3.sub(p['knee'+side],p['foot'+side]).len()-TAYLOR_BODY.shin)<1e-5,'Calf raises preserve shin length');
  }
  if(i%hz===0&&p.footPitchL>.1){
   const sole=arjanFootMeshes(p.footL,p.footPitchL,p.footYawL,'#222')[1],vertices=sole.skin.positions,matrix=compose(sole.position,sole.rotation,new Vec3(1,1,1));
   let minY=Infinity;
   for(let v=0;v<vertices.length;v+=3)minY=Math.min(minY,transformPoint(matrix,new Vec3(vertices[v],vertices[v+1],vertices[v+2])).y);
   assert(minY>-.002&&minY<.025,'The rendered shoe keeps toe contact without cutting through the court');
  }
  raised ||= p.footPitchL>.3&&p.footL.y>.15;
  assert(p.handRestWeight>.99,'Idle and watching retain the requested hands-on-hips stance');
  hips ||= p.handRestWeight>.99&&p.handL.y>p.pelvisCenter.y+.10&&p.handR.y>p.pelvisCenter.y+.10;
  for(const side of ['L','R']){
   if(p.handRestWeight>.99){assert(p['shoulder'+side].y-p['elbow'+side].y>.27,'Resting elbows open down instead of flaring horizontally');assert(p['hand'+side].y<p.pelvisCenter.y+.14,'Palms rest low on the hips');}
   assert(Math.abs(Vec3.sub(p['elbow'+side],p['shoulder'+side]).len()-.425)<1e-5,'Rest poses preserve upper-arm length');
   assert(Math.abs(Vec3.sub(p['hand'+side],p['elbow'+side]).len()-.415)<1e-5,'Rest poses preserve forearm length');
   const step=Vec3.sub(p['hand'+side],previous['hand'+side]).len();maxHandStep=Math.max(maxHandStep,step);
   assert(step<.055,'The two rest poses blend without snapping the hands');
  }
  previous=p;frames++;
 }
 assert(hips&&raised,'Idle and watching include hands on hips and occasional calf raises');
 // A resting variation is animation only; it must never capture movement input.
 const start=c.position.clone();c.goTo(new Vec3(Math.sin(yaw)*3,0,Math.cos(yaw)*3));
 for(let i=0;i<hz;i++)c.update(1/hz);
 assert(Vec3.sub(c.position,start).len()>.5&&['walk','jog'].includes(c.state),'Movement interrupts either rest pose immediately');
}
let interruptions=0;
for(const hz of [30,60,120])for(const action of ['walk','ready','prop','reach']){
 const c=new Character(playerSpec('arjan'),new Vec3(),new Navigation([]),{});c.racketStowed=true;
 while(c.analysisPose().footPitchL<.35&&c.animTime<8)c.update(1/hz);
 assert(c.analysisPose().footPitchL>.35,'Interrupt a real calf raise');
 const origin=c.position.clone();let previous=c.analysisPose(),maxHeadStep=0;
 if(action==='walk')c.goTo(new Vec3(0,0,3));
 if(action==='ready'){c.matchCompetitor=true;c.setAnimation('ready');}
 if(action==='prop')c.socialProp='cup';
 if(action==='reach')c.setInteractionTarget(new Vec3(.35,1.4,.4));
 for(let i=0;i<hz;i++){
  c.update(1/hz);const p=c.analysisPose();if(i<hz*.2)maxHeadStep=Math.max(maxHeadStep,Math.abs(p.head.y-previous.head.y));previous=p;
  assert(c.meshes().filter(m=>m.skin).every(m=>m.boneMatrices.every(Number.isFinite)),'An interrupted raise keeps a finite skin pose');
 }
 assert(Math.abs(previous.footPitchL??0)<.001&&Math.abs(previous.footPitchR??0)<.001,'Tennis and interactions release the calf raise');
 if(action==='walk'){assert(Vec3.sub(c.position,origin).len()>.5);assert(maxHeadStep<.06,'Walking releases the raised pose without a vertical snap');}
 interruptions++;
}
const still=new Character(playerSpec('arjan'),new Vec3(),new Navigation([]),{});still.racketStowed=true;
for(let i=0;i<60*20;i++){still.update(1/60,true);assert.equal(still.analysisPose().footPitchL,0,'Reduced motion keeps the new idle habit still');}
assert(still.analysisPose().handRestWeight>.99,'Reduced motion preserves the requested posture');
const walks={};
for(const avatar of ['taylor','arjan']){
 const c=new Character(playerSpec(avatar),new Vec3(0,0,-8),new Navigation([]),{});
 c.racketStowed=true;c.goTo(new Vec3(0,0,8));
 let lift=0,width=0,samples=0;const steps=[];
 for(let i=0;i<60*5;i++){
  c.update(1/60);const landed=c.consumeStepEvent();if(i<60)continue;
  assert.equal(c.state,'walk','The comparison samples an actual navigable walking route');
  const p=c.analysisPose();
  lift=Math.max(lift,p.footL.y-.11,p.footR.y-.11);
  width+=Math.abs(p.footR.x-p.footL.x);if(landed)steps.push(i/60);samples++;
 }
 assert(steps.length>5);
 walks[avatar]={lift,width:width/samples,stepInterval:(steps.at(-1)-steps[0])/(steps.length-1),distance:c.position.z+8};
}
assert(walks.arjan.lift<walks.taylor.lift,'Arjan clears the floor with a lower step');
assert(walks.arjan.width>walks.taylor.width,'Arjan walks on wider, balanced foot tracks');
assert(walks.arjan.stepInterval>walks.taylor.stepInterval,'Longer steps give Arjan a more deliberate walking cadence');
assert(Math.abs(walks.arjan.distance-walks.taylor.distance)<1e-6,'The heavier walk preserves movement speed and responsiveness');
console.log(JSON.stringify({frames,maxHandStep,interruptions,walks}));
console.log('Arjan stance PASS: idle/watch hands on hips, planted forefoot calf raises, fixed limb lengths and immediate movement.');
