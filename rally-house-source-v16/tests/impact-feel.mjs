import {COURT} from '../dist/tennis/CourtGeometry.js';
import assert from 'node:assert/strict';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Vec3,transformPoint} from '../dist/rendering/Math3D.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';
import {CHAMPIONSHIP_CONTACT_FEEL} from '../dist/tennis/ChampionshipTuning.js';
import {ChampionshipCameraRig} from '../dist/tennis/ChampionshipCameraRig.js';
import {CameraController} from '../dist/rendering/CameraController.js';
import {tennisImpactSignal} from '../dist/core/TennisImpactSound.js';
import {BallPhysics} from '../dist/tennis/BallPhysics.js';
import {RallySystem} from '../dist/tennis/RallySystem.js';
import {Game} from '../dist/Game.js';
const actor=(id,z)=>new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(1,0,z),new Navigation(),{});

// The same button timing earns a drive only if the body arrives behind the strings.
for(const hz of [30,60,120]){
 const hit=moving=>{
  const p=actor('player',6.65),o=actor('leo',-6.65),input=new MatchInput();let result=null;
  const m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input,{onHit:(quality,side,d,speed)=>result={quality,speed,target:m.pending.target.clone(),aim:m.pending.aim,gap:Math.hypot(p.position.x-m.lastContact.x,p.position.z-m.lastContact.z)}});
  m.startPoint('player');input.setEnabled(true);m.rallyLength=8;m.firstBounceSeen=true;if(moving>0)p.position.x=.5;
  m.ball.active=true;m.ball.position.set(1.6,1.1,5.9);m.ball.velocity.set(0,-m.ball.gravity*(p.shotContactTime('swingForehand')+1/60)/2,0);
  m.prepareShot('player','swingForehand','perfect',1,'drive',.5);const aim=m.pending.target.x;
  input.setTouchMovement(moving,0);
  for(let i=0;i<hz&&!result;i++){p.update(1/hz);o.update(1/hz);m.update(1/hz);}
  assert(result,'A stretched reachable ball remains a playable save');assert.equal(result.target.x,aim,'Recovery cannot redirect the captured aim');result.cue=m.playerCue();m.stop();return result;
 };
 const balanced=hit(0),stretched=hit(-1),approach=hit(1);
 assert.equal(balanced.quality,'perfect');assert.equal(stretched.quality,'defensive','Running away from contact cannot earn a perfect drive');
 assert.equal(approach.quality,'perfect','Arriving behind the ball during the wind-up can still earn a perfect drive');
 assert.equal(stretched.cue,'saved','A stretched save cannot display clean-contact praise');assert.equal(balanced.cue,'sweet');
 assert(balanced.speed>stretched.speed*1.15,'A balanced drive must leave distinctly faster than a stretched save');
 assert(balanced.target.z<stretched.target.z-1,'The stretched save gives the opponent a shorter ball');
}

for(const hz of [30,60,120])for(const quality of Object.keys(CHAMPIONSHIP_CONTACT_FEEL)){
 const player=actor('player',5),opponent=actor('leo',-5),input=new MatchInput();let hits=0;
 const match=new InteractiveMatchSystem(player,opponent,CHAMPIONSHIP_OPPONENTS.leo,input,{onHit:(q,side,direction,speed)=>{
  hits++;const p=match.pending,forecast=new BallPhysics();forecast.launch(p.hitter.racketContactFrame().center,p.target,p.flightTime);
  assert.equal(speed,forecast.velocity.len(),'Impact audio receives the actual planned launch speed at contact');
 }});
 match.startPoint('player');input.setEnabled(true);match.firstBounceSeen=true;match.prepareShot('player','swingForehand',quality);
 for(let i=0;i<hz&&!hits;i++){player.update(1/hz);opponent.update(1/hz);match.update(1/hz);}
 assert.equal(hits,1);const feel=CHAMPIONSHIP_CONTACT_FEEL[quality],contactTime=player.animTime;
 // The stroke and steering keep moving while the sub-frame string response releases.
 player.steerOnCourt(new Vec3(3,0,5),opponent.position);
 assert.equal(feel.hold,0,'Contact must not freeze the swing');assert(feel.dwell<=1/120,'The ball cannot ride the strings for several frames');
 const x=player.position.x,part=feel.dwell/2;
 player.update(part);opponent.update(part);match.update(part);
 assert.equal(player.animTime,contactTime+part,'Stroke advances through the real contact pose');
 assert(player.position.x>x,'Contact resistance never freezes steering');
 assert(Vec3.sub(match.stagedBall(match.pending),player.racketContactFrame().center).len()<.12);
 assert.deepEqual(match.visibleBallPosition(),match.stagedBall(match.pending),'Replay captures the held ball that rendering displays');
 const captured=match.visibleBallPosition();captured.x+=100;assert(Vec3.sub(match.visibleBallPosition(),player.racketContactFrame().center).len()<.12,'Replay snapshots cannot mutate the live staged ball');
 let elapsed=part,release=null;
 while(elapsed<.16){player.update(1/hz);opponent.update(1/hz);match.update(1/hz);elapsed+=1/hz;if(match.pending.released&&release===null)release=elapsed;}
 assert(Math.abs(player.animTime-contactTime-elapsed)<1e-7,'Impact never removes time from the swing');
 assert(release>=feel.dwell-1e-8&&release<=feel.dwell+1/hz+1e-8,'Ball releases once immediately after compression');
 assert.equal(hits,1,'Hold cannot emit duplicate impacts');assert(match.ball.active);
 match.stop();assert.equal(match.impactBurst,0);player.setAnimation('idle');player.update(.1);assert.equal(player.animTime,.1,'Stop clears all transient resistance');
}

