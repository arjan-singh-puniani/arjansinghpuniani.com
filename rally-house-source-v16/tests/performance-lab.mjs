import assert from 'node:assert/strict';
import {Vec3} from '../dist/rendering/Math3D.js';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {World} from '../dist/world/World.js';
import {COURT} from '../dist/tennis/CourtGeometry.js';
import {angle,metric,value,summary,captureFrame,detachedBody,MotionRecorder,ReplayTimeline,measurementRays,MEASUREMENTS} from '../dist/analysis/MotionCapture.js';
import {demonstration} from '../dist/analysis/LabDemonstrations.js';
import {PerformanceLab,rod,COURT_OVERLAY} from '../dist/analysis/PerformanceLab.js';
import {simulation} from '../qa/sim-harness.mjs';
import {CameraController} from '../dist/rendering/CameraController.js';
import fs from 'node:fs';
import {loadAuthoredAthlete} from '../dist/animation/AuthoredAthlete.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';
import {strokeReview} from '../dist/analysis/ServeSnapshots.js';

const spec={id:'player',name:'Player',role:'Founder',shirt:'#d89a77',skin:'#d3a17d',hair:'#3e332b',playStyle:'',goal:''};
const a=new Vec3(1,0,0),v=new Vec3(),b=new Vec3(0,1,0);
assert.equal(angle(a,v,b),90);assert.equal(angle(a,v,a),0);assert.equal(angle(a,v,new Vec3(-1,0,0)),180);
assert.equal(angle(v,v,b),null);assert.equal(angle(new Vec3(Infinity,0,0),v,b),null);
const clips=['gait','forehand','serve'].map(k=>demonstration(k,spec));
function checkFraming(replays){
for(const [width,height,panelTop,panelLeft=12] of [[490,769,388],[390,844,436],[800,600,282],[1280,800,104,876],[1024,768,104,620],[844,390,82,522]])for(const clip of replays)for(const mode of ['body','combined']){
 const canvas={clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({left:0,top:0,width,height})},camera=new CameraController(canvas),timeline=new ReplayTimeline(clip);timeline.mode=mode;camera.setAspect(width/height);
 const snapshots=strokeReview(clip)?.snapshots??[],sidePanel=panelLeft>width/2;
 const lab={timeline,camera,canvas,snapshotCards:snapshots,cameraBodyLift:Math.max(0,Math.min(.7,Math.max(...clip.frames.map(f=>f.pose.head.y-f.root.y))-1.85)),layer:{querySelector:()=>({getBoundingClientRect:()=>({bottom:56})})},panel:{getBoundingClientRect:()=>({top:panelTop,left:panelLeft})},transport:{getBoundingClientRect:()=>({top:height-90})},trackCamera:PerformanceLab.prototype.trackCamera};
 PerformanceLab.prototype.frameCamera.call(lab);
 for(const f of clip.frames){PerformanceLab.prototype.trackCamera.call(lab,f);camera.target=camera.desiredTarget.clone();camera.distance=camera.desiredDistance;camera.azimuth=camera.desiredAzimuth;camera.elevation=camera.desiredElevation;camera.update(0);
  if(width>850&&mode!=='body'&&!clip.frames.some(f=>f.contact&&f.state==='serve'))continue;
  const points=[f.pose.head.clone().add(new Vec3(0,.24,0)),f.pose.footL,f.pose.footR,f.pose.handL,f.pose.handR];
  if(clip.frames.some(f=>f.contact&&f.state==='serve'))points.push(f.pose.racketCenter.clone().add(new Vec3(0,.65,0)));
  for(const p of points){const projected=camera.project(p);assert(projected.y>56&&projected.y<(sidePanel?height-90:panelTop),`${width}×${height}/${mode}/${clip.kind}: body and overhead racket must clear header and controls (y=${projected.y})`);assert(projected.x>12&&projected.x<(sidePanel?panelLeft:width)-12,'The body must also clear the viewport sides and analysis panel');}
 }
}
}
checkFraming(clips);
for(const [width,height,panelTop,panelLeft] of [[390,844,385,12],[320,568,228,12],[800,600,246,12],[1440,900,100,1036],[1024,768,100,620],[844,390,82,522]]){
 const canvas={clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({left:0,top:0,width,height})},camera=new CameraController(canvas),timeline=new ReplayTimeline(clips[1]);timeline.mode='court';camera.setAspect(width/height);
 const lab={timeline,camera,canvas,layer:{querySelector:()=>({getBoundingClientRect:()=>({bottom:60})})},panel:{getBoundingClientRect:()=>({top:panelTop,left:panelLeft})},transport:{getBoundingClientRect:()=>({top:height-90})},trackCamera:PerformanceLab.prototype.trackCamera};
 PerformanceLab.prototype.frameCamera.call(lab);camera.target=camera.desiredTarget.clone();camera.distance=camera.desiredDistance;camera.azimuth=camera.desiredAzimuth;camera.elevation=camera.desiredElevation;camera.update(0);
 for(const x of [-1,1])for(const z of [-1,1]){
  const p=camera.project(new Vec3(COURT.centerX+x*COURT.doublesHalfWidth,0,z*COURT.halfLength)),side=panelLeft>width/2;
  assert(p.x>12&&p.x<(side?panelLeft:width)-12&&p.y>68&&p.y<(side?height-90:panelTop)-8,`${width}×${height}: the full court clears the panel, header and transport`);
 }
}

