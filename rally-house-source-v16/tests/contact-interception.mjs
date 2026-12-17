import assert from 'node:assert/strict';
import {playerSpec} from '../dist/content/PlayerAvatars.js';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {RallySystem} from '../dist/tennis/RallySystem.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';
import {Vec3} from '../dist/rendering/Math3D.js';
const actor=(id,z)=>new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(1,0,z),new Navigation(),{});

// The swing plane follows the intended shot, even when locomotion left the
// body pointing sideways. Verify both baselines and forehand/backhand.
for(const z of [-5,5])for(const yaw of [-Math.PI/2,0,Math.PI/2,Math.PI])for(const stroke of ['swingForehand','swingBackhand']){
  const c=actor('player',z);c.yaw=yaw;
  c.setIncomingContact(new Vec3(1.5,1,z));
  c.triggerShot(stroke,new Vec3(1,.1,-z));
  const target=c.debugKinematics().contactTarget;
  assert((target.z-c.position.z)*-Math.sign(z)>.5,'Target stays on the net side while turning');
}

for(const hz of [30,60,120])for(const mode of ['club','match']){
  const north=actor('leo',-5),south=actor('player',5),input=new MatchInput();
  const rally=mode==='club'?new RallySystem(north,south):new InteractiveMatchSystem(south,north,CHAMPIONSHIP_OPPONENTS.leo,input);
  // Exercise interception continuously; tactical errors are covered by the match tests.
  if(mode==='club')rally.start();else{rally.aiQuality=()=> 'clean';input.setEnabled(true);rally.startPoint('player');input.queueSwing();}
  let frames=0,minFront=Infinity,preparedInFlight=0;
  for(let i=0;i<hz*45;i++){
    north.update(1/hz);south.update(1/hz);
    if(mode==='match'){
      // Sustained contact coverage now needs the same court tracking as normal play.
      const gap=rally.receiver==='player'&&rally.ball.active?rally.ball.position.x-south.position.x:0;
      input.setTouchMovement(Math.abs(gap)>.45?Math.sign(gap):0,0);
      if(rally.playerCue()==='swing')input.queueSwing();
    }
    rally.update(1/hz);
    const p=rally.pending;
    if(!p||p.released||(p.stroke??p.state)==='serve')continue;
    if(mode==='club'){if(!p.captured&&rally.ball.active)preparedInFlight++;assert(p.contactAt-p.captureAt<=.100001+1/hz,'Club assistance includes only its last tenth and the preceding physics snapshot');}
    const ball=p.captured?rally.stagedBall(p):rally.ball.position;
    const front=(ball.z-p.hitter.position.z)*-Math.sign(p.hitter.position.z);
    minFront=Math.min(minFront,front);frames++;
    assert(front>.1,`${mode}/${hz} Hz: ball crossed behind the striker (${front})`);
  }
  const contacts=mode==='club'?rally.sessionHits:rally.rallyLength;
  if(mode==='club')assert(preparedInFlight>50,'The receiver must prepare while the ball remains in free flight');
  assert(contacts>=10&&frames>100,`${mode}/${hz} Hz: exercise sustained real returns`);
  console.log(`${mode}/${hz} Hz: ${contacts} contacts; nearest approach ${minFront.toFixed(3)} in front`);
}

// An existing swing owns the decision until its recovery ends. Frame rate must
// not advance AI choices or consume the next player press behind that guard.
{
 const player=actor('player',5),opponent=actor('leo',-5),input=new MatchInput();
 const match=new InteractiveMatchSystem(player,opponent,CHAMPIONSHIP_OPPONENTS.leo,input);
 match.startPoint('player');input.setEnabled(true);match.prepareShot('player','swingForehand','clean');
 const pending=match.pending,sequence=match.shotSequence;
 match.firstBounceSeen=true;match.ball.active=true;
 match.ball.position.set(opponent.position.x,1,-2.5);match.ball.velocity.set(0,1,-6);
 for(let i=0;i<240;i++)match.tryOpponentReturn(1/120);
 assert.equal(match.shotSequence,sequence,'A pending swing cannot reroll opponent decisions');
 match.ball.position.set(player.position.x,1,2.5);match.ball.velocity.set(0,1,6);input.queueSwing();
 for(let i=0;i<240;i++)match.tryPlayerReturn();
 assert(input.hasBufferedSwing(),'A pending swing cannot swallow the next press');
 assert.equal(match.pending,pending,'The current stroke keeps contact ownership');
}

