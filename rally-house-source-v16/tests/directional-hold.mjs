import assert from 'node:assert/strict';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {BallPhysics} from '../dist/tennis/BallPhysics.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';
const key=(key,repeat=false)=>({key,repeat,preventDefault(){}});
const actor=(id,z)=>new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(1,0,z),new Navigation(),{});
for(const hz of [30,60,120])for(const touch of [false,true]){
 const i=new MatchInput();i.setEnabled(true);
 const move=x=>{if(touch)i.setTouchMovement(x,0);else{for(const k of ['ArrowLeft','ArrowRight'])i.handleKeyUp(key(k));if(x)i.handleKeyDown(key(x<0?'ArrowLeft':'ArrowRight'));}};
 move(1);i.queueSwing();assert.equal(i.bufferedSwingShape(),0);
 for(let n=0;n<hz*.5;n++){i.update(1/hz);if(!touch)i.handleKeyDown(key('ArrowRight',true));}
 i.queueSwing();assert.equal(i.bufferedSwingShape(),1);assert.equal(i.bufferedSwingAim(),1);
 move(-1);i.update(.2);assert.equal(i.bufferedSwingShape(),1);assert.equal(i.bufferedSwingAim(),1,'Recovery cannot rewrite captured intent');
 i.queueSwing();assert(Math.abs(i.bufferedSwingShape()-.2/.45)<1e-8);
 move(0);move(1);i.queueSwing();assert.equal(i.bufferedSwingShape(),0,'Release clears charge even between simulation ticks');
 i.update(.5);i.queueSwing();i.update(1.101);assert.equal(i.bufferedSwingShape(),0,'Expired commands retain no charge');
 i.setEnabled(false);i.setEnabled(true);move(1);i.queueSwing();assert.equal(i.bufferedSwingShape(),0,'Pause/point reset cannot retain charge');
}
{
 const i=new MatchInput();i.setEnabled(true);i.handleKeyDown(key('ArrowRight'));i.update(.5);i.handleKeyDown(key('ArrowLeft'));i.queueSwing();assert.equal(i.bufferedSwingShape(),0);
 i.setTouchMovement(NaN,Infinity);assert.deepEqual(i.movement(),{x:0,z:0});
}
// Exercise the real buffered-input consumer, not only the shot planner.
for(const hz of [30,60,120]){
 const p=actor('player',6.65),o=actor('leo',-6.65),input=new MatchInput(),m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input);
 m.startPoint('player');input.setEnabled(true);input.handleKeyDown(key('ArrowLeft'));input.update(.5);input.queueSwing();input.handleKeyUp(key('ArrowLeft'));input.handleKeyDown(key('ArrowRight'));
 m.receiver='player';m.flightHitter='opponent';m.rallyLength=8;m.firstBounceSeen=true;m.ball.active=true;m.ball.bounces=1;m.ball.position.set(1.3,1.1,4.9);m.ball.velocity.set(0,2,6);
 let pending;
 for(let n=0;n<hz&&!pending;n++){p.update(1/hz);o.update(1/hz);m.update(1/hz);pending=m.pending;}
 assert(pending&&pending.topspin>0&&pending.target.x<1,'Captured left hold reaches contact planning despite rightward recovery');assert(!input.hasBufferedSwing());m.stop();
}
const captures=[];
for(const hz of [30,60,120])for(const sign of [-1,1])for(const shot of ['drive','lob'])for(const shape of [0,.5,1]){
 const p=actor('player',5),o=actor('leo',-5),input=new MatchInput(),m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input);
 m.startPoint('player');m.rallyLength=8;m.firstBounceSeen=true;m.prepareShot('player','swingForehand','clean',sign,shot,shape);
 const pending=m.pending;assert.equal(pending.topspin,shot==='drive'?shape:0);
 let hits=0;m.callbacks.onHit=()=>{hits++;assert(Vec3.sub(m.stagedBall(pending),p.racketContactFrame().center).len()<.12);};
 for(let n=0;n<hz*2&&!pending.released;n++){p.update(1/hz);o.update(1/hz);m.update(1/hz);}
 assert.equal(hits,1);assert(pending.released);
 const b=new BallPhysics();b.launch(new Vec3(1,1.15,5.9),pending.target,pending.flightTime,pending.topspin);
 const forecast=b.firstLanding(1/hz);let bounce=null;
 for(let n=0;n<hz*3;n++){const e=b.update(1/hz);assert(!e.net);if(e.bounced){bounce={x:b.position.x,z:b.position.z,vy:b.velocity.y,vz:b.velocity.z};break;}}
 assert(bounce&&m.inSinglesCourt(new Vec3(bounce.x,0,bounce.z)));assert(Math.abs(bounce.x-forecast.x)<1e-8&&Math.abs(bounce.z-forecast.z)<1e-8,'Landing predictor stays authoritative');
 captures.push({hz,sign,shot,shape,target:pending.target.clone(),flight:pending.flightTime,bounce});m.stop();
}
for(const hz of [30,60,120])for(const sign of [-1,1]){
 const rows=captures.filter(r=>r.hz===hz&&r.sign===sign&&r.shot==='drive');
 assert(rows[2].flight<rows[0].flight-.1,'A prepared drive takes time away from the receiver');
 assert(Math.abs(rows[2].target.x-1)>Math.abs(rows[0].target.x-1)+.3,'Held drives find a sharper angle within the sideline margin');
 assert(Math.abs(rows[2].bounce.vz)>Math.abs(rows[0].bounce.vz),'Topspin kicks forward');assert(rows[2].bounce.vy<rows[0].bounce.vy,'Topspin has a lower bounce');
 const lobs=captures.filter(r=>r.hz===hz&&r.sign===sign&&r.shot==='lob');assert.deepEqual(lobs[0].bounce,lobs[2].bounce,'Hold cannot change a lob');
}
{
 const b=new BallPhysics();b.launch(new Vec3(1,1,5),new Vec3(1,.09,-3),1,1);b.launch(new Vec3(1,1,5),new Vec3(1,.09,-3),1);assert.equal(b.topspin,0,'Next opponent/serve launch clears spin');
 const p=actor('player',5),o=actor('leo',-5),m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,new MatchInput());m.startPoint('player');m.prepareShot('player','serve','clean',1,'drive',1);assert.equal(m.pending.topspin,0);m.stop();
}
console.log('Directional hold PASS: keyboard/touch, 3 frame rates, reversal/reset/expiry, 36 physical contacts and bounded flights, unchanged lob/serve, actual topspin bounce.');

// Added pace must still clear the net from low and waist-high actual contact heights.
for(const hz of [30,60,120])for(const height of [.66,.9,1.1,1.38])for(const quality of ['perfect','clean','defensive']){
 const p=actor('player',6.65),o=actor('leo',-6.65),m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,new MatchInput());
 m.startPoint('player');m.rallyLength=8;
 // The active incoming ball gives the shot planner the same measured height.
 m.ball.active=true;m.ball.position.set(1.6,height,5.9);m.ball.velocity.set(0,-m.ball.gravity*(p.shotContactTime('swingForehand')+1/60)/2,0);
 m.prepareShot('player','swingForehand',quality,1,'drive',1);const pending=m.pending,b=new BallPhysics();
 b.launch(new Vec3(1,height,5.9),pending.target,pending.flightTime,pending.topspin);let landed=false;
 for(let n=0;n<hz*3;n++){const event=b.update(1/hz);assert(!event.net,`${quality}/${height}/${hz}: loaded drive keeps net clearance`);if(event.bounced){assert(m.inSinglesCourt(b.position));landed=true;break;}}
 assert(landed);m.stop();
}
console.log('Loaded-drive pace keeps net clearance and singles margins at low through high contact heights.');