{
 const previousFetch=globalThis.fetch,previousImage=globalThis.Image;
 try{globalThis.fetch=async url=>new Response(fs.readFileSync(new URL(url)));globalThis.Image=class{naturalWidth=1024;naturalHeight=1024;async decode(){}};await loadAuthoredAthlete();
  for(const avatar of ['taylor','arjan']){
   checkFraming(['gait','forehand','serve'].map(kind=>demonstration(kind,playerSpec(avatar))));
   const actor=new Character(playerSpec(avatar),new Vec3(),new Navigation([]),{}),live=actor.meshes().filter(m=>'skin' in m),captured=detachedBody(live),next=detachedBody(live);
   const unique=new Set(live.map(m=>m.boneMatrices));assert(unique.size<live.length,'Exercise shared live palettes');
   assert.equal(new Set(captured.map(m=>m.boneMatrices)).size,unique.size,'Capture retains one detached copy per live palette');
   for(let i=0;i<live.length;i++){
    assert.notEqual(captured[i].boneMatrices,live[i].boneMatrices);assert.notEqual(captured[i].boneMatrices,next[i].boneMatrices);
    assert.deepEqual(captured[i].boneMatrices,live[i].boneMatrices);
    for(let j=0;j<live.length;j++)assert.equal(captured[i].boneMatrices===captured[j].boneMatrices,live[i].boneMatrices===live[j].boneMatrices,'Only genuinely shared palettes may share their captured copy');
   }
  }
 }finally{globalThis.fetch=previousFetch;globalThis.Image=previousImage;}
}
for(const clip of clips){
 const t=new ReplayTimeline(clip),s=summary(clip);assert(s.duration>3);
 assert(clip.frames.every((f,i)=>!i||f.time>clip.frames[i-1].time));
 for(const f of clip.frames){
  for(const j of ['knee','hip','shoulder','elbow']){const n=metric(f,j);assert(n!==null&&n>=0&&n<=180);}
  assert.equal(value({...f,pose:{...f.pose,footR:new Vec3(0,NaN,0)}},'ankle'),null,'A missing height is not a fabricated zero');
  assert.equal(metric(f,'ankle'),null,'A rig without a toe/heel cannot fabricate ankle flexion');
  assert.equal(value(f,'ankle'),f.pose.footR.y);
  for(const j of ['knee','elbow','hip','shoulder'])assert(Math.abs(angle(...measurementRays(f.pose,j))-metric(f,j))<1e-6,'The displayed arc measures the same angle as the number');
  assert.equal(measurementRays(f.pose,'ankle'),null);assert.equal(MEASUREMENTS.ankle.unit,'cu');
  for(const part of f.body){assert(Object.values(part.position).every(Number.isFinite));if('skin' in part)assert(part.boneMatrices.every(Number.isFinite));}
  t.seek(f.time);assert.equal(t.frame,f,'Avatar, metric, ball and events resolve to one recorded sample');
 }
 t.seek(-1);assert.equal(t.time,t.start);t.seek(1000);assert.equal(t.time,t.end);assert.equal(t.frame,clip.frames.at(-1));t.seek(NaN);assert.equal(t.time,t.end);
 t.seek(t.start);t.playing=false;t.update(.1,true);assert.equal(t.time,t.start);
 if(clip.kind==='gait'){assert(s.distance>5&&s.distance<5.6);assert(s.steps>=8);assert(s.cadence>100&&s.cadence<210);assert(s.stride>0);assert(s.stance.every(n=>n>10&&n<90));}
 else{assert.equal(s.contacts,1);assert.equal(s.bounces,1);assert.equal(s.cadence,null);const f=clip.frames.find(f=>f.contact);assert(Vec3.sub(f.ball,f.pose.racketCenter).len()<1e-6,'Ball release belongs to the captured racket');t.seek(f.time);t.playing=true;t.update(.05,true);assert(Math.abs(t.time-f.time-.011)<1e-9);}
}
assert.throws(()=>new ReplayTimeline({...clips[0],frames:[]}),/samples/);
assert.throws(()=>new ReplayTimeline({...clips[0],frames:[clips[0].frames[0],clips[0].frames[0]]}),/samples/);
const gap=new ReplayTimeline({...clips[0],frames:[clips[0].frames[0],{...clips[0].frames[1],time:3}]});gap.seek(1.5);assert.equal(gap.frame,null,'A replay gap must remain missing');
assert.equal(summary(gap.clip).distance,0,'Missing intervals cannot invent travelled distance');assert.equal(summary(gap.clip).cadence,null);
const lensTimeline=new ReplayTimeline(clips[1]),lens={timeline:lensTimeline,contactLens:true,separateRig:false};
for(const frame of clips[1].frames){lensTimeline.seek(frame.time);assert.equal(PerformanceLab.prototype.rigOffset.call(lens,false).len(),0,'Every default sample remains registered, including contact');assert.equal(PerformanceLab.prototype.rigOffset.call(lens,true).len(),0);}
lens.separateRig=true;for(const frame of clips[1].frames){lensTimeline.seek(frame.time);assert.equal(PerformanceLab.prototype.rigOffset.call(lens,false).x,.85,'Explicit separation stays still throughout the replay');assert.equal(PerformanceLab.prototype.rigOffset.call(lens,true).x,.85);}
const c=new Character(spec,new Vec3(),new Navigation([]),{}),snapshot=captureFrame(c,0,null),position=snapshot.body[0].position.clone(),bones=snapshot.body.find(m=>'skin' in m).boneMatrices.slice();
c.position.set(4,0,3);c.triggerShot('serve',new Vec3(0,0,-4));c.update(.2);assert.deepEqual(snapshot.body[0].position,position);assert.deepEqual(snapshot.body.find(m=>'skin' in m).boneMatrices,bones);
const r=new MotionRecorder();for(let i=0;i<6000;i++){if(i%37===0)r.markContact();r.record(1/60,c,c.racketContactPoint());}assert.equal(r.clip.frames.length,r.capacity);assert(r.clip.frames.some(f=>f.contact));assert(r.clip.frames[0].time>80);
r.reset();assert.equal(r.clip.frames.length,0);r.record(NaN,c,null);assert.equal(r.clip.frames.length,0);r.markBounce();r.record(1/120,c,null);assert.equal(r.clip.frames.length,1);assert(r.clip.frames[0].bounce);
const world=new World(),station=world.objects.find(o=>o.id==='performanceLab');assert(station?.selection);assert(world.nav.isBlocked(station.position.x,station.position.z));assert(!world.nav.isBlocked(station.careSpot.x,station.careSpot.z));assert.equal(world.identity.actions(station,800)[0].id,'analyze');
const court=world.meshes.find(m=>m.material==='court');assert(court,'Authoritative court surface exists');
const courtTop=court.position.y+court.scale.y/2,lines=world.meshes.filter(m=>m.id==='court-line');assert(lines.length>8);
assert(COURT_OVERLAY.coverage-COURT_OVERLAY.coverageThickness/2>courtTop,'Coverage must clear the actual floor');
for(const line of lines){assert(COURT_OVERLAY.coverage+COURT_OVERLAY.coverageThickness/2<line.position.y-line.scale.y/2,'Court markings remain above coverage');assert(COURT_OVERLAY.path-.014>line.position.y+line.scale.y/2,'Paths and event rings clear the court markings');}
const g=simulation();g.performanceLab={active:true};const prior=g.clock.minutes,root=g.player.position.clone();for(let i=0;i<100;i++)g.updateFixed(1/60);assert(g.clock.minutes>prior);assert.deepEqual(g.player.position,root,'Read-only pose review does not teleport the live player');
for(const end of [new Vec3(1,2,3),new Vec3(0,-1,0),new Vec3()]){const m=rod(new Vec3(),end,'#fff');assert(Object.values(m.rotation).every(Number.isFinite));}
console.log('Performance Lab PASS: synchronized poses/metrics/events, three real-solver demos, gap abstention, contact authority, bounded capture, snapshot isolation, gait metrics and persistent live simulation.');