for(const outcome of ['clean','frame','net']){
 const north=actor('coach',-5),south=actor('mika',5);let hits=0;
 const rally=new RallySystem(north,south,{onHit:(quality,speed)=>{
  hits++;const p=rally.pending,forecast=new BallPhysics();forecast.launch(p.hitter.racketContactFrame().center,p.target,p.flight);
  assert.equal(speed,forecast.velocity.len());assert.equal(quality,outcome==='frame'?'frame':'clean','A net-bound shot still strikes strings before the net');
 }});
 rally.outcomeFor=()=>outcome;rally.prepareHit();
 for(let i=0;i<180&&!hits;i++){north.update(1/60);south.update(1/60);rally.update(1/60);}
 assert.equal(hits,1,'Club tennis shares the strength-aware impact event');rally.stop();
}
{
 const g=Object.create(Game.prototype),heard=[];Object.assign(g,{settings:{reducedMotion:true},characters:[],audio:{tennisImpact:(...args)=>heard.push(args)}});
 g.playChampionshipHit('clean','player',0,14.5);assert.deepEqual(heard,[['clean',14.5,'drive']],'Game preserves measured strength at the audio boundary');
}

for(const [width,height] of [[1920,1080],[1728,1117],[1440,900],[1280,800],[1024,768],[844,390],[430,932],[390,844],[720,900]]){
 const camera=new CameraController({getBoundingClientRect:()=>({left:0,top:0,width,height})});camera.setAspect(width/height);
 const saved=camera.captureState(),rig=new ChampionshipCameraRig(camera);rig.begin();
 for(let i=0;i<240;i++){rig.update('behindPlayer',new Vec3(1,0,5),new Vec3(1,0,-5),null,width/height,1/60);camera.update(1/60);}
 const stable=camera.captureState();rig.pulseImpact(1.35,1);const impulse=rig.renderImpulse();assert(impulse);
 const matrix=camera.viewProjection(impulse);assert.deepEqual(camera.captureState(),stable,'Pulse does not perturb orbit springs');
 for(const [x,z] of [[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,z])=>[COURT.centerX+x*COURT.doublesHalfWidth,z*COURT.halfLength])){
  const point=transformPoint(matrix,new Vec3(x,.1,z));assert(Math.abs(point.x)<1&&Math.abs(point.y)<1,`${width}x${height}: court remains in frame at peak impact`);
 }
 rig.renderImpulse(true);assert.equal(rig.renderImpulse(),undefined,'Reduced motion cannot leave a stale kick');
 rig.pulseImpact();for(let i=0;i<30;i++)rig.update('behindPlayer',new Vec3(1,0,5),new Vec3(1,0,-5),null,width/height,1/60);
 assert.equal(rig.renderImpulse(),undefined,'Pulse settles fully');rig.pulseImpact();rig.beginReturn();assert.equal(rig.renderImpulse(),undefined);rig.restoreClubView(false);assert.deepEqual(camera.captureState(),saved);
}

