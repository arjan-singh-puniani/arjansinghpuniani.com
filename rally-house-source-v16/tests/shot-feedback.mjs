import assert from 'node:assert/strict';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';
const actor=(id,z)=>new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(1,0,z),new Navigation(),{});
for(const shot of ['drive','lob']){
 const input=new MatchInput(),p=actor('player',6.65),o=actor('leo',-6.65),m=new InteractiveMatchSystem(p,o,CHAMPIONSHIP_OPPONENTS.leo,input);
 m.startPoint('player');input.setEnabled(true);assert.equal(m.shotControl(),null,'Serve cannot imply topspin hold');
 m.rallyLength=4;m.receiver='player';assert.deepEqual(m.shotControl(),{direction:'auto',amount:0,shot:'drive',locked:false});
 input.setTouchMovement(-1,0);input.update(.225);assert.equal(m.shotControl().amount,.5);assert.equal(m.shotControl().direction,'left');
 input.queueSwing(shot);const captured=m.shotControl();input.setTouchMovement(1,0);input.update(.2);assert.deepEqual(m.shotControl(),captured,'Queued feedback follows the captured command');assert(captured.locked);
 input.consumeSwing();m.prepareShot('player','swingForehand','clean',-1,shot,.5);
 const planned=m.shotControl();assert.equal(planned.direction,'left');assert.equal(planned.shot,shot);assert(planned.locked);assert.equal(planned.amount,shot==='drive'?.5:0);
 const target=m.pending.target.clone(),age=p.animTime;
 for(let n=0;n<1000;n++)assert.deepEqual(m.shotControl(),planned);
 assert.deepEqual(m.pending.target,target);assert.equal(p.animTime,age,'Rendering feedback never advances physics or animation');
 m.pending.released=true;assert.equal(m.shotControl(),null,'Released shot cannot masquerade as a new aim');m.pending=null;m.receiver='opponent';assert.equal(m.shotControl(),null);
 m.receiver='player';input.setEnabled(false);assert.equal(m.shotControl(),null,'Pause clears visible intent');m.stop();assert.equal(m.shotControl(),null);
}
console.log('Shot feedback PASS: live/captured/planned direction, lob separation, pause/serve/release cleanup and read-only simulation ownership.');
