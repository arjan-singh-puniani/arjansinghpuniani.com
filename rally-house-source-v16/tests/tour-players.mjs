import assert from 'node:assert/strict';import fs from 'node:fs';
import {Game} from '../dist/Game.js';
import {characterContext} from '../dist/ui/ClubContextPresenter.js';
import {Character} from '../dist/entities/Character.js';import {memberData,tourPlayers} from '../dist/content/content.js';import {Navigation} from '../dist/world/Navigation.js';import {Vec3,transformPoint,compose} from '../dist/rendering/Math3D.js';
import {BONE} from '../dist/animation/CharacterSkin.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';import {loadAuthoredAthlete} from '../dist/animation/AuthoredAthlete.js';
globalThis.fetch=async u=>new Response(fs.readFileSync(new URL(u)));globalThis.Image=class{async decode(){}};await loadAuthoredAthlete();
const eala=new Character(tourPlayers.find(s=>s.id==='eala'),new Vec3(),new Navigation([]),{}),mika=new Character(memberData.find(s=>s.id==='mika'),new Vec3(),new Navigation([]),{});
for(const actor of [eala,mika])actor.update(1/60);
for(const select of [m=>m.rig&&m.material==='humanSkin',m=>m.rig&&m.material==='performanceKnit'&&!m.skirt,m=>m.skirt]){
 const own=eala.meshes().find(select),other=mika.meshes().find(select);
 assert(own.skin.id.endsWith(':eala'),'Eala must use her own authored geometry instead of a member alias');
 assert(own.diffuse&&other.diffuse&&own.diffuse!==other.diffuse,'Eala retains distinct face and garment textures in live meshes');
}
const face=eala.meshes().find(m=>m.rig&&m.material==='humanSkin').skin;
for(let v=0;v<face.normals.length;v+=87)for(const delta of face.morphNormals){
 assert(Math.abs(Math.hypot(...[0,1,2].map(k=>face.normals[v+k]+delta[v+k]))-1)<1e-5,'Eala’s rounder head fit retains unit normals through every expression');
}
let poses=0,anchors=0;
for(const spec of tourPlayers)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 const c=new Character(spec,new Vec3(1,0,6),new Navigation([]),{});c.yaw=c.targetYaw=yaw;c.matchCompetitor=true;c.setAnimation('ready');for(let i=0;i<60;i++)c.update(1/60);
 const forward=new Vec3(Math.sin(yaw),0,Math.cos(yaw)),right=Vec3.cross(forward,new Vec3(0,1,0));
 for(const stroke of ['swingForehand','swingBackhand','serve']){
  c.triggerShot(stroke,c.position.clone().add(forward.clone().scale(9)));const hand=spec.handedness==='left'?'L':'R';
  for(let i=0;i<50;i++){c.update(1/60);const p=c.analysisPose(),plant=c.debugKinematics().strokePlant;if(plant?.weight>.999999)assert(Vec3.sub(p['foot'+plant.foot],plant.anchor).len()<1e-6,'Public plant label follows the anatomical shoe');assert(Vec3.dot(Vec3.sub(p.shoulderR,p.shoulderL),new Vec3(-Math.cos(p.torsoYaw),0,Math.sin(p.torsoYaw)))>.1,`${spec.id}/${stroke}/${yaw}/${i}: public shoulders retain anatomical sides`);assert(Vec3.sub(p.racketGrip,p['hand'+hand]).len()<1e-6,'Correct anatomical hand owns racket');const meshes=c.meshes();assert(meshes.filter(m=>m.skin).every(m=>m.boneMatrices.every(Number.isFinite)));if(spec.handedness==='left'){const mesh=meshes.find(m=>m.rig),rig=mesh.rig;for(const side of ['L','R']){const q=transformPoint(mesh.boneMatrices.subarray(BONE['hand'+side]*16,BONE['hand'+side]*16+16),rig.bind['wrist'+side]),world=transformPoint(compose(mesh.position,mesh.rotation),new Vec3(q.x,q.y,q.z));assert(Vec3.sub(new Vec3(world.x,world.y,world.z),p['wrist'+(side==='L'?'R':'L')]).len()<2e-6,'Eala’s visible wrist and analytical wrist agree');}}if(stroke==='serve')assert(Vec3.sub(c.serveTossPoint(),p['hand'+(hand==='L'?'R':'L')]).len()<1e-6,'Opposite hand tosses');poses++;}
 }
 c.clearShotIntent();c.setAnimation('ready');for(let i=0;i<60;i++)c.update(1/60);c.steerOnCourt(c.position.clone().add(right.clone().scale(5)),c.position.clone().add(forward.clone().scale(8)));let last;
 for(let i=0;i<70;i++){c.update(1/60);const k=c.debugKinematics();if(last)for(const side of ['left','right'])if(k[side+'FootPlanted']&&last[side+'FootPlanted']){assert(Math.hypot(k[side+'Foot'].x-last[side+'Foot'].x,k[side+'Foot'].z-last[side+'Foot'].z)<1e-6,`${spec.id}/${yaw}/${i}/${c.state}: support shoe cannot skate`);anchors++;}last=k;}
}
for(const spec of tourPlayers)for(const z of [-6,6])for(const x of [-1,1]){const c=new Character(spec,new Vec3(0,0,z),new Navigation([]),{}),ball={active:true,position:new Vec3(x*Math.sign(z)*c.handednessSign,1,z)};assert.equal(InteractiveMatchSystem.prototype.strokeFor.call({ball},c),x>0?'swingForehand':'swingBackhand');}
const targets={};for(const spec of tourPlayers){const profile=CHAMPIONSHIP_OPPONENTS[spec.id],player={position:new Vec3(2,0,6.2)},state={player,opponentProfile:profile,shotSequence:2,rallyLength:8,input:{movement:()=>({x:0})},ball:{radius:.08},opponentDrop:InteractiveMatchSystem.prototype.opponentDrop};targets[spec.id]=InteractiveMatchSystem.prototype.targetFor.call(state,'opponent','clean');}
assert(targets.alcaraz.z<2&&targets.sinner.z>3.8&&targets.eala.x!==targets.sinner.x,'Profiles produce different tactical shots, not just different names');
assert.equal(new Set(tourPlayers.map(s=>s.shirt)).size,3);console.log(JSON.stringify({poses,anchors,targets}));

for(const spec of tourPlayers){const guest=new Character(spec,new Vec3(),new Navigation([]),{});assert.doesNotThrow(()=>Game.prototype.quietLife.call({characters:[guest],mind:{states:{}}}),'Tour guests do not enter member-only social routines');const context=characterContext(guest,{activities:{active:[]}});assert(context.actions.some(a=>a.id==='challenge'));assert(!context.actions.some(a=>a.id==='connect'||a.id==='tea'));}
