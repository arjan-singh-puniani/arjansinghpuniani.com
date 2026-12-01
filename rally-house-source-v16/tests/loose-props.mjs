import assert from 'node:assert/strict';
import {LooseProps} from '../dist/world/LooseProps.js';
import {Navigation} from '../dist/world/Navigation.js';
import {World} from '../dist/world/World.js';
import {Vec3} from '../dist/rendering/Math3D.js';
import {Character} from '../dist/entities/Character.js';
import {playerSpec} from '../dist/content/PlayerAvatars.js';

const cone=(x,z,id)=>({kind:'cone',id:`loose-cone-${id}`,position:new Vec3(x,.16,z),scale:new Vec3(.3,.32,.3),rotation:new Vec3(),color:'#d89'});
const endpoints=[];
for(const hz of [30,60,120]){
 const staticMeshes=[cone(0,0,0),cone(.65,0,1)],props=new LooseProps(staticMeshes),nav=new Navigation(),actor={position:new Vec3(-1,0,0)};
 assert.equal(staticMeshes.length,0,'Moving cones cannot remain in the renderer’s static cache');
 props.update(1/hz,[actor],nav);
 for(let i=1;i<=hz;i++){actor.position.x=-1+i/hz*1.5;props.update(1/hz,[actor],nav);}
 assert(props.bodies.every(b=>b.mesh.position.x>.6),'A body bump moves the first cone and transfers motion to its neighbour');
 for(const b of props.bodies)assert(Math.hypot(b.mesh.position.x-actor.position.x,b.mesh.position.z-actor.position.z)>=.489,'A cone separates from the player capsule');
 for(let i=0;i<hz*3;i++)props.update(1/hz,[],nav);
 assert(props.bodies.every(b=>b.velocity.len()===0),'Floor friction settles props without endless jitter');
 assert(Vec3.sub(props.bodies[0].mesh.position,props.bodies[1].mesh.position).len()>=.299,'Settled cones do not overlap');
 endpoints.push(props.bodies.map(b=>b.mesh.position.x));
}
for(let i=1;i<endpoints.length;i++)for(let j=0;j<2;j++)assert(Math.abs(endpoints[i][j]-endpoints[0][j])<.06,'Bump outcome is stable across frame rates');
for(const rotation of [0,.6]){
 const props=new LooseProps([cone(-1,0,0)]),nav=new Navigation([{x:0,z:0,w:.06,d:4,rotation}]);
 props.bodies[0].velocity.x=18;
 for(let i=0;i<120;i++){props.update(1/30,[],nav);assert(!nav.isBlocked(props.bodies[0].mesh.position.x,props.bodies[0].mesh.position.z,.15),'A fast cone cannot tunnel through rotated furniture');}
}
const pinned=new LooseProps([cone(-.181,0,0)]),wall=new Navigation([{x:0,z:0,w:.06,d:4}]),walker={position:new Vec3(-1,0,0)};
pinned.update(1/60,[walker],wall);
for(let i=0;i<120;i++){const step=pinned.limitStep(walker.position,new Vec3(1,0,0),.04,wall);walker.position.x+=step;pinned.update(1/60,[walker],wall);}
assert(pinned.bodies[0].mesh.position.x-walker.position.x>=.489,'Pinned props stop an approaching character before overlap');
assert.equal(pinned.limitStep(walker.position,new Vec3(-2,0,0),.04,wall),.04,'The character can immediately back away from a blocked prop');
const pile=new LooseProps([cone(-.181,0,0),cone(-.50,0,1)]),pusher={position:new Vec3(-1.5,0,0)};
pile.update(1/60,[pusher],wall);
for(let i=0;i<180;i++){
 pusher.position.x+=pile.limitStep(pusher.position,new Vec3(1,0,0),.04,wall);pile.update(1/60,[pusher],wall);
 assert(Vec3.sub(pile.bodies[0].mesh.position,pile.bodies[1].mesh.position).len()>=.299,'A cone pile cannot compress through itself against furniture');
 for(const b of pile.bodies)assert(Math.hypot(b.mesh.position.x-pusher.position.x,b.mesh.position.z-pusher.position.z)>=.489,'A blocked cone chain stops the body before overlap');
}
const pedestrian=new Character(playerSpec('arjan'),new Vec3(-.65,0,-1),wall,{});
wall.limitStep=(a,b,s)=>pinned.limitStep(a,b,s,wall);wall.looseObstacles=()=>pinned.bodies.map(b=>({x:b.mesh.position.x,z:b.mesh.position.z,w:2*(b.radius+.12),d:2*(b.radius+.12),radius:b.radius+.12}));
pedestrian.goTo(new Vec3(-.65,0,1));
for(let i=0;i<600;i++){pedestrian.update(1/60);pinned.update(1/60,[pedestrian],wall);assert(Math.hypot(pedestrian.position.x-pinned.bodies[0].mesh.position.x,pedestrian.position.z-pinned.bodies[0].mesh.position.z)>=.489,'The walking detour keeps the body outside the pinned cone');}
assert(Vec3.sub(pedestrian.position,new Vec3(-.65,0,1)).len()<.01,'A pinned prop reroutes a walker instead of trapping its activity');
const world=new World();assert.equal(world.looseProps.bodies.length,8);
assert(!world.meshes.some(m=>m.id?.startsWith('loose-cone-')));
for(const p of [[-5.5,5.9],[10.7,7.1],[-6.4,-7],[-8.35,8.45]])assert(world.nav.isBlocked(...p),'Floor fixtures block navigation');
const idle=JSON.stringify(world.looseProps.meshes());world.looseProps.update(0,[{position:new Vec3(-6.9,0,1.45)}],world.nav);assert.equal(JSON.stringify(world.looseProps.meshes()),idle,'Pausing does not move a prop');
console.log(JSON.stringify({endpoints,cones:world.looseProps.bodies.length}));
console.log('Loose props PASS: walking contact, transfer, friction, no cone overlap, swept solids, pause and static-cache exclusion.');

