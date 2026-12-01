import assert from 'node:assert/strict';
import {Renderer} from '../dist/rendering/Renderer.js';
import {Vec3} from '../dist/rendering/Math3D.js';
let skinDraws=0;
const copies=[],draws=[],gl=new Proxy({DEPTH_BUFFER_BIT:256,NEAREST:9728},{get:(o,k)=>k in o?o[k]:(...args)=>{if(k==='blitFramebuffer')copies.push(args);if(k==='drawArrays')skinDraws++;}});
const renderer=Object.create(Renderer.prototype),lamp={},fixedTarget={},sun={};
Object.assign(renderer,{gl,lampFB:lamp,lampStaticFB:fixedTarget,lampStaticVP:null,lampStaticMeshes:[],staticData:new WeakMap(),geos:new Map([['box',{}]]),du:{},dsu:{},shadowCasters:0,prepareInstances:()=>{},drawRigidGeometry:(_g,_m,_u,group)=>draws.push(...group)});
const box=x=>({kind:'box',position:new Vec3(x,1,0),scale:new Vec3(1,1,1),color:'#ffffff'}),fixed=box(0),actor=box(1),vp=new Float32Array(16);vp[0]=vp[5]=vp[10]=vp[15]=1;
renderer.cacheStatic([fixed]);
function render(meshes=[fixed,actor],matrix=vp,fb=lamp){draws.length=0;renderer.shadowCasters=0;renderer.shadowPass(meshes,[],matrix,fb,1024);return [...draws];}
assert.deepEqual(render(),[fixed,actor]);assert.equal(renderer.shadowCasters,2);
actor.position.x=3;assert.deepEqual(render(),[actor],'Moving actors redraw; fixed architecture depth is reused');assert.equal(renderer.shadowCasters,2);
assert.equal(copies.length,2);assert(copies.every(args=>args[8]===gl.DEPTH_BUFFER_BIT&&args[9]===gl.NEAREST),'Copy depth without filtering or changing the silhouette');
const changed=vp.slice();changed[0]=.9;assert.deepEqual(render(undefined,changed),[fixed,actor],'Changed lamp projection invalidates its depth');
assert.deepEqual(render([actor],changed),[actor],'Removing architecture clears old cached shadows');
assert.deepEqual(render(),[fixed,actor]);
fixed.position.x=4;renderer.cacheStatic([fixed]);assert.deepEqual(render(),[fixed,actor],'Re-registering changed architecture invalidates its depth');
const cutaway={...fixed,alpha:.95};assert.deepEqual(render([fixed,actor,cutaway]),[actor,cutaway],'Presentation copies are dynamic even when based on static architecture');
assert.deepEqual(render(undefined,vp,sun),[fixed,actor],'Sun shadows remain fully dynamic');
assert.deepEqual(render([fixed,actor,{...fixed,noShadow:true}]),[actor],'Non-casters never enter either cache or live depth');
const skin={skin:{id:'animated'},boneMatrices:vp,position:new Vec3(),color:'#ffffff'};
Object.assign(renderer,{skinGeos:new Map([['animated',{vao:{},count:3}]]),bindSurface:()=>{},model:()=>vp});
renderer.shadowPass([fixed],[skin],vp,lamp,1024);skin.boneMatrices=changed;renderer.shadowPass([fixed],[skin],vp,lamp,1024);
assert.equal(skinDraws,2,'Skinned actors redraw every frame over restored static depth, including changed bone palettes');
console.log('Lamp shadow cache PASS: exact depth reuse, moving casters, projection/geometry invalidation, cutaways and dynamic sunlight.');

renderer.lampStaticFB=null;assert.deepEqual(render(),[fixed,actor],'Unavailable cache falls back to complete live lamp redraws');
const allocation=Object.create(Renderer.prototype);allocation.shadowEnabled=true;allocation.gl=new Proxy({FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>0},{get:(o,k)=>k in o?o[k]:()=>({})});
assert.equal(allocation.makeShadowTarget(1024,false)[2],false);assert.equal(allocation.shadowEnabled,true,'Optional cache allocation failure must not disable existing shadows');