// Forward movement through preparation must not carry the body past contact.
for(const direction of [-1,0,1]){
  const player=actor('player',5),opponent=actor('leo',-5),input=new MatchInput();
  const match=new InteractiveMatchSystem(player,opponent,CHAMPIONSHIP_OPPONENTS.leo,input);
  match.startPoint('player');input.setEnabled(true);input.setTouchMovement(0,direction);match.firstBounceSeen=true;
  match.ball.active=true;match.ball.position.set(1.2,1,3.5);match.ball.velocity.set(0,1,6);
  match.prepareShot('player','swingForehand','clean');
  for(let i=0;i<35;i++){
    player.update(1/60);opponent.update(1/60);match.update(1/60);
    const p=match.pending;
    if(p&&!p.released){const ball=p.captured?match.stagedBall(p):match.ball.position;assert(player.position.z-ball.z>.1);}
  }
  assert.equal(match.rallyLength,1,'Moving strike must release exactly once');
}
console.log('Moving return stays in front and releases once.');

// Contact assistance may align the endpoint, but it must not ease the ball to a halt.
for(const mode of ['club','match'])for(const hz of [30,60,120])for(const direction of [-1,1]){
 const n=actor('leo',-5),s=actor('player',5),input=new MatchInput();
 const system=mode==='club'?new RallySystem(n,s):new InteractiveMatchSystem(s,n,CHAMPIONSHIP_OPPONENTS.leo,input);
 const start=new Vec3(.2,1,direction*3),target=new Vec3(.4,1.1,direction*5),duration=.24,captureAt=mode==='match'?.08:0;
 const striker={animTime:0,racketContactPoint:()=>target.clone(),racketContactFrame:()=>({center:target.clone()})};
 const pending={hitter:striker,state:'swingForehand',stroke:'swingForehand',incomingStart:start,contactTarget:target,contactAt:captureAt+duration,captureAt,impactStarted:false};
 const sample=time=>{striker.animTime=captureAt+time;return system.stagedBall(pending);};
 assert(Vec3.sub(sample(0),start).len()<1e-8,'Capture retains the incoming position');
 assert(Vec3.sub(sample(duration),target).len()<1e-8,'Approach still reaches the actual string bed');
 let previous=sample(0);
 for(let t=1/hz;t<duration;t+=1/hz){const point=sample(t),speed=(point.z-previous.z)*direction*hz;assert(speed>7.5,'The ball must travel through the final approach instead of hovering');previous=point;}
 const h=1/hz,mid=duration/2,acceleration=(sample(mid+h).y-2*sample(mid).y+sample(mid-h).y)/(h*h);
 assert(Math.abs(acceleration-system.ball.gravity)<1e-7,'The assisted approach retains gravity rather than a decorative easing arc');
}
console.log('Contact travel PASS: continuous forward approach, exact endpoints and gravity in both tennis modes at 30/60/120 Hz.');

// A resolved club point starts with a new toss, never a motionless ball on a groundstroke.
{
 const n=actor('leo',-5),s=actor('player',5),r=new RallySystem(n,s);r.start();r.shotCount=9;r.shotTimer=0;r.update(0);
 assert.equal(r.pending.state,'serve','An initial/restarted club point must use the serve');
 r.pending.released=true;r.finishError('net');r.update(.73);
 assert.equal(r.pending.state,'serve','A net error must restart with a real toss even after several strokes');
 r.stop();assert.equal(r.pending,null);assert.equal(r.ball.active,false);
}

// A reachable incoming ball already defines contact; do not add a sideways tug.
for(const z of [-5,5])for(const handedness of ['left','right'])for(const stroke of ['swingForehand','swingBackhand']){
 const c=actor('player',z);c.spec.handedness=handedness;c.yaw=c.targetYaw=z>0?Math.PI:0;
 const incoming=c.worldLocal(stroke==='swingForehand'?.6:-.5,1.02,.8),outgoing=c.worldLocal(0,.09,5);
 c.setIncomingContact(incoming);c.triggerShot(stroke,outgoing);
 assert(Vec3.sub(c.debugKinematics().contactTarget,incoming).len()<1e-6,'Keep an anatomically reachable contact on the incoming trajectory');
}
console.log('Reachable contact stays on the incoming ball for both strokes and handedness.');

