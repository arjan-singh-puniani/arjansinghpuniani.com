import assert from 'node:assert/strict';import fs from 'node:fs';
import {Game} from '../dist/Game.js';
import {characterContext} from '../dist/ui/ClubContextPresenter.js';
import {Character} from '../dist/entities/Character.js';import {memberData,tourPlayers} from '../dist/content/content.js';import {Navigation} from '../dist/world/Navigation.js';import {Vec3,transformPoint,compose} from '../dist/rendering/Math3D.js';
import {BONE} from '../dist/animation/CharacterSkin.js';
import {captureFrame} from '../dist/analysis/MotionCapture.js';
import {CAST_DESIGN} from '../dist/content/CastDesign.js';
import {createHash} from 'node:crypto';
import {inspectCharacterAsset} from '../dist/animation/CharacterAssetIntake.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';import {loadAuthoredAthlete} from '../dist/animation/AuthoredAthlete.js';
const registration=JSON.parse(fs.readFileSync(new URL('../tools/athlete-textures/eala-face-v3.registration.json',import.meta.url)));
assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../tools/athlete-textures/eala-face-v3.png',import.meta.url))).digest('hex'),registration.atlasSha256);
const paintedReference=JSON.parse(fs.readFileSync(new URL('../tools/athlete-textures/eala-reference-features.json',import.meta.url)));
assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../tools/athlete-textures/eala-reference-features.png',import.meta.url))).digest('hex'),paintedReference.atlasSha256,'The packed reference features must retain their authoring provenance');
globalThis.fetch=async u=>new Response(fs.readFileSync(new URL(u)));globalThis.Image=class{async decode(){}};
const design=CAST_DESIGN.eala;await loadAuthoredAthlete();
const expressionActor=new Character(tourPlayers.find(s=>s.id==='eala'),new Vec3(),new Navigation([]),{});
expressionActor.matchCompetitor=true;expressionActor.emotion='proud';for(let i=0;i<180;i++)expressionActor.update(1/60);
let expression=expressionActor.meshes().find(m=>m.rig&&m.material==='humanSkin').expression;
assert(expression[0]>.99&&Math.abs(expression[1]-expressionActor.analysisPose().face.mouthOpen)<1e-6,'The authored smile opens its own lips without a second jaw boost');
expressionActor.emotion='frustrated';for(let i=0;i<180;i++)expressionActor.update(1/60);
expression=expressionActor.meshes().find(m=>m.rig&&m.material==='humanSkin').expression;
assert.equal(expression[0],0,'Negative emotions cannot invert the authored open-lip smile');assert(expression[1]<.1);
expressionActor.emotion='neutral';for(let i=0;i<180;i++)expressionActor.update(1/60);assert(expressionActor.meshes().find(m=>m.rig&&m.material==='humanSkin').expression[0]<.02,'Resting returns to the protected neutral face');
const eala=new Character(tourPlayers.find(s=>s.id==='eala'),new Vec3(),new Navigation([]),{}),mika=new Character(memberData.find(s=>s.id==='mika'),new Vec3(),new Navigation([]),{});
for(const actor of [eala,mika])actor.update(1/60);
for(const select of [m=>m.rig&&m.material==='humanSkin',m=>m.rig&&m.material==='performanceKnit'&&!m.skirt,m=>m.skirt]){
 const own=eala.meshes().find(select),other=mika.meshes().find(select);
 assert(own.skin.id.endsWith(':eala'),'Eala must use her own authored geometry instead of a member alias');
 assert(own.diffuse&&other.diffuse&&own.diffuse!==other.diffuse,'Eala retains distinct face and garment textures in live meshes');
}
for(const mesh of eala.meshes().filter(m=>m.rig)){
 const g=mesh.skin;
 for(let v=0;v<g.normals.length;v+=87)for(const delta of [undefined,...g.morphNormals??[]]){
  assert(Math.abs(Math.hypot(...[0,1,2].map(k=>g.normals[v+k]+(delta?.[v+k]??0)))-1)<1e-5,'Eala’s face and hem fit retain unit normals through every expression');
 }
}
const hair=eala.meshes().find(m=>m.rig&&m.material==='groomedHair');
assert(hair&&hair.diffuse&&hair.color===design.head.hair,'Eala retains the fitted, authored dark hair strands');
const lashVertices=[];for(let v=0;v<hair.skin.positions.length/3;v++)if(hair.skin.positions[v*3+2]>.17&&hair.skin.positions[v*3+1]<2.30)lashVertices.push(v);
assert(lashVertices.length>=60,'The authored upper-lid rim remains present');
assert(lashVertices.every(v=>hair.skin.boneIndices[v*4]===BONE.head&&Math.hypot(...hair.skin.morphs[2].slice(v*3,v*3+3))>.001),'The rim follows the head and the closing eyelid rather than floating over a blink');
assert(!eala.meshes().some(m=>m.skin?.id.startsWith('taylor-human-groomed-hair')),'The authored hairstyle cannot overlap a second scalp or ponytail');
assert.equal(captureFrame(eala,0,null).body.find(m=>m.skin===hair.skin)?.diffuse,hair.diffuse,'Replay retains the exact fitted hair and strand texture');
const teeth=eala.meshes().find(m=>m.rig&&m.material==='ceramic');
assert(teeth&&!teeth.diffuse&&teeth.color==='#eee6d7','An opened smile reveals enamel geometry rather than painted lips or an empty mouth');
for(let v=0;v<teeth.skin.positions.length/3;v++)assert(teeth.skin.boneIndices[v*4]===BONE.head&&teeth.skin.boneWeights[v*4]===1,'Upper teeth follow the head through jaw motion');
assert.equal(captureFrame(eala,0,null).body.find(m=>m.skin===teeth.skin)?.skin,teeth.skin,'Replay retains the same dental geometry');
const sourceMetadata=JSON.parse(fs.readFileSync(new URL('../assets/characters/taylor/provenance.json',import.meta.url))),sourceBytes=fs.readFileSync(new URL('../assets/characters/taylor/taylor.glb',import.meta.url));
const original=inspectCharacterAsset(sourceBytes.buffer.slice(sourceBytes.byteOffset,sourceBytes.byteOffset+sourceBytes.byteLength),[],sourceMetadata).primitives.find(p=>p.materialSlot==='skin').geometry;
const fitted=eala.meshes().find(m=>m.rig&&m.material==='humanSkin').skin;
const headMetadata=JSON.parse(fs.readFileSync(new URL('../assets/characters/taylor/eala-head.json',import.meta.url))),headBytes=fs.readFileSync(new URL('../assets/characters/taylor/eala-head.glb',import.meta.url));
assert.equal(createHash('sha256').update(headBytes).digest('hex'),headMetadata.sha256);
assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../tools/eala-head-sculpt.json',import.meta.url))).digest('hex'),headMetadata.sculptSha256);
assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../tools/sculpt-eala-head.py',import.meta.url))).digest('hex'),headMetadata.scriptSha256,'The bake recipe must match the dedicated head');
assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../tools/sculpt-eala-blender.py',import.meta.url))).digest('hex'),headMetadata.blenderScriptSha256,'The Blender recipe must match the baked head');
assert.equal(headMetadata.skinTextureSha256,sourceMetadata.textures['eala-skin.webp'],'Facial artwork must match the head that registered its painted features');
assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../tools/sculpt-eala-mouth.py',import.meta.url))).digest('hex'),headMetadata.mouthSculptSha256);
assert.equal(headMetadata.neutralSurfaceSha256,'f57a4a26a251be9d7b15069b429f1f5f3b90e8aea8b59c7a3a9979ed881e5b80','The mouth authoring starts from the protected neutral checkpoint');
const headHeader=JSON.parse(headBytes.subarray(20,20+headBytes.readUInt32LE(12))),headBinary=headBytes.subarray(28+headBytes.readUInt32LE(12)),skinAttributes=headHeader.meshes.find(m=>m.name==='skin').primitives[0].attributes,neutralHash=createHash('sha256');
for(const name of ['POSITION','NORMAL','TEXCOORD_0']){const a=headHeader.accessors[skinAttributes[name]],v=headHeader.bufferViews[a.bufferView];neutralHash.update(headBinary.subarray(v.byteOffset,v.byteOffset+v.byteLength));}
assert.equal(neutralHash.digest('hex'),'d28bf2b2868accdacb4c8d2662ef302e8359943de95a4d1a849a5046269bf4c0','Smile refinements must preserve the reviewed neutral geometry, normals and UVs exactly');
assert(fitted.id.startsWith('asset-'+headMetadata.sha256),'Live play consumes the dedicated sculpted asset');
const headAsset=inspectCharacterAsset(headBytes.buffer.slice(headBytes.byteOffset,headBytes.byteOffset+headBytes.byteLength),[],headMetadata),authored=headAsset.primitives.find(p=>p.materialSlot==='skin').geometry;
assert.equal(fitted.positions.length,authored.positions.length);
// Inspect visibility against the actual lip surface, not a jaw-opening scalar.
const frontDepth=(g,x,y,weight)=>{
 let depth=-Infinity;
 for(let i=0;i<g.positions.length;i+=9){
  const p=[];for(let j=0;j<9;j++)p.push(g.positions[i+j]+g.morphs[0][i+j]*weight);
  const abx=p[3]-p[0],aby=p[4]-p[1],acx=p[6]-p[0],acy=p[7]-p[1],det=abx*acy-aby*acx;if(Math.abs(det)<1e-12)continue;
  const dx=x-p[0],dy=y-p[1],v=(dx*acy-dy*acx)/det,w=(abx*dy-aby*dx)/det,u=1-v-w;
  if(Math.min(u,v,w)>=-1e-5)depth=Math.max(depth,u*p[2]+v*p[5]+w*p[8]);
 }
 return depth;
};
const crown=headAsset.primitives.find(p=>p.materialSlot==='teeth').geometry,visible=[];
for(const weight of [0,.5,1]){
 let count=0;
 for(let i=0;i<crown.positions.length;i+=3*19){const [x,y,z]=crown.positions.subarray(i,i+3);if(Math.abs(x)>.025||y<2.166||y>2.176)continue;if(z>frontDepth(authored,x,y,weight)+.0002)count++;}
 visible.push(count);
}
assert.equal(visible[0],0,'Upper teeth stay behind the neutral lips');assert(visible[1]>0&&visible[2]>=visible[1],'The authored half/full smile reveals the upper arch without opening the jaw channel');
console.log('Eala smile PASS: protected neutral input, independent lip parting, upper-tooth visibility and no inverted expression.',visible);

