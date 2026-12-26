import assert from 'node:assert/strict';
import {Character} from '../dist/entities/Character.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {InteractiveMatchSystem} from '../dist/tennis/InteractiveMatchSystem.js';
import {MatchInput} from '../dist/tennis/MatchInput.js';
import {CHAMPIONSHIP_OPPONENTS} from '../dist/tennis/ChampionshipOpponents.js';
import {COURT} from '../dist/tennis/CourtGeometry.js';

const actor=(id,z)=>new Character({id,name:id,role:'member',shirt:'#888888',skin:'#c99977',hair:'#333333',playStyle:'test',goal:'test'},new Vec3(1,0,z),new Navigation(),{});
const matches=Object.values(CHAMPIONSHIP_OPPONENTS).map(profile=>new InteractiveMatchSystem(actor('player',6.65),actor(profile.id,-6.65),profile,new MatchInput()));
// Hold all inputs and geometry fixed: changing an opponent must not change our racket accuracy.
for(const aim of [-1,-.18,0,.18,1])for(const quality of ['perfect','clean','defensive'])for(let sequence=0;sequence<20;sequence++){
 const targets=matches.map(match=>{
  match.rallyLength=8;match.shotSequence=sequence;
  return match.targetFor('player',quality,aim);
 });
 for(const target of targets)assert.deepEqual(target,targets[0],'Opponent profile must not perturb player placement');
}
console.log('Player placement is independent of opponent profile: 300 matched scenarios PASS');

const match=matches[0];match.rallyLength=8;
for(const aim of [-1,0,1]){
 const perfect=match.targetFor('player','perfect',aim),clean=match.targetFor('player','clean',aim),save=match.targetFor('player','defensive',aim);
 assert(-clean.z>COURT.serviceDistance+.5,'A clean rally drive must pass the service box instead of feeding a short ball');
 assert(-perfect.z>-clean.z&&-perfect.z<COURT.halfLength-1,'A perfect drive takes depth while retaining a safe baseline margin');
 assert(-save.z<COURT.serviceDistance,'A stretched save gives the opponent a shorter ball to attack');
 match.rallyLength=0;assert.equal(match.targetFor('player','clean',aim).z,-2.95,'Opening serve remains approachable');match.rallyLength=8;
 match.rallyLength=1;assert(-match.targetFor('player','clean',aim).z>COURT.serviceDistance+.5,'A balanced first return earns a real drive during the assisted opening');match.rallyLength=8;
 assert.equal(match.targetFor('player','clean',aim,'lob').z,-4.4,'The recovery lob keeps its existing depth');
}
console.log('Drive depth PASS: balanced returns pass the service box; defensive balls stay attackable; serve and lob retain their targets.');