// A reachable point beside a round cone must not be rejected by its bounding-box corner.
const round=new Navigation([{x:0,z:0,w:.52,d:.52,radius:.26}]);
assert(!round.isBlocked(.35,.35));assert(round.clearSegment(new Vec3(.35,0,.35),new Vec3(1,0,1)));
assert(!round.clearSegment(new Vec3(-1,0,0),new Vec3(1,0,0)),'Circle clearance also blocks a crossing segment');
const arrival=new Character(playerSpec('arjan'),new Vec3(-.685,0,0),wall,{});
arrival.goTo(new Vec3(-.66,0,0));
for(let i=0;i<120;i++)arrival.update(1/60);
assert(arrival.pathIndex>=arrival.path.length,'A blocked final centimetre completes arrival without entering the pinned cone');
assert(pinned.bodies[0].mesh.position.x-arrival.position.x>=.489);

const between=new LooseProps([cone(0,0,0)]),open=new Navigation(),approaching={position:new Vec3(-1,0,0)},bystander={position:new Vec3(.491,0,0)};
between.update(1/60,[approaching,bystander],open);
for(let i=0;i<120;i++){
 approaching.position.x+=between.limitStep(approaching.position,new Vec3(1,0,0),.04,open);
 between.update(1/60,[approaching,bystander],open);
 for(const person of [approaching,bystander])assert(Math.hypot(person.position.x-between.bodies[0].mesh.position.x,person.position.z-between.bodies[0].mesh.position.z)>=.489,'A cone between two people cannot pass through either body');
}
for(const hz of [30,60,120])for(const crossing of [false,true]){
 const nav=new Navigation(),a=new Character(playerSpec('arjan'),new Vec3(-2,0,0),nav,{}),b=new Character(playerSpec('taylor'),crossing?new Vec3(0,0,-2):new Vec3(2,0,0),nav,{});
 a.crowd=b.crowd=[a,b];const goalA=new Vec3(2,0,0),goalB=crossing?new Vec3(0,0,2):new Vec3(-2,0,0);a.goTo(goalA);b.goTo(goalB);
 for(let i=0;i<hz*15;i++){a.update(1/hz);b.update(1/hz);assert(Vec3.sub(a.position,b.position).len()>=.82,'Crossing and head-on walkers preserve body clearance');}
 assert(Vec3.sub(a.position,goalA).len()<.001&&Vec3.sub(b.position,goalB).len()<.001,'Both walkers finish their routes instead of deadlocking');
}
console.log('Character contact PASS: head-on/crossing routes and a cone pinned between two people.');

for(const rotation of [0,Math.PI/4,Math.PI/2])assert(!world.canPlace(-6.35,1.45,'plant',rotation),'Building furniture cannot enclose a loose cone');
assert(world.canPlace(-5,3.5,'plant'),'Loose-prop protection leaves free building spots available');
