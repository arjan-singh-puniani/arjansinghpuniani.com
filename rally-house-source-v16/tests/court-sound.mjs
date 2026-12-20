import assert from 'node:assert/strict';
import fs from 'node:fs';
import {simulation} from '../qa/sim-harness.mjs';
import {Vec3} from '../dist/rendering/Math3D.js';
import {COURT} from '../dist/tennis/CourtGeometry.js';
import {footstepSignal} from '../dist/core/FootstepSound.js';
import {AudioManager} from '../dist/core/AudioManager.js';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';

// No downloaded voice clips ship; reactions reuse the original procedural impact material.
assert(!fs.existsSync(new URL('../assets/audio/opponent-doh.wav',import.meta.url)));
assert(!fs.existsSync(new URL('../../arjan-portfolio/public/rally-house/assets/audio/opponent-doh.wav',import.meta.url)));
const credit=JSON.parse(fs.readFileSync(new URL('../assets/audio/provenance.json',import.meta.url)));
assert(credit.every(entry=>entry.origin==='Original procedural synthesis'));

let playerLandings=0,opponentLandings=0;
for(const hz of [30,60,120]){
 const g=simulation(),heard=[],expected=[];g.schedule.update=()=>{};g.quietLife=()=>{};
 const opponent=g.characters.find(c=>c.id==='mika');g.world.nav.courtReserved=()=>false;
 g.player.position.set(COURT.centerX,0,5);g.player.goTo(new Vec3(COURT.centerX,0,2));
 opponent.position.set(COURT.centerX,0,-5);opponent.goTo(new Vec3(COURT.centerX,0,-2));
 let frame=0;for(const c of [...g.characters,g.player]){
  const consume=c.consumeStepEvent.bind(c);c.consumeStepEvent=()=>{const landed=consume();if(landed){const p=c.analysisPose();assert(Math.min(p.footL.y,p.footR.y)<.111,'A step must coincide with ground support');expected.push({id:c.id,frame,surface:g.world.nav.onCourt(c.position)?'court':'tile'});}return landed;};
 }
 g.audio=new Proxy({shoe:(surface)=>heard.push({frame,surface})},{get:(o,k)=>o[k]??(()=>{})});
 for(frame=0;frame<hz*2;frame++)g.updateFixed(1/hz);
 assert.deepEqual(heard,expected.map(({frame,surface})=>({frame,surface})),'Every actor landing, including the player, reaches audio in the same simulation frame');
 playerLandings+=expected.filter(e=>e.id==='player').length;opponentLandings+=expected.filter(e=>e.id==='mika').length;
 const count=heard.length;g.clock.paused=true;g.updateFixed(1);assert.equal(heard.length,count,'Pause cannot synthesize footsteps');
}
assert(playerLandings>6&&opponentLandings>6);
const signatures=new Set();
for(const rate of [22050,44100,48000])for(const surface of ['court','tile'])for(const scuff of [false,true])for(let variant=0;variant<3;variant++){
 const data=footstepSignal(surface,scuff,variant,rate);assert(data.every(Number.isFinite));assert.equal(Math.abs(data[0]),0);assert(Math.max(...data.map(Math.abs))<=.800001);
 const energy=data.reduce((s,n)=>s+n*n,0),tail=data.slice(Math.floor(rate*.1)).reduce((s,n)=>s+n*n,0);assert(energy>0&&tail/energy<.02,'Short footsteps leave room for ball contact');signatures.add(data.slice(0,80).join(','));
}
assert.equal(signatures.size,36,'Floor, scuff and take vary the shoe material at each rate');