for(let v=0;v<authored.positions.length/3;v++)if([0,1,2,3].some(j=>authored.boneIndices[v*4+j]===BONE.head&&authored.boneWeights[v*4+j]>.99)){
 for(let axis=0;axis<3;axis++)assert.equal(fitted.positions[v*3+axis],authored.positions[v*3+axis],'No generic head warp may modify the baked sculpt at load');
}
const authoredNeck=eala.meshes().filter(m=>m.rig&&m.material==='humanSkin').at(-1).skin;let joins=0;
for(let v=0;v<authored.positions.length/3;v++)if(Math.abs(authored.positions[v*3+1]-2.04)<2e-5){
 let distance=Infinity,nearest=-1;for(let j=0;j<authoredNeck.positions.length;j+=3){const d=Math.hypot(...[0,1,2].map(k=>authored.positions[v*3+k]-authoredNeck.positions[j+k]));if(d<distance){distance=d;nearest=j/3;}}
 assert(distance<1e-6,'Every head boundary vertex matches the actual body contour without an overlap');
 for(let bone=0;bone<19;bone++){const influence=(g,i)=>[0,1,2,3].reduce((sum,k)=>sum+(g.boneIndices[i*4+k]===bone?g.boneWeights[i*4+k]:0),0);assert(Math.abs(influence(authored,v)-influence(authoredNeck,nearest))<1e-6,'The shared neck edge must keep identical influences when the head turns');}
 joins++;
}
assert(joins>20,'The neck attachment must contain a complete contour');
assert.equal(captureFrame(eala,0,null).body.find(m=>m.skin===fitted)?.skin,fitted,'Replay keeps the exact sculpt rather than reconstructing a generic head');
const top=eala.meshes().find(m=>m.rig&&m.material==='performanceKnit'&&!m.skirt).skin;
assert(Math.min(...Array.from(top.positions).filter((_,i)=>i%3===1&&top.uvs[(i-1)/3*2+1]>.5))<1.45,'The authored top covers the torso to the waistband');
const armBones=new Set(['upperArmL','foreArmL','foreArmTwistL','handL','upperArmR','foreArmR','foreArmTwistR','handR'].map(k=>BONE[k]));
for(let v=0;v<top.positions.length/3;v++)assert([0,1,2,3].reduce((sum,j)=>sum+(armBones.has(top.boneIndices[v*4+j])?top.boneWeights[v*4+j]:0),0)<.381,'The authored armholes cannot retain sleeve surfaces');
const body=eala.meshes().filter(m=>m.rig);assert(body.every(m=>m.boneMatrices===body[0].boneMatrices&&m.rig.bind===body[0].rig.bind),'Source arms and torso use the existing live rig');
const fetchAsset=globalThis.fetch,retainedSkin=body[0].skin;
try{
 globalThis.fetch=async u=>{const r=await fetchAsset(u);return new URL(u).pathname.endsWith('/eala-kit.json')?new Response(JSON.stringify({...await r.json(),rigSha256:'0'.repeat(64)})):r;};
 await assert.rejects(loadAuthoredAthlete(),/Tour kit\/body registration mismatch/);
 assert.equal(eala.meshes().find(m=>m.rig).skin,retainedSkin,'A failed kit reload retains the previously verified character');
}finally{globalThis.fetch=fetchAsset;}
try{
 globalThis.fetch=async u=>{const r=await fetchAsset(u);return new URL(u).pathname.endsWith('/eala-head.json')?new Response(JSON.stringify({...await r.json(),rigSha256:'0'.repeat(64)})):r;};
 await assert.rejects(loadAuthoredAthlete(),/Eala head\/body registration mismatch/);
 assert.equal(eala.meshes().find(m=>m.rig).skin,retainedSkin,'A failed head reload keeps the verified character');
}finally{globalThis.fetch=fetchAsset;}
try{
 globalThis.fetch=async u=>{const r=await fetchAsset(u);return new URL(u).pathname.endsWith('/eala-head.json')?new Response(JSON.stringify({...await r.json(),skinTextureSha256:'0'.repeat(64)})):r;};
 await assert.rejects(loadAuthoredAthlete(),/Eala head\/body registration mismatch/);
 assert.equal(eala.meshes().find(m=>m.rig).skin,retainedSkin,'Mismatched facial paint cannot replace the verified character');
}finally{globalThis.fetch=fetchAsset;}
let poses=0,anchors=0;
for(const spec of tourPlayers)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 const c=new Character(spec,new Vec3(1,0,6),new Navigation([]),{});c.yaw=c.targetYaw=yaw;c.matchCompetitor=true;c.setAnimation('ready');for(let i=0;i<60;i++)c.update(1/60);
 const forward=new Vec3(Math.sin(yaw),0,Math.cos(yaw)),right=Vec3.cross(forward,new Vec3(0,1,0));
 for(const stroke of ['swingForehand','swingBackhand','serve']){
  c.triggerShot(stroke,c.position.clone().add(forward.clone().scale(9)));const hand=spec.handedness==='left'?'L':'R';
  for(let i=0;i<50;i++){c.update(1/60);const p=c.analysisPose(),plant=c.debugKinematics().strokePlant;if(plant?.weight>.999999)assert(Vec3.sub(p['foot'+plant.foot],plant.anchor).len()<1e-6,'Public plant label follows the anatomical shoe');assert(Vec3.dot(Vec3.sub(p.shoulderR,p.shoulderL),new Vec3(-Math.cos(p.torsoYaw),0,Math.sin(p.torsoYaw)))>.1,`${spec.id}/${stroke}/${yaw}/${i}: public shoulders retain anatomical sides`);assert(Vec3.sub(p.racketGrip,p['hand'+hand]).len()<1e-6,'Correct anatomical hand owns racket');const meshes=c.meshes();assert(meshes.filter(m=>m.skin).every(m=>m.boneMatrices.every(Number.isFinite)));if(spec.handedness==='left'){const mesh=meshes.find(m=>m.rig),rig=mesh.rig;for(const side of ['L','R']){const q=transformPoint(mesh.boneMatrices.subarray(BONE['hand'+side]*16,BONE['hand'+side]*16+16),rig.bind['wrist'+side]),world=transformPoint(compose(mesh.position,mesh.rotation),new Vec3(q.x,q.y,q.z));assert(Vec3.sub(new Vec3(world.x,world.y,world.z),p['wrist'+(side==='L'?'R':'L')]).len()<2e-6,'Eala’s visible wrist and analytical wrist agree');}if(i===25){
    const frame=captureFrame(c,0,null),visor=frame.body.filter(m=>m.skin?.id.startsWith('tennis-visor-'));
    assert.equal(visor.length,2,'Recorded strokes retain the visor');
    for(const m of visor){
     const model=compose(m.position,m.rotation,m.scale);
     for(let v=0;v<m.skin.positions.length;v+=87){
      const source=new Vec3(...m.skin.positions.slice(v,v+3)),posed=m.rig?transformPoint(m.boneMatrices.subarray(BONE.head*16,(BONE.head+1)*16),source):source;
      const q=transformPoint(model,new Vec3(posed.x,posed.y,posed.z));
      assert(Vec3.sub(new Vec3(q.x,q.y,q.z),p.head).len()<.32,'Visor remains attached through head turns and serve pitch');
     }
    }
   }
  }if(stroke==='serve')assert(Vec3.sub(c.serveTossPoint(),p['hand'+(hand==='L'?'R':'L')]).len()<1e-6,'Opposite hand tosses');poses++;}
 }
 c.clearShotIntent();c.setAnimation('ready');for(let i=0;i<60;i++)c.update(1/60);c.steerOnCourt(c.position.clone().add(right.clone().scale(5)),c.position.clone().add(forward.clone().scale(8)));let last;
 for(let i=0;i<70;i++){c.update(1/60);const k=c.debugKinematics();if(last)for(const side of ['left','right'])if(k[side+'FootPlanted']&&last[side+'FootPlanted']){assert(Math.hypot(k[side+'Foot'].x-last[side+'Foot'].x,k[side+'Foot'].z-last[side+'Foot'].z)<1e-6,`${spec.id}/${yaw}/${i}/${c.state}: support shoe cannot skate`);anchors++;}last=k;}
}
for(const spec of tourPlayers)for(const z of [-6,6])for(const x of [-1,1]){const c=new Character(spec,new Vec3(0,0,z),new Navigation([]),{}),ball={active:true,velocity:new Vec3(),position:new Vec3(x*Math.sign(z)*c.handednessSign,1,z)};assert.equal(InteractiveMatchSystem.prototype.strokeFor.call({ball,timeToStrikePlane:InteractiveMatchSystem.prototype.timeToStrikePlane},c),x>0?'swingForehand':'swingBackhand');}
const targets={};for(const spec of tourPlayers){const profile=CHAMPIONSHIP_OPPONENTS[spec.id],player={position:new Vec3(2,0,6.2),handednessSign:1},state={player,opponentProfile:profile,shotSequence:2,rallyLength:8,input:{movement:()=>({x:0})},ball:{radius:.08},opponentDrop:InteractiveMatchSystem.prototype.opponentDrop};targets[spec.id]=InteractiveMatchSystem.prototype.targetFor.call(state,'opponent','clean');}
assert(targets.alcaraz.z<2&&targets.sinner.z>3.8&&targets.eala.x!==targets.sinner.x,'Profiles produce different tactical shots, not just different names');
for(const hand of [-1,1]){
 const player={position:new Vec3(1,0,6.2),handednessSign:hand},state={player,opponentProfile:CHAMPIONSHIP_OPPONENTS.eala,shotSequence:2,rallyLength:8,input:{movement:()=>({x:0})},ball:{radius:.08}};
 const target=InteractiveMatchSystem.prototype.targetFor.call(state,'opponent','clean');
 assert((target.x-1)*hand<0,'Eala builds pressure into the receiver’s anatomical backhand corner');
 player.position.x=1-hand*1.8;
 const open=InteractiveMatchSystem.prototype.targetFor.call(state,'opponent','clean');
 assert((open.x-1)*hand>0,'Once the receiver is pinned, Eala uses the open court');
 for(const offset of [-.9,.9]){
  player.position.x=1+offset;
  const placed=InteractiveMatchSystem.prototype.targetFor.call(state,'opponent','clean');
  assert((placed.x-1)*offset<0,'A receiver displaced from centre leaves an open half regardless of handedness');
 }
}
assert(CHAMPIONSHIP_OPPONENTS.eala.courtDepth<6.4,'Eala receives inside the baseline while the existing landing predictor still allows retreat');
assert.equal(new Set(tourPlayers.map(s=>s.shirt)).size,3);console.log(JSON.stringify({poses,anchors,targets}));

for(const spec of tourPlayers){const guest=new Character(spec,new Vec3(),new Navigation([]),{});assert.doesNotThrow(()=>Game.prototype.quietLife.call({characters:[guest],mind:{states:{}}}),'Tour guests do not enter member-only social routines');const context=characterContext(guest,{activities:{active:[]}});assert(context.actions.some(a=>a.id==='challenge'));assert(!context.actions.some(a=>a.id==='connect'||a.id==='tea'));}