{
 const timeline=new ReplayTimeline(clips[1]),review=strokeReview(clips[1]);timeline.mode='body';timeline.playing=false;timeline.seek(review.contact.time);
 const lab={active:true,timeline,review,phone:null,contactLens:false,refresh(){},invalidate(){},camera:{aspect:1},canvas:{clientWidth:800,clientHeight:600},lastAspect:1,lastWidth:800,lastHeight:600,trackCamera(){}};
 Object.defineProperty(lab,'viewFrames',Object.getOwnPropertyDescriptor(PerformanceLab.prototype,'viewFrames'));
 PerformanceLab.prototype.togglePlay.call(lab);assert.equal(timeline.time,review.frames[0].time,'Replay begins at this shot’s observed start');
 const start=timeline.time;PerformanceLab.prototype.update.call(lab,.1,false);assert(Math.abs(timeline.time-start-.1)<1e-9,'1× is genuinely 1× without hidden contact slowdown');
 for(let i=0;i<100;i++)PerformanceLab.prototype.update.call(lab,.1,false);
 assert.equal(timeline.time,review.frames.at(-1).time);assert.equal(timeline.playing,false,'Replay stops at the observed finish');
 PerformanceLab.prototype.togglePlay.call(lab);assert.equal(timeline.time,review.frames[0].time,'Replay can repeat the same shot');
 timeline.speed=.25;PerformanceLab.prototype.update.call(lab,.1,false);assert(Math.abs(timeline.time-start-.025)<1e-9,'Quarter speed matches its label');
 timeline.seek(review.frames[0].time);PerformanceLab.prototype.key.call(lab,{key:'ArrowLeft',target:lab.canvas,preventDefault(){}});assert.equal(timeline.time,review.frames[0].time,'Keyboard scrubbing cannot cross into a different shot');
 timeline.seek(review.frames.at(-1).time);PerformanceLab.prototype.key.call(lab,{key:'ArrowRight',target:lab.canvas,preventDefault(){}});assert.equal(timeline.time,review.frames.at(-1).time);
 timeline.mode='court';assert.equal(lab.viewFrames,timeline.clip.frames,'Footwork retains the whole recording');
 timeline.mode='body';timeline.clip={...timeline.clip,kind:'phone'};lab.phone={url:'blob:recording'};assert.equal(lab.viewFrames,timeline.clip.frames,'Native phone video keeps its full synchronized timeline');
 lab.phone=null;lab.review={...review,frames:[review.contact]};timeline.playing=false;PerformanceLab.prototype.togglePlay.call(lab);assert.equal(timeline.playing,false,'A lone contact frame cannot fabricate motion');
}