{
 const started=[],stopped=[],levels=[];
 const context={state:'running',close:async()=>{},createGain:()=>{const gain={value:0};levels.push(gain);return {gain,connect(){return this;},disconnect(){}}},createBufferSource:()=>{const node={connect(){return this;},disconnect(){},start(){started.push(this);},stop(){stopped.push(this);}};return node;}};
 const a=new AudioManager();a.ctx=context;a.tennisMaterialBuffer=()=>({});
 assert(a.opponentMiss());await Promise.resolve();assert.equal(started.length,1);assert(Math.abs(levels.at(-1).value-a.volume*.035)<1e-9,'Reaction stays below live impact level');assert(!a.opponentMiss());assert(!a.opponentMiss());assert(!a.opponentMiss(),'Cooldown prevents rapid repeated reactions');
 a.volume=0;assert.equal(stopped.length,1,'Muting stops an active reaction immediately');a.volume=.65;
 a.lastMissReaction=-Infinity;a.opponentMiss();a.opponentMiss();a.opponentMiss();await Promise.resolve();assert.equal(started.length,2);a.stopReaction();assert.equal(stopped.length,2);a.dispose();
 const suspended=new AudioManager();suspended.ctx={...context,state:'suspended'};assert(suspended.opponentMiss());assert.equal(started.length,2,'Suspended audio cannot queue stale reactions');suspended.dispose();
 const g=simulation(),lines=[];g.championshipOpponentId='mika';g.matchInput=new MatchInput();g.championship={phase:'pointResult',resolvePoint(){}};g.audio={opponentMiss:()=>true,success(){}};g.ui={showSpeech:(...args)=>lines.push(args)};
 const match=g.createInteractiveMatch(g.characters.find(c=>c.id==='mika'),CHAMPIONSHIP_OPPONENTS.mika);match.resolvePoint('player','miss');match.resolvePoint('player','miss');assert.equal(lines.length,1);assert.deepEqual(lines[0].slice(1),["Close. Next one.",1300,true]);
 match.startPoint('player');match.resolvePoint('opponent','miss');assert.equal(lines.length,1,'The opponent does not react for the player’s error');
 match.startPoint('player');match.resolvePoint('player','winner');assert.equal(lines.length,2,'Failing to return a clean winner can also trigger the opponent reaction');
}
console.log('Court sound PASS: real player/opponent footfalls, floor-specific material, pause/mute, sparse original reactions, caption fallback and point ownership.');

// Preparing must not queue an effect or recreate the device on the first footstep.
{
 const old=globalThis.AudioContext;let created=0,suspended=0,resumed=0,closed=0;
 globalThis.AudioContext=class{state='running';constructor(){created++;}async suspend(){suspended++;this.state='suspended';}async resume(){resumed++;this.state='running';}async close(){closed++;}};
 try{const audio=new AudioManager();assert.equal(created,0);await audio.prepare();await audio.prepare();assert.equal(created,1);assert.equal(suspended,1);assert.equal(audio.ctx.state,'suspended');audio.updateClubAmbience(1,1040,'clear');assert.equal(resumed,0,'Loading cannot start ambient audio');audio.unlock();assert.equal(audio.playbackContext(),audio.ctx);assert.equal(created,1);assert.equal(resumed,1);audio.dispose();assert.equal(closed,1);
 // WebKit can leave suspend() pending until a gesture when autoplay already suspended the device.
 let blockedSuspends=0;globalThis.AudioContext=class{state='suspended';suspend(){blockedSuspends++;return new Promise(()=>{});}resume(){resumed++;this.state='running';return Promise.resolve();}close(){closed++;return Promise.resolve();}};
 const blocked=new AudioManager(),preparing=blocked.prepare();assert.equal(blockedSuspends,0,'Already-suspended audio must not wait for a second suspension');await preparing;assert(blocked.ctx,'Autoplay-blocked audio must not prevent club startup');blocked.unlock();assert.equal(blocked.ctx.state,'running');blocked.dispose();assert.equal(closed,2);
 globalThis.AudioContext=class{constructor(){throw Error('Device unavailable');}};await new AudioManager().prepare();
 }finally{globalThis.AudioContext=old;}
}
console.log('Audio startup PASS: silent preparation, one device, resume on playback, unavailable device tolerated.');
