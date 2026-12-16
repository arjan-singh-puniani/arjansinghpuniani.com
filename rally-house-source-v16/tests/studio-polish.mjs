import {COURT_MAX_X} from '../dist/tennis/CourtGeometry.js';
import assert from 'node:assert/strict';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {World} from '../dist/world/World.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {CameraController} from '../dist/rendering/CameraController.js';
import {ChampionshipCameraRig} from '../dist/tennis/ChampionshipCameraRig.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';
import {CHAMPIONSHIP_TUNING as tuning} from '../dist/tennis/ChampionshipTuning.js';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {BallPhysics} from '../dist/tennis/BallPhysics.js';
import {interactionWitnesses,touchForDecor} from '../dist/simulation/ClubInteractions.js';
import {Game} from '../dist/Game.js';

{
 const g=Object.create(Game.prototype);
 Object.assign(g,{settings:{visuals:'auto'},renderer:{renderScale:1},frameSamples:[],fastFrameWindows:0,player:{state:'idle'},camera:{settled:true},championship:{active:false},performanceLab:{active:false}});
 const frames=(dt,n=60)=>{for(let i=0;i<n;i++)g.adaptResolution(dt);};
 frames(1/60,600);assert.equal(g.renderer.renderScale,1,'Smooth play retains full resolution');
 frames(.041,59);assert.equal(g.renderer.renderScale,1,'Short bursts cannot change quality');
 frames(.041,1);assert.equal(g.renderer.renderScale,.92,'Sustained phone slowdown adapts before 18 fps');
 frames(.041,600);assert.equal(g.renderer.renderScale,.64,'Pixel density remains bounded');
 frames(1/60,359);assert.equal(g.renderer.renderScale,.64,'Recovery waits to avoid repeated sharpness changes');
 frames(1/60,1);assert.equal(g.renderer.renderScale,.68,'Stable recovery restores detail gradually');
 frames(.019,600);assert.equal(g.renderer.renderScale,.68,'The hysteresis band holds detail without oscillation');
 frames(1/60,59);g.adaptResolution(2);assert.equal(g.frameSamples.length,0);assert.equal(g.fastFrameWindows,0);
 assert.equal(g.renderer.renderScale,.68,'A resume stall does not reduce resolution');
 frames(1/60,6000);assert.equal(g.renderer.renderScale,1,'Recovery never exceeds full resolution');
 frames(.15,600);assert.equal(g.renderer.renderScale,.64,'Sustained severe slowdown still adapts');
 g.renderer.renderScale=1;g.frameSamples=[];g.fastFrameWindows=0;
 for(let i=0;i<60;i++)g.adaptResolution(i%2?1/30:1/60);
 assert.equal(g.renderer.renderScale,.92,'Repeated missed refreshes must reduce GPU pixel load before motion stays at 40 fps');
 g.renderer.renderScale=1;
 frames(1/60,54);frames(1/30,6);
 assert.equal(g.renderer.renderScale,.92,'Regular dropped frames trigger relief even when the 18.3 ms average looks acceptable');
 for(let window=0;window<6;window++){frames(1/60,58);frames(1/30,2);}
 assert.equal(g.renderer.renderScale,.92,'Intermittent misses cannot prematurely restore detail');
 frames(1/60,360);
 assert(Math.abs(g.renderer.renderScale-.96)<1e-12,'Six genuinely smooth windows restore detail gradually');
 for(const [object,key,value] of [[g.player,'state','walk'],[g.camera,'settled',false],[g.championship,'active',true],[g.performanceLab,'active',true]]){
  const previous=object[key];object[key]=value;g.renderer.renderScale=.72;g.fastFrameWindows=0;
  frames(1/60,600);assert.equal(g.renderer.renderScale,.72,'Detail recovery cannot interrupt walking, camera movement, tennis or replay');
  frames(1/30,60);assert.equal(g.renderer.renderScale,.64,'Active controls never block relief from sustained slowdown');object[key]=previous;
 }
 frames(1/60,360);assert.equal(g.renderer.renderScale,.68,'Recovery resumes after six quiet smooth windows');
 g.renderer.renderScale=.64;g.settings.visuals='detail';g.adaptResolution(.041);assert.equal(g.renderer.renderScale,1,'Full-detail preference is respected');
}
{
 const camera=new CameraController({getBoundingClientRect:()=>({width:1280,height:800,left:0,top:0})});
 assert(camera.settled);
 for(const move of [()=>camera.rotate(-100),()=>camera.pan(80,40),()=>camera.zoom(-3),()=>camera.cycleView()]){
  move();assert(!camera.settled,'Pending input prevents a resolution increase');
  camera.update(1/60);assert(!camera.settled,'Camera spring motion remains protected after input ends');
  for(let i=0;i<240;i++)camera.update(1/60);assert(camera.settled,'Camera can recover detail after settling');
 }
 camera.rotate(100);camera.update(1/60);camera.azimuth=camera.desiredAzimuth;camera.pin();
 assert(camera.settled,'Reduced-motion snapping clears residual spring velocity');
}
const actor=(id,x,z)=>new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(x,0,z),new Navigation(),{});
function match(id='leo'){
 const p=actor('player',1,5),o=actor(id,1,-5),input=new MatchInput(),hits=[];
 const m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS[id],input,{onHit:q=>hits.push(q)});
 const tick=(dt=1/60)=>{p.update(dt);o.update(dt);m.update(dt)};
 input.setEnabled(true);m.startPoint('player');return {p,o,input,m,hits,tick};
}
for(const reduced of [false,true]){
 const camera=new CameraController({getBoundingClientRect:()=>({width:1280,height:800,left:0,top:0})});
 camera.focus(-3,2,31);camera.rotate(-50);camera.update(.016);
 const before=camera.captureState(),rig=new ChampionshipCameraRig(camera);rig.begin();
 const p=new Vec3(1,0,5),o=new Vec3(1,0,-5);
 const angles=[];for(let i=0;i<120;i++){rig.update('matchIntro',p,o,null,1.6,1/60);camera.update(1/60);angles.push(camera.azimuth);}
 assert(Math.abs(angles[0]-angles.at(-1))>.35,'Camera must visibly orbit');
 rig.beginReturn();rig.update('club',p,o,null,1.6,.05);rig.restoreClubView(reduced);
 assert.deepEqual(camera.captureState(),before,'All camera springs and framing must restore exactly');
}
for(const hz of [30,60,120]){
 const {p,input,m,tick}=match();input.setTouchMovement(1,0);const steps=[];
 for(let i=0;i<hz*.8;i++){const before=p.position.x;tick(1/hz);steps.push({distance:p.position.x-before,x:p.position.x});}
 assert(steps.slice(Math.ceil(hz*.25)).every(v=>v.distance>0||v.x>=COURT_MAX_X-.15-.055),'Held movement has no stop/start gaps');
 input.setTouchMovement(-1,0);for(let i=0;i<hz*.25;i++)tick(1/hz);assert(m.movementX<-.85,'Fast reversal');
 input.setTouchMovement(0,0);for(let i=0;i<hz;i++)tick(1/hz);const x=p.position.x;for(let i=0;i<hz/2;i++)tick(1/hz);assert(Math.abs(p.position.x-x)<.01,'Release must stop drift');
 m.stop();assert.equal(p.getCourtSpeedScale(),1);
}
for(const id of Object.keys(CHAMPIONSHIP_OPPONENTS)){
 const {m,p,o,input,hits,tick}=match(id);input.queueSwing();let released=false;
 for(let i=0;i<120;i++){
  tick();if(m.ball.active&&!released){released=true;assert(Vec3.sub(m.ball.position,p.racketContactFrame().center).len()<.4,'Launch comes from string bed');}
 }
 assert(released&&hits.length>=1,`${id}: animated serve releases`);
 assert(o.meshes().some(v=>v.skin?.id==='arjan-aero-frame-v1'&&v.material==='metal'),'Every competitor has a racket');
 m.stop();assert.equal(p.matchCompetitor,false);assert.equal(o.matchCompetitor,false);assert.equal(o.getCourtSpeedScale(),1);
}
// A broken contact geometry cannot emit a fake strike or launch.
{
 const {m,p,input,hits,tick}=match();const live=p.racketContactFrame.bind(p);let count=0;
 p.racketContactFrame=()=>{const f=live();f.center.x+=(count++%2)*100;return f;};input.queueSwing();
 for(let i=0;i<100;i++)tick();assert.equal(hits.length,0);assert.equal(m.ball.active,false);
}
let flights=0;
for(const side of ['player','opponent'])for(const quality of ['perfect','clean','defensive'])for(let seed=0;seed<30;seed++){
 const {m}=match();m.shotSequence=seed;m.rallyLength=8;
 const target=m.targetFor(side,quality),b=new BallPhysics(),z=side==='player'?5:-5;
 b.launch(new Vec3(-1+seed%4,1.05,z),target,m.flightTimeFor(side,quality));
 let bounced=false;
 for(let i=0;i<180;i++){const e=b.update(1/120);assert(!e.net,`${quality}: good hit must clear net`);if(e.bounced){assert(Math.abs(b.position.z)<5.5);assert(b.position.x>-3.25&&b.position.x<5.25);bounced=true;break;}}
 assert(bounced);flights++;
}
const world=new World(),day=world.lighting(720),night=world.lighting(1250),sport=world.lighting(1250,1);
assert(night.sunColor[0]<day.sunColor[0]*.2,'Sun energy falls after dark');
assert(night.pointLights[2].intensity>day.pointLights[2].intensity*2,'Evening warms practicals');
assert.deepEqual(sport,night,'Presentation mode cannot change time/weather lighting');
world.triggerInteraction('bell',.1,new Vec3());world.dynamicMeshes(0,1250,undefined,1/60,0,performance.now()/1000+1);assert.equal(world.interactionFx.size,0,'Reduced-motion effects expire');
const a=actor('leo',0,0),b=actor('nia',1,0),c=actor('coach',2,0),times=new Map();a.setAnimation('idle');b.setAnimation('watch');c.setAnimation('watch');
assert.deepEqual(interactionWitnesses([a,b,c],new Vec3(),id=>id==='coach',times,0),[a,b]);
a.glanceAt(new Vec3(2,1,0),.5);for(let i=0;i<40;i++)a.update(1/60);assert.equal(a.targetLook,undefined);
times.set('leo',0);assert(!interactionWitnesses([a,b],new Vec3(),()=>false,times,3).includes(a));
for(const type of ['bench','plant','lamp','basket','racketRack','towelRack','scoreboard'])assert(touchForDecor(type).effect);
assert(tuning.ballVisualDiameter>=.12&&tuning.ballVisualDiameter<=.16,'The ball stays proportional to the player and racket');
assert(tuning.ballHaloDiameter>tuning.ballVisualDiameter&&tuning.ballHaloDiameter<.26,'Visibility halo cannot become a second large solid ball');
console.log(`Studio regressions pass: camera restoration, movement at 3 rates, 4 competitors, contact authority, ${flights} safe flights, lighting, gaze cleanup, decor.`);
// Real Game interaction transaction: approach, embodied action, persistence, release.
const {simulation}=await import('../qa/sim-harness.mjs');
{
 const g=simulation();g.touchRuns=new Map();g.witnessTimes=new Map();g.observationStarted=true;g.everyday.next=1e9;g.history.nextSocial=g.history.nextObject=1e9;
 g.player.position.set(-8,0,3.2);g.player.path=[];
 for(const c of g.characters){c.yieldUntil=1e9;c.path=[];c.setAnimation('idle');}
 const {CLUB_TOUCHES}=await import('../dist/simulation/ClubInteractions.js');
 g.startClubTouch('reception','Front desk',new Vec3(-9,0,4.8),CLUB_TOUCHES.reception);
 assert(g.activities.busy('player'));let active=false;
 for(let i=0;i<1500&&g.activities.busy('player');i++){g.updateFixed(1/60);active||=g.activities.active.some(a=>a.kind==='touch'&&a.phase==='active');}
 assert(active);assert(g.activities.history.some(a=>a.kind==='touch'&&a.phase==='completed'));
 assert.equal(g.touchRuns.size,0);assert.equal(g.player.socialProp,null);assert.equal(g.player.targetLook,undefined);
 const spectator=g.characters.find(c=>c.id==='leo');spectator.setAnimation('watch');g.waitingForPlace.set('leo','court-qa');
 g.rally.enabled=true;g.rally.ball.active=true;g.rally.ball.position.set(2,1,3);g.updateSpectatorAttention();
 assert.deepEqual(spectator.targetLook,g.rally.ball.position);
 g.rally.ball.active=false;g.updateSpectatorAttention();assert.deepEqual(spectator.targetLook,new Vec3(1,1,0));
}
// A legal first bounce owns the outcome, even when the unreturned ball leaves bounds.
{
 const {m}=match();let outcome;
 m.callbacks.onPoint=(winner,reason)=>outcome={winner,reason};
 m.flightHitter='player';m.receiver='opponent';m.firstBounceSeen=true;m.rallyLength=2;
 m.ball.active=true;m.ball.position.set(1,.10,-6.98);m.ball.velocity.set(0,-1,-4);m.ball.bounces=1;
 m.update(1/60);assert.equal(outcome.winner,'player');assert.notEqual(outcome.reason,'long');
}
// Serving acknowledges immediately, keeps the toss planted, then accepts held recovery steering.
{
 const {m,p,input,tick}=match();input.setTouchMovement(1,0);input.queueSwing();
 tick();assert.equal(p.state,'serve','Serve input is acknowledged on the first update');
 for(let i=0;i<11;i++)tick();assert.equal(p.state,'serve');assert(Math.abs(p.position.x-1)<.02,'Do not run away from a released serve toss');
 for(let i=0;i<Math.ceil((p.shotContactTime('serve')+.45)*60);i++)tick();assert(p.position.x>2,'Held steering resumes through recovery');m.stop();
}
console.log('Game-level tactile transaction, spectator tracking, legal-bounce scoring and movement-through-stroke pass.');
const {ClubAtmosphere}=await import('../dist/rendering/ClubAtmosphere.js');
{
 const atmosphere=new ClubAtmosphere(),world=new World();const initial=atmosphere.update(world.lighting(720),1/60).ambient;
 world.weather='rain';const target=world.lighting(720).ambient,one=atmosphere.update(world.lighting(720),1/60).ambient;
 assert(one<initial&&one>target,'Weather lighting eases instead of toggling');
 for(let i=0;i<300;i++)atmosphere.update(world.lighting(720),1/60);
 assert(Math.abs(atmosphere.current.ambient-target)<.0001);
}

