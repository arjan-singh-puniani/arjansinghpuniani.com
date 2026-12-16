import assert from 'node:assert/strict';
import {Character} from '../dist/entities/Character.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {rigFromPose} from '../dist/animation/CharacterSkin.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
let checked=0;
for(const avatar of ['arjan','taylor'])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 const c=new Character(playerSpec(avatar),new Vec3(0,0,6),new Navigation([]),{});c.yaw=c.targetYaw=yaw;c.setAnimation('ready');for(let i=0;i<60;i++)c.update(1/60);
 const forward=new Vec3(Math.sin(yaw),0,Math.cos(yaw)),right=Vec3.cross(forward,new Vec3(0,1,0)),p=c.analysisPose();
 assert(Vec3.dot(Vec3.sub(p.shoulderR,p.shoulderL),right)>.4,avatar+': anatomical right shoulder is on the actual right, independently of pose labels');
 assert(Vec3.dot(Vec3.sub(p.hipR,p.hipL),right)>0,'The pelvis uses the same anatomical sides');
 assert(Vec3.sub(p.handR,p.racketGrip).len()<1e-8,'The anatomical right hand owns the racket');
 const rig=rigFromPose(p,c.position,yaw);
 assert(rig.upperArmL.x<rig.upperArmR.x,'Existing authored mesh slots retain their spatial ordering');
 const localRightHandX=Math.cos(yaw)*(p.handR.x-c.position.x)-Math.sin(yaw)*(p.handR.z-c.position.z);
 assert(Math.abs(rig.handL.x-localRightHandX)<1e-8,'The dominant hand reaches the correct authored skin slot');
 checked++;
}
for(const z of [-6,6])for(const lateral of [-1,1]){
 const c=new Character(playerSpec('arjan'),new Vec3(0,0,z),new Navigation([]),{}),ball={active:true,velocity:new Vec3(),position:new Vec3(lateral*Math.sign(z),1,z)};
 assert.equal(InteractiveMatchSystem.prototype.strokeFor.call({ball,rallyLength:1,timeToStrikePlane:InteractiveMatchSystem.prototype.timeToStrikePlane},c),lateral>0?'swingForehand':'swingBackhand','Both baselines choose strokes from the player’s anatomical right');checked++;
}
console.log('Anatomical handedness PASS: '+checked+' heading/avatar/baseline checks.');