// Available preparation follows the arriving ball; its full follow-through stays on the authored clock.
let timedReturns=0;
for(const hz of [30,60,120])for(const handedness of ['left','right'])for(const stroke of ['swingForehand','swingBackhand'])for(const lead of [.18,.28]){
 const p=actor('player',5),o=actor('leo',-5),input=new MatchInput();p.spec.handedness=handedness;
 let hits=0;const m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input,{onRallyContact:()=>hits++});
 m.startPoint('player');p.yaw=p.targetYaw=Math.PI;input.setEnabled(true);for(let i=0;i<hz/2;i++)p.update(1/hz);
 const incoming=p.worldLocal(stroke==='swingForehand'?.6:-.5,1.02-4.905*lead*lead,.65+6*lead);
 m.firstBounceSeen=true;m.ball.active=true;m.ball.bounces=1;m.ball.position=incoming;m.ball.velocity.set(0,9.81*lead,6);
 const grip=p.racketContactPoint(),contact=p.shotContactTime(stroke),duration=p.shotDuration(stroke);input.queueSwing();m.tryPlayerReturn();
 const q=m.pending;assert.equal(q?.stroke,stroke);assert(Math.abs(p.animTime+lead-contact)<1e-8,'Late preparation meets the natural arrival time');
 assert(Vec3.sub(p.racketContactPoint(),grip).len()<.03,'A shortened preparation blends from the actual ready pose');
 let captured=false,elapsed=0;
 while(m.pending===q&&elapsed<1.5){
  const was=q.captured;p.update(1/hz);o.update(1/hz);m.update(1/hz);elapsed+=1/hz;
  if(!was&&q.captured){
   const speed=(q.contactTarget.z-q.incomingStart.z)/(q.contactAt-q.captureAt);
   assert(Math.abs(speed/6-1)<.06,`${hz}/${stroke}/${handedness}: capture must retain approach speed (${speed})`);captured=true;
  }
 }
 assert(captured&&hits===1,'The timed return must release exactly one physical contact');
 assert(elapsed>=lead+duration-contact-1/hz-.001,'Preparation timing cannot shorten the finish');m.stop();timedReturns++;
}
console.log(`Arrival timing PASS: ${timedReturns} returns retain approach speed, entry continuity, physical contact and full recovery.`);
{
 const c=actor('player',5),target=new Vec3(1,.09,-5);
 c.triggerShot('swingForehand',target,.10);c.triggerShot('swingForehand',target);c.update(.08);
 assert(c.debugKinematics().transition<.8,'A short preparation cannot leak its faster blend into the next full stroke');
}

// Taking the net can intercept a rally ball before its first bounce; service returns cannot.
let volleys=0;
for(const hz of [30,60,120])for(const hand of ['right','left'])for(const side of [-1,1])for(const depth of [.9,2.5])for(const avatar of ['arjan','taylor']){
 const p=new Character({...playerSpec(avatar),handedness:hand},new Vec3(1,0,depth),new Navigation(),{}),o=actor('leo',-5),input=new MatchInput();
 const hits=[],m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input,{onRallyContact:s=>hits.push({side:s,bounces:m.ball.bounces,gap:Vec3.sub(m.stagedBall(m.pending),p.racketContactPoint()).len()})});
 m.startPoint('opponent');input.setEnabled(true);m.receiver='player';m.flightHitter='opponent';m.rallyLength=2;
 const lead=.20;m.ball.active=true;m.ball.position.set(p.position.x+side*.5,1.15+.5*m.ball.gravity*lead*lead,p.position.z-.65-6*lead);m.ball.velocity.set(0,0,6);
 input.queueSwing();m.tryPlayerReturn();assert.equal(m.pending?.stroke,'volley','A reachable unbounced rally ball uses the compact punch');
 for(let i=0;i<hz&&!hits.length;i++){p.update(1/hz);o.update(1/hz);m.update(1/hz);}
 assert.equal(hits.length,1);assert.equal(hits[0].side,'player');assert.equal(hits[0].bounces,0,'Volley contact precedes any bounce');assert(p.racketContactPoint().z>0,`Volley stays on the receiving side of the net: ${hz} ${hand} ${side} ${depth} z=${p.racketContactPoint().z}`);assert(hits[0].gap<.12,'Volley meets the actual string bed');
 for(let i=0;i<hz/3;i++){p.update(1/hz);o.update(1/hz);m.update(1/hz);}
 assert.equal(hits.length,1,'The punch releases once');assert(m.ball.active,'Volley launches a live return');m.stop();assert.equal(m.visibleBallPosition(),null);volleys++;
}
for(const invalid of ['serve','high','low','wide','other-side']){
 const p=actor('player',2.5),o=actor('leo',-5),input=new MatchInput(),m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input);
 m.startPoint('opponent');input.setEnabled(true);m.receiver='player';m.flightHitter='opponent';m.rallyLength=invalid==='serve'?1:2;
 if(invalid==='other-side')p.position.z=.5;
 const lead=.2;m.ball.active=true;m.ball.position.set(p.position.x+(invalid==='wide'?1:.5),(invalid==='high'?2:invalid==='low'?.5:1.15)+.5*m.ball.gravity*lead*lead,p.position.z-.65-6*lead);m.ball.velocity.set(0,0,6);
 input.queueSwing();m.tryPlayerReturn();assert.equal(m.pending,null,invalid+': keep the command buffered instead of pulling the ball into reach');assert(input.hasBufferedSwing());if(invalid==='serve'){m.firstBounceSeen=true;m.ball.bounces=1;m.tryPlayerReturn();assert(m.pending,'Serve return becomes legal after its bounce');assert.notEqual(m.pending.stroke,'volley');}m.stop();
}
console.log('Net play PASS: '+volleys+' unbounced contacts, both hands/sides at 30/60/120 Hz; serve, height, width and net-side guards.');