// Ball feel: first landing stays fixed, rebound gains height, contact stays real.
{
 const original=new BallPhysics(),springier=new BallPhysics();springier.restitution=tuning.ballRestitution;
 for(const ball of [original,springier])ball.launch(new Vec3(1,1.1,5),new Vec3(1,.09,-2.95),1.06);
 let reboundBefore=0,reboundAfter=0;
 for(let i=0;i<240;i++){
  const a=original.update(1/120),b=springier.update(1/120);
  if(a.bounced){assert(b.bounced);assert.deepEqual(original.position,springier.position);reboundBefore=original.velocity.y;reboundAfter=springier.velocity.y;break;}
 }
 assert(reboundAfter>reboundBefore*1.1&&reboundAfter<reboundBefore*1.2,'Springier rebound without a new landing target');
 const {m,p,tick}=match();m.firstBounceSeen=true;m.prepareShot('player','swingForehand','clean');let compressed=false,released=false;
 for(let i=0;i<120;i++){
  tick();
  if(m.pending?.impactStarted&&!m.pending.released){
   const ball=m.meshes().find(mesh=>mesh.id==='match-ball');
   assert(ball&&ball.scale.z<ball.scale.x*.4);
   assert(ball.scale.x<=tuning.ballVisualDiameter*1.16,'Contact cannot inflate the ball into a large paddle');
   assert.deepEqual(ball.rotation,p.racketContactFrame().rotation,'Compression follows the live face');
   assert(Vec3.sub(ball.position,p.racketContactFrame().center).len()<.12);
   assert(Math.abs(p.racketStringOffset())>.015,'The string bed yields at real impact');
   assert.equal(p.meshes().filter(mesh=>mesh.id==='racket-string').length,1);
   compressed=true;
  }
  if(m.ball.active){released=true;break;}
 }
 assert(compressed&&released);
 for(let i=0;i<60;i++)p.update(1/60);
 assert.equal(p.racketStringOffset(),0,'Strings settle after contact');
 m.stop();assert.equal(m.meshes().filter(mesh=>mesh.id==='ball-comet').length,0);
}
{
 const {BallTrail}=await import('../dist/tennis/BallTrail.js');
 const lengths=[];
 for(const hz of [30,60,120]){
  const trail=new BallTrail();
  for(let i=0;i<=hz;i++)trail.update(new Vec3(i/hz*8,1,0),1/hz);
  const head=new Vec3(8,1,0),full=trail.meshes(head),reduced=trail.meshes(head,true);
  assert(full.length>8&&full.length<=18,'Trail is connected and bounded');
  assert(full[0].scale.x>full.at(-1).scale.x*2,'Comet tapers toward its tail');
  assert(full.every(m=>m.scale.x<tuning.ballVisualDiameter*.51),'The trail remains thinner than the ball');
  assert(reduced.length<full.length,'Reduced motion shortens the trail');
  lengths.push(8-full.at(-1).position.x);
  for(let i=0;i<hz;i++)trail.update(head,1/hz);
  assert.equal(trail.meshes(head).length,0,'A still ball cannot leave a permanent comet');
  trail.reset();assert.equal(trail.meshes(head).length,0);
 }
 assert(Math.max(...lengths)-Math.min(...lengths)<.12,'Trail length is frame-rate independent');
}
console.log('Ball feel passes: springier bounce, face-aligned compression, string recovery, bounded frame-rate-independent comet and reduced motion.');

