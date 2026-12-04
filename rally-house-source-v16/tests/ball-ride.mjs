import assert from 'node:assert/strict';
import {ballRideView,ballMapPoint,ballMapPath,ballMapBounds} from '../dist/analysis/BallRide.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {COURT} from '../dist/tennis/CourtGeometry.js';
import {Renderer} from '../dist/rendering/Renderer.js';
import {Navigation} from '../dist/world/Navigation.js';
import {Character} from '../dist/entities/Character.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';
import {MotionRecorder,ReplayTimeline,interpolateFrame} from '../dist/analysis/MotionCapture.js';
const frames=Array.from({length:61},(_,i)=>({time:i/60,ball:new Vec3(1,1+4*Math.sin(i/60*Math.PI),5-i/6)}));
const clip={frames},before=JSON.stringify(clip);
for(const i of [0,15,30,45,60]){
 const view=ballRideView(clip,frames[i],i);
 assert.equal(view.eye.y,frames[i].ball.y+.18);
 assert(Math.abs(view.target.y-view.eye.y+1)<1e-12,'The viewing pitch stays steady at the lob apex');
 assert(view.target.z<view.eye.z,'The camera keeps following the outgoing shot, including its final sample');
 assert.deepEqual(ballRideView(clip,frames[i],i),view,'Seeking must reconstruct the same camera');
}
assert.equal(JSON.stringify(clip),before,'Replay views cannot mutate recorded ball physics');
assert.equal(ballRideView(clip,{time:.2,ball:null},12),null);
assert.deepEqual(ballMapPoint(new Vec3(COURT.centerX-COURT.doublesHalfWidth,0,-COURT.halfLength)),{x:20,y:20});
assert.deepEqual(ballMapPoint(new Vec3(COURT.centerX+COURT.doublesHalfWidth,0,COURT.halfLength)),{x:300,y:150});
assert.equal((ballMapPath({frames:[frames[0],frames[1],{time:.1,ball:null},frames[15],frames[60]]}).match(/M/g)||[]).length,3,'Missing samples and time gaps break the path');
globalThis.devicePixelRatio=2;
const renderer=Object.create(Renderer.prototype);renderer.canvas={clientWidth:1728,clientHeight:1000};assert.equal(renderer.startupScale(),.64,'Large Retina canvases must not need two immediate buffer reallocations');
renderer.canvas={clientWidth:1280,clientHeight:800};assert.equal(renderer.startupScale(),.76,'Ordinary Retina views retain their existing detail');
renderer.canvas={clientWidth:402,clientHeight:874};assert.equal(renderer.startupScale(),.76);
globalThis.devicePixelRatio=1;renderer.canvas={clientWidth:1200,clientHeight:800};assert.equal(renderer.startupScale(),1);
console.log('Ball ride PASS: deterministic seeking, steady pitch, missing samples, real court projection, unchanged recording, bounded startup pixels.');
const nav=new Navigation([{x:0,z:0,w:2,d:2}]),start=new Vec3(-2,0,-1.25),end=new Vec3(2,0,-1.25),route=nav.path(start,end);
assert(route.length>1,'A walk that formerly brushed the furniture must detour');
let prior=start;for(const point of route){assert(nav.clearSegment(prior,point,.38),'The whole route clears shoulders, including corners');prior=point;}
assert(nav.path(start,new Vec3(0,0,-1.25)).length,'Close authored interactions remain reachable');
const recorder=new MotionRecorder(),player=new Character(playerSpec('arjan'),new Vec3(1,0,5),new Navigation(),{}),opponent=new Character(playerSpec('taylor'),new Vec3(1,0,-5),new Navigation(),{});
for(let i=0;i<40;i++){player.update(1/60);opponent.update(1/60);recorder.record(1/60,player,new Vec3(1,1,4-i/10),opponent);}
const timeline=new ReplayTimeline(recorder.clip),first=recorder.clip.frames[0];timeline.seek(first.time+.01);
assert(timeline.frame.opponent?.interpolated,'The second athlete is reconstructed between recorded frames');
const recorded=JSON.stringify(first.opponent.root);opponent.position.x+=5;assert.equal(JSON.stringify(first.opponent.root),recorded,'Live movement cannot change the recorded opponent');
assert(recorder.clip.frames.every(f=>!f.opponent.opponent),'Opponent capture is bounded, not recursive');
console.log('Shoulder clearance and detached, interpolated opponent recording PASS.');

const outFrames=[{ball:new Vec3(20,1,30)},{ball:new Vec3(-20,1,-30)}],bounds=ballMapBounds({frames:outFrames});
for(const frame of outFrames){const p=ballMapPoint(frame.ball);assert(p.x>=bounds[0]+12&&p.x<=bounds[0]+bounds[2]-12);assert(p.y>=bounds[1]+12&&p.y<=bounds[1]+bounds[3]-12);}

const next=recorder.clip.frames[1],changed={...next,opponent:{...next.opponent,body:next.opponent.body.slice(1)}};
assert.equal(interpolateFrame(first,changed,first.time+(next.time-first.time)*.25).opponent,first.opponent,'A changing expression cannot erase the receiving athlete');

nav.obstacles.length=0;assert.deepEqual(nav.path(start,end),[end],'Navigation caches cannot survive a furniture move');