{
 const shot=strokeReview(clips[1]),clip={...clips[1],frames:clips[1].frames.map(f=>f.time<shot.frames[0].time?{...f,pose:{...f.pose,racketCenter:new Vec3(1000,1000,1000)}}:f)};
 const timeline=new ReplayTimeline(clip);timeline.mode='body';timeline.seek(shot.contact.time);
 const lab={active:true,timeline,review:strokeReview(clip),contactLens:false,separateRig:false,renderKey:'',cached:[],rigOffset:PerformanceLab.prototype.rigOffset};
 assert(!PerformanceLab.prototype.meshes.call(lab,false).some(m=>m.color==='#e8c889'),'The default joint view keeps unrelated path graphics out of the measurement');
 lab.separateRig=true;lab.renderKey='';const trails=PerformanceLab.prototype.meshes.call(lab,false).filter(m=>m.color==='#e8c889');
 assert(trails.length>0,'The selected stroke retains its recorded racket path');
 assert(trails.every(m=>m.position.x<50&&m.position.y<50),'An unrelated earlier racket position cannot spill into the selected shot’s trail');
}

// Off-axis panel framing preserves a court-height eye and geometry-aligned picking.
{
 const {CameraController}=await import('../dist/rendering/CameraController.js');
 const canvas={getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})},camera=new CameraController(canvas);
 camera.target.set(1,1.2,4);camera.distance=8;camera.azimuth=2.95;camera.elevation=.12;camera.update(0);
 const prior=camera.captureState(),eye=camera.position.clone();camera.projectionOffset.set(-.3,.5,0);
 const screen=camera.project(camera.target),ray=camera.rayFromScreen(screen.x,screen.y),toward=camera.target.clone().sub(ray.origin).normalize();
 assert.deepEqual(camera.position,eye,'Making room for controls cannot lower the camera into furniture');
 assert(Math.abs(screen.x-390*.35)<.001&&Math.abs(screen.y-844*.25)<.001);
 assert(Vec3.dot(ray.dir,toward)>.999999,'Picking follows the off-axis projection');
 camera.restoreState(prior);assert.deepEqual(camera.captureState(),prior,'Lens framing restores with the complete camera state');
}