const signatures=new Set();
for(const rate of [22050,44100,48000])for(const quality of Object.keys(CHAMPIONSHIP_CONTACT_FEEL))for(let variant=0;variant<3;variant++){
 const data=tennisImpactSignal(quality,variant,rate);let peak=0,energy=0,attack=0,tail=0;
 for(let i=0;i<data.length;i++){assert(Number.isFinite(data[i]));peak=Math.max(peak,Math.abs(data[i]));energy+=data[i]*data[i];if(i<rate*.01)attack+=data[i]*data[i];if(i>rate*.09)tail+=data[i]*data[i];}
 assert(Math.abs(peak-.92)<1e-6);assert(attack/energy>.50,'Material attack arrives in the first 10 ms');assert(tail/energy<.025,'No lingering tone masks the next bounce');
 assert.equal(Math.abs(data[0]),0);assert.equal(Math.abs(data.at(-1)),0,'Impact ends at silence without a cutoff click');
 signatures.add(data.slice(0,30).join(','));
}
assert.equal(signatures.size,36,'Quality and variation create distinct bounded material strikes');
console.log('Impact feel PASS: 12 physical contacts, continuous stroke and steering at impact, exact release and cleanup, 9 peak camera framings/restores, 36 audio envelopes');

// Browser audio may reject outstanding work as a page leaves. Teardown and
// autoplay-denied resumes must not become unhandled promise rejections.
const {AudioManager}=await import('../dist/core/AudioManager.js');
{
 const connected=new Set(),sources=[],gains=[],filters=[];
 const node=()=>({connect(target){connected.add(this);return target;},disconnect(){connected.delete(this);},frequency:{value:0},Q:{value:0},gain:{value:0,setValueAtTime(v){this.value=v;},cancelScheduledValues(){},setTargetAtTime(){}}});
 const context={state:'running',sampleRate:48000,currentTime:0,destination:{},close:async()=>{},
  createBuffer:(_channels,length)=>{const data=new Float32Array(length);return {getChannelData:()=>data};},
  createBufferSource:()=>{const n={...node(),start(){}};sources.push(n);return n;},
  createBiquadFilter:()=>{const n=node();filters.push(n);return n;},createGain:()=>{const n=node();gains.push(n);return n;}};
 const a=new AudioManager();a.ctx=context;
 for(let i=0;i<120;i++){
  a.tennisImpact(['clean','perfect','defensive','frame'][i%4],i%20);
  assert.equal(connected.size,4);sources.at(-1).onended();assert.equal(connected.size,0,'Finished strikes release every audio node');
 }
 assert.equal(a.tennisMaterialBuffers.size,12,'Continuous shot strength cannot create unbounded sample variants');
 a.tennisImpact('clean',NaN);assert(Number.isFinite(gains.at(-1).gain.value));sources.at(-1).onended();
 // A blocked audio clock cannot retire queued nodes; old hits must never burst out on resume.
 a.tennisImpact('clean',12,'drive');const drivePresence=filters.at(-1).gain.value,driveGain=gains.at(-1).gain.value;sources.at(-1).onended();
 a.tennisImpact('clean',12,'lob');assert.equal(filters.at(-1).gain.value,drivePresence-3);assert.equal(gains.at(-1).gain.value,driveGain,'Shot choice changes timbre, not strength-derived gain');sources.at(-1).onended();
 const beforeBlocked=sources.length;context.state='suspended';context.resume=()=>Promise.resolve();
 for(let i=0;i<120;i++){a.tennisImpact('clean',18);a.shoe('court');a.noiseBurst();a.updateClubAmbience(1/60,720,'clear',true);}
 assert.equal(sources.length,beforeBlocked,'Suspended audio must not accumulate stale hits or footsteps');
 context.state='running';a.tennisImpact('perfect',18);assert.equal(sources.length,beforeBlocked+1,'Fresh impacts work after audio resumes');sources.at(-1).onended();
 const count=sources.length;a.volume=0;a.tennisImpact('perfect',18);assert.equal(sources.length,count,'Mute allocates no impact nodes');
 a.dispose();assert.equal(a.tennisMaterialBuffers.size,0);
}
const priorAudioContext=globalThis.AudioContext,rejections=[],onRejection=e=>rejections.push(e);
process.on('unhandledRejection',onRejection);
try{
 globalThis.AudioContext=class {state='suspended';resume(){return Promise.reject(new Error('Autoplay denied'));}close(){return Promise.reject(new Error('Navigated away from page'));}};
 const audio=new AudioManager();audio.ensure();await new Promise(r=>setTimeout(r,0));audio.dispose();await new Promise(r=>setTimeout(r,0));
 assert.deepEqual(rejections,[],'Expected browser audio lifecycle rejection is handled');assert.equal(audio.ctx,undefined,'Audio context is released immediately');
}finally{process.off('unhandledRejection',onRejection);if(priorAudioContext)globalThis.AudioContext=priorAudioContext;else delete globalThis.AudioContext;}
console.log('Audio lifecycle PASS: rejected resume and page-exit shutdown are handled without retaining a context.');