// The phone court stays large without cropping its baselines after browser chrome changes.
{
 const {COURT}=await import('../dist/tennis/CourtGeometry.js');
 for(const [width,height] of [[320,568],[402,580],[402,681],[402,874],[440,763],[440,956],[756,352],[838,390],[1440,900]]){
  const camera=new CameraController({getBoundingClientRect:()=>({width,height,left:0,top:0})});
  camera.setAspect(width/height);const rig=new ChampionshipCameraRig(camera);
  for(let i=0;i<240;i++){rig.update('behindPlayer',new Vec3(1,0,COURT.baselineDepth),new Vec3(1,0,-COURT.baselineDepth),null,width/height,1/60);camera.update(1/60);}
  const corners=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>camera.project(new Vec3(1+x*COURT.doublesHalfWidth,0,z*COURT.halfLength)));
  for(const p of corners)assert(p.x>=10&&p.x<=width-10&&p.y>=110&&p.y<=height-20,`Court clipped at ${width}x${height}: ${JSON.stringify(p)}`);
  if(width>=height)assert(corners[3].x-corners[2].x>=height*.65,`Landscape court is too distant at ${width}x${height}`);
  if(width<height){
   assert(corners[3].x-corners[2].x>=width*.58,`Portrait court is too small at ${width}x${height}`);
   assert(corners[3].y<height-130,`Baseline falls under thumb controls at ${width}x${height}`);
  }
 }
}
console.log('Phone framing PASS: readable court width and visible baselines across nine viewports.');
