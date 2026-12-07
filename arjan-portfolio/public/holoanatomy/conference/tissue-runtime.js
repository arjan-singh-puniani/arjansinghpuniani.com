import * as THREE from 'three';
import { TISSUES } from './model.js';
import { skinDisplayDepth, skinShellIndices } from './skin-shell.js';
import { SurfaceTissue, weldSurface } from './deformation.js';
import { triangleContact, contactTriangle } from './surface-collision.js';
import { inciseSurface, restrictCutGrip } from './incision.js';
import { computeBoundsTree, acceleratedRaycast } from './vendor/mesh-bvh.js';
import { ELASTIC_DEFINITIONS, supportRegions, boundarySupportRegions, SURFACE_MECHANICS } from './anatomy.js';
export class TissueRuntime {
  constructor(scene,id) {
    this.scene=scene;this.id=id;
    const d=ELASTIC_DEFINITIONS[id];if(!d)throw Error('No source-backed surface support definition');
    this.meshes=[id,...d.coupled].flatMap(key=>scene.fragments.get(key)||[]);
    const positions=[],triangles=[];this.ranges=[];
    scene.scene.updateMatrixWorld(true);
    const v=new THREE.Vector3();
    for(const mesh of this.meshes) {
      const p=mesh.geometry.attributes.position,start=positions.length/3;
      this.ranges.push({mesh,start,count:p.count,inverse:mesh.matrixWorld.clone().invert()});
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);positions.push(v.x,v.y,v.z);}
      const indices=mesh.geometry.index?.array||Array.from({length:p.count},(_,i)=>i);
      for(const i of indices)triangles.push(start+i);
      p.setUsage(THREE.DynamicDrawUsage);
    }
    this.surface=weldSurface(positions,triangles);
    const insertion=[];
    for(const mesh of scene.fragments.get(d.insertionRegion)||[]) {
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);insertion.push(v.x,v.y,v.z);}
    }
    const contacts=[],distances=new Float64Array(this.surface.rest.length/3);
    const bones=['ZA_scapula','ZA_humerus','ZA_clavicle'].flatMap(key=>scene.fragments.get(key)||[]);
    const target={};
    for(let i=0;i<this.surface.rest.length;i+=3) {
      v.fromArray(this.surface.rest,i);let closest=null;
      for(const bone of bones) {
        const local=v.clone().applyMatrix4(bone.matrixWorld.clone().invert());
        const hit=bone.geometry.boundsTree.closestPointToPoint(local,target);
        if(!hit)continue;
        const point=hit.point.clone().applyMatrix4(bone.matrixWorld),distance=v.distanceTo(point);
        if(bone.userData.structureId==='ZA_scapula')distances[i/3]=distance;
        if(!closest || distance<closest.distance)closest={point,distance};
      }
      if(closest && closest.distance<.25 && closest.distance>1e-6) {
        const normal=v.clone().sub(closest.point).normalize();
        contacts.push({index:i/3,point:closest.point.toArray(),normal:normal.toArray(),margin:Math.min(closest.distance,.002)});
      }
    }
    this.supports=d.boundary?boundarySupportRegions(this.surface.rest,scene.parts.get(id).supports?.positions):supportRegions(this.surface.rest,insertion,distances);
    const complianceScale=new Float64Array(this.surface.rest.length/3).fill(1);
    for(const {mesh,start,count} of this.ranges)if(scene.parts.get(mesh.userData.structureId).tissue === 'TENDON') {
      for(let i=0;i<count;i++)complianceScale[this.surface.renderMap[start+i]]=.15;
    }
    this.skinDepth=skinDisplayDepth(scene.parts.get(id));
    this.interaction=d.boundary?SURFACE_MECHANICS[scene.parts.get(id).tissue]:{};
    this.solver=new SurfaceTissue({...this.interaction,...this.surface,pins:this.supports.pins,axis:this.supports.axis,contacts,complianceScale});
    this.contacts=contacts.length;
    this.source={surface:this.surface,ranges:this.ranges,solver:{...this.interaction,...this.surface,pins:this.supports.pins,axis:this.supports.axis,contacts,complianceScale},geometries:this.meshes.map(mesh=>mesh.geometry)};
    this.normals=new Float64Array(this.surface.rest.length);
  }
  sourceSample(hit) {
    const shell=hit.object===this.skinShell,range=shell?this.ranges[0]:this.ranges.find(r=>r.mesh===hit.object);
    if(!range||!hit.face)throw Error('Cut contact does not belong to the source surface');
    if(shell&&[hit.face.a,hit.face.b,hit.face.c].some(i=>i<this.solver.pins.length))return null; // Crop/cut rims have no independently supplied cutting topology.
    const attribute=hit.object.geometry.attributes.position,ids=[hit.face.a,hit.face.b,hit.face.c],vertices=ids.map(i=>new THREE.Vector3().fromBufferAttribute(attribute,i));
    const bary=THREE.Triangle.getBarycoord(hit.point.clone().applyMatrix4(range.inverse),...vertices,new THREE.Vector3());
    if(!bary)return null;
    const point=[0,0,0],weights=bary.toArray();
    ids.forEach((id,j)=>{const source=shell?id-this.solver.pins.length:this.surface.renderMap[range.start+id];for(let k=0;k<3;k++)point[k]+=this.surface.rest[source*3+k]*weights[j];});
    return {point,vertices:ids.map(id=>shell?id-this.solver.pins.length:this.surface.renderMap[range.start+id])};
  }
  collisionSnapshot() {
    this.collisionBefore=this.solver.x.slice();
  }
  limitCollisionMotion() {
    const x=this.solver.x,before=this.collisionBefore;if(!before||before.length!==x.length)return;
    // Bound frame-to-frame motion to keep the swept contact search local on phones.
    for(let i=0;i<x.length;i+=3){const d=Math.hypot(x[i]-before[i],x[i+1]-before[i+1],x[i+2]-before[i+2]);if(d>.04)for(let k=0;k<3;k++)x[i+k]=before[i+k]+(x[i+k]-before[i+k])*.04/d;}
  }
  refreshCollider() {
    let motion=0;
    if(this.collisionBefore?.length===this.solver.x.length)for(let i=0;i<this.solver.x.length;i++)motion=Math.max(motion,Math.abs(this.solver.x[i]-this.collisionBefore[i]));
    if(this.colliderFaces===this.surface.faces&&motion===0&&this.collisionMotion===0&&!this.collider.attributes.position.array.some((v,i)=>Math.abs(v-this.solver.x[i])>1e-6))return;
    if(this.colliderFaces!==this.surface.faces){
      this.collider?.dispose();this.collider=new THREE.BufferGeometry();
      this.collider.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(this.solver.x),3));
      this.collider.setIndex(new THREE.BufferAttribute(this.surface.faces,1));
      computeBoundsTree.call(this.collider,{indirect:true});this.colliderFaces=this.surface.faces;
      const neighbors=Array.from({length:this.solver.pins.length},()=>new Set());
      for(let f=0;f<this.surface.faces.length;f+=3){const ids=Array.from(this.surface.faces.slice(f,f+3));for(const a of ids)for(const b of ids)neighbors[a].add(b);}
      this.collisionNeighbors=neighbors;
    }
    this.collider.attributes.position.array.set(this.solver.x);this.collider.boundsTree.refit();
    this.collider.computeBoundingBox();
    if(this.collisionTriangles?.length!==this.surface.faces.length/3)this.collisionTriangles=[];
    for(let f=0;f<this.surface.faces.length;f+=3){
      const index=f/3,ids=Array.from(this.surface.faces.slice(f,f+3));
      const triangle=this.collisionTriangles[index]||{ids,before:[[],[],[]],after:[[],[],[]]};triangle.ids=ids;triangle.moving=false;
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){
        const a=(this.collisionBefore||this.solver.x)[ids[j]*3+k],b=this.solver.x[ids[j]*3+k];triangle.before[j][k]=a;triangle.after[j][k]=b;
        if(Math.abs(a-b)>1e-5)triangle.moving=true;
      }
      const prepared=contactTriangle(triangle.before,triangle.after);triangle.n0=prepared.n0;triangle.n1=prepared.n1;this.collisionTriangles[index]=triangle;
    }
    this.collisionMotion=motion;
  }
  collideWith(other) {
    const x=this.solver.x,previous=this.collisionBefore,ox=other.solver.x,op=other.collisionBefore;
    if(!previous||!op||previous.length!==x.length||op.length!==ox.length)return 0;
    const box=new THREE.Box3();let contacts=0;
    const tissue=this.scene.parts.get(this.id).tissue,otherTissue=this.scene.parts.get(other.id).tissue;
    const escapeSide=tissue==='SKIN'&&otherTissue==='FASCIA'?1:tissue==='FASCIA'&&otherTissue==='SKIN'?-1:0;
    for(let i=0;i<this.solver.pins.length;i++){
      if(this.solver.pins[i])continue;
      const start=previous.subarray(i*3,i*3+3),point=x.subarray(i*3,i*3+3);
      const moving=Math.hypot(point[0]-start[0],point[1]-start[1],point[2]-start[2])>1e-5;
      if(!moving&&other.collisionMotion<1e-5)continue;
      box.min.set(Math.min(start[0],point[0]),Math.min(start[1],point[1]),Math.min(start[2],point[2]));box.max.set(Math.max(start[0],point[0]),Math.max(start[1],point[1]),Math.max(start[2],point[2]));box.expandByScalar(.003+other.collisionMotion);
      if(!box.intersectsBox(other.collider.boundingBox))continue;
      other.collider.boundsTree.shapecast({intersectsBounds:bounds=>box.intersectsBox(bounds),intersectsTriangle:(_triangle,face)=>{
        const prepared=other.collisionTriangles[face],{ids,before,after}=prepared;
        if(!moving&&!prepared.moving)return false;
        if(other===this&&ids.some(id=>this.collisionNeighbors[i].has(id)))return false;
        const hit=triangleContact(start,point,before,after,.003,escapeSide,prepared);if(!hit)return false;
        x.set(hit.position,i*3);for(let k=0;k<3;k++)this.solver.velocity[i*3+k]=0;
        contacts++;return false;
      }});
    }
    this.collisionContacts=(this.collisionContacts||0)+contacts;this.collisionPairs||={};this.collisionPairs[other.id]=(this.collisionPairs[other.id]||0)+contacts;return contacts;
  }
  verticesAt(hit) {
    if(!hit?.face)return null;
    if(hit.object===this.skinShell)return [...new Set([hit.face.a,hit.face.b,hit.face.c].map(i=>i%this.solver.pins.length))];
    const range=this.ranges.find(r=>r.mesh===hit.object);
    return range?[hit.face.a,hit.face.b,hit.face.c].map(i=>this.surface.renderMap[range.start+i]):null;
  }
  isCutLip(hit) {
    return Boolean(this.verticesAt(hit)?.some(v=>this.seams?.some(pair=>pair.includes(v))));
  }
  grasp(point, hit=null) {
    this.cutTransition=null;let attachment=null;
    const precise=hit&&this.scene.state.dissection.tool==='lift'&&ELASTIC_DEFINITIONS[this.id].boundary;
    if(precise){
      const vertices=this.verticesAt(hit);if(!vertices)return false;
      const points=vertices.map(i=>new THREE.Vector3().fromArray(this.solver.x,i*3)),contact=new THREE.Vector3().fromArray(point);
      let weights;
      if(vertices.length===3){const bary=THREE.Triangle.getBarycoord(contact,...points,new THREE.Vector3());if(!bary)return false;weights=bary.toArray().map(w=>Math.max(0,w));}
      else if(vertices.length===2){const edge=points[1].clone().sub(points[0]),t=THREE.MathUtils.clamp(contact.clone().sub(points[0]).dot(edge)/(edge.lengthSq()||1),0,1);weights=[1-t,t];}
      else return false;
      const sum=weights.reduce((a,b)=>a+b,0);attachment={vertices,weights:weights.map(w=>w/sum)};
    }
    this.solver.maxPull=precise ? .18 : (this.interaction.maxPull||.2);
    if(!this.solver.grasp(point,attachment))return false;
    restrictCutGrip(this.surface.rest,this.solver.grabWeights,this.solver.grabbed,this.seams);
    return true;
  }
  advanceIncision(time) {
    const transition=this.cutTransition;if(!transition)return false;
    const t=Math.max(0,Math.min(1,(time-transition.start)/90)),ease=t*t*(3-2*t);
    for(let i=0;i<this.solver.x.length;i++)this.solver.x[i]=transition.from[i]+(this.solver.rest[i]-transition.from[i])*ease;
    this.solver.enforceBounds();if(t===1)this.cutTransition=null;return true;
  }
  update() {
    const v=new THREE.Vector3(),normal=new THREE.Vector3(),x=this.solver.x,n=this.normals;n.fill(0);
    for(let f=0;f<this.surface.faces.length;f+=3) {
      const a=this.surface.faces[f]*3,b=this.surface.faces[f+1]*3,c=this.surface.faces[f+2]*3;
      const abx=x[b]-x[a],aby=x[b+1]-x[a+1],abz=x[b+2]-x[a+2],acx=x[c]-x[a],acy=x[c+1]-x[a+1],acz=x[c+2]-x[a+2];
      const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
      n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz;
      n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz;
      n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz;
    }
    for(const {mesh,start,count,inverse} of this.ranges) {
      const p=mesh.geometry.attributes.position, normals=mesh.geometry.attributes.normal, normalMatrix=new THREE.Matrix3().getNormalMatrix(inverse);
      for(let i=0;i<count;i++) {
        v.fromArray(this.solver.x,this.surface.renderMap[start+i]*3).applyMatrix4(inverse);
        p.setXYZ(i,v.x,v.y,v.z);
        normal.fromArray(n,this.surface.renderMap[start+i]*3).applyMatrix3(normalMatrix).normalize();normals.setXYZ(i,normal.x,normal.y,normal.z);
      }
      p.needsUpdate=true;normals.needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
      mesh.geometry.boundsTree.refit();
    }
    this.updateSkinShell();
  }
  updateSkinShell() {
    if(!this.skinDepth)return;
    const owner=this.ranges[0].mesh,count=this.solver.pins.length;
    if(this.skinShellFaces!==this.surface.faces){
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*6),3).setUsage(THREE.DynamicDrawUsage));
      geometry.setIndex(new THREE.BufferAttribute(skinShellIndices(this.surface.faces,count),1));
      if(!this.skinShell){
        this.skinShell=new THREE.Mesh(geometry,this.scene.materials(owner)[0].clone());owner.add(this.skinShell);
        this.skinShell.material.color.set(TISSUES.SKIN.cutColor);
        this.skinShell.material.transparent=false;this.skinShell.material.opacity=1;this.skinShell.material.depthWrite=true;
        this.skinShell.raycast=acceleratedRaycast;this.skinShell.userData.structureId=this.id;this.skinShell.userData.derivedOperation='Source-author Solidify display depth; no fat or histological detail';
        this.skinShell.castShadow=true;this.skinShell.receiveShadow=true;
      }else{this.skinShell.geometry.dispose();this.skinShell.geometry=geometry;}
      this.skinShellFaces=this.surface.faces;
    }
    const positions=this.skinShell.geometry.attributes.position,point=new THREE.Vector3(),inverse=this.ranges[0].inverse;
    for(let i=0;i<count;i++){
      const offset=i*3,nx=this.normals[offset],ny=this.normals[offset+1],nz=this.normals[offset+2],length=Math.hypot(nx,ny,nz)||1;
      point.fromArray(this.solver.x,offset).applyMatrix4(inverse);positions.setXYZ(i,point.x,point.y,point.z);
      point.set(this.solver.x[offset]-nx/length*this.skinDepth,this.solver.x[offset+1]-ny/length*this.skinDepth,this.solver.x[offset+2]-nz/length*this.skinDepth).applyMatrix4(inverse);
      positions.setXYZ(i+count,point.x,point.y,point.z);
    }
    positions.needsUpdate=true;this.skinShell.geometry.computeVertexNormals();this.skinShell.geometry.computeBoundingSphere();
    if(this.skinShell.geometry.boundsTree)this.skinShell.geometry.boundsTree.refit();else computeBoundsTree.call(this.skinShell.geometry,{indirect:true});
    this.refreshSkinShell();this.skinShell.updateMatrixWorld(true);
  }
  refreshSkinShell() {
    if(!this.skinShell)return;
    const owner=this.ranges[0].mesh,source=this.scene.materials(owner)[0],target=this.skinShell.material;
    this.skinShell.visible=this.scene.state.mode==='peel'&&owner.visible&&source.opacity===1;
    if(target.clippingPlanes.length!==source.clippingPlanes.length)target.needsUpdate=true;
    target.clippingPlanes=source.clippingPlanes;target.emissive.copy(source.emissive);target.emissiveIntensity=source.emissiveIntensity;
  }
  demonstrateIncision() {
    if((this.incision?.count||0)>=16)return {error:'Sixteen cuts reached. Restore for a fresh specimen.'};
    const adjacent=Array.from({length:this.solver.pins.length},()=>[]);
    for(const e of this.solver.edges){const a=e.a/3,b=e.b/3;if(!this.solver.pins[a]&&!this.solver.pins[b]){adjacent[a].push(b);adjacent[b].push(a);}}
    for(let v=0;v<adjacent.length;v++)if(adjacent[v].length>=2){
      const samples=[adjacent[v][0],v,adjacent[v][1]].map(i=>Array.from(this.surface.rest.slice(i*3,i*3+3)));
      const result=this.incise(samples);if(!result.error)return result;
    }
    return {error:'No short supported surface demonstration is available here.'};
  }
  incise(samples,{continuation=false}={}) {
    continuation=Boolean(continuation&&this.incision);
    if(!continuation && (this.incision?.count||0)>=16 || this.solver.pins.length-this.source.solver.pins.length>1000)return {error:'This specimen reached its cut budget. Restore for a fresh specimen.'};
    const cut=inciseSurface(this.surface,samples.map(s=>s.point||s),this.solver.pins,samples.map(s=>s.vertices||null));if(cut.error)return cut;
    this.seams=[...(this.seams||[]),...cut.seams];
    const map=[],ranges=[];let face=0;
    for(const {mesh,start,inverse} of this.ranges){
      const old=mesh.geometry,index=old.index?.array||Array.from({length:old.attributes.position.count},(_,i)=>i),geometry=old.index?old.toNonIndexed():old.clone();
      const first=map.length;
      for(let i=0;i<index.length;i+=3){const oldFace=Array.from(index.slice(i,i+3),j=>this.surface.renderMap[start+j]);
        if(new Set(oldFace).size===3){map.push(...cut.faces.slice(face,face+3));face+=3;}else map.push(...oldFace);
      }
      mesh.geometry=geometry;computeBoundsTree.call(geometry,{indirect:true});
      if(!this.source.geometries.includes(old))old.dispose();
      ranges.push({mesh,start:first,count:index.length,inverse});
    }
    const config=this.solver,contacts=[],previousPose=this.solver.x.slice();
    const guards=new Map(config.contacts.map(c=>[c.index,c]));
    cut.parents.forEach((parent,index)=>{if(guards.has(parent))contacts.push({...guards.get(parent),index});});
    this.surface={rest:cut.rest,faces:cut.faces,renderMap:Uint32Array.from(map)};this.ranges=ranges;
    const iterations=this.solver.iterations;
    this.solver=new SurfaceTissue({...this.interaction,...this.surface,pins:Uint8Array.from(cut.parents,p=>config.pins[p]),axis:config.axis,contacts,complianceScale:Float64Array.from(cut.parents,p=>config.complianceScale[p])});
    this.solver.iterations=iterations;
    for(let i=0;i<cut.parents.length;i++)for(let k=0;k<3;k++)this.solver.x[i*3+k]=previousPose[cut.parents[i]*3+k];
    this.solver.previous.set(this.solver.x);this.solver.active=false;this.cutTransition={from:this.solver.x.slice(),start:performance.now()};
    this.normals=new Float64Array(cut.rest.length);
    this.contacts=contacts.length;
    this.incision={count:(this.incision?.count||0)+(continuation?0:1),segments:(this.incision?.segments||0)+1,seamParticles:(this.incision?.seamParticles||0)+cut.seams.length,sourceEdgeLength:(this.incision?.sourceEdgeLength||0)+cut.length,derivedOperation:cut.derivedOperation};this.update();return this.incision;
  }
  restore() {this.cutTransition=null;this.solver.restore();this.update();}
  resetIncision() {
    this.cutTransition=null;
    if(!this.incision){this.restore();return;}
    this.meshes.forEach((mesh,i)=>{mesh.geometry.dispose();mesh.geometry=this.source.geometries[i];});
    this.surface=this.source.surface;this.ranges=this.source.ranges;const iterations=this.solver.iterations;
    this.solver=new SurfaceTissue(this.source.solver);this.solver.iterations=iterations;
    this.normals=new Float64Array(this.surface.rest.length);this.contacts=this.source.solver.contacts.length;this.incision=null;this.seams=[];this.update();
  }
  diagnostics(){return {...this.solver.diagnostics(),supports:this.supports.report,skinShell:this.skinShell?{normalizedDepth:this.skinDepth,vertices:this.skinShell.geometry.attributes.position.count,triangles:this.skinShell.geometry.index.count/3,method:'Source-author inward Solidify display shell; unmeasured, render-only, no fat; collision uses source outer sheets'}:null,interaction:{...this.interaction,method:'Illustrative grip/fold tuning; no measured stiffness or volumetric fat'},contactGuards:this.contacts,incision:this.incision||null,collision:{contacts:this.collisionContacts||0,pairs:this.collisionPairs||{},method:"Swept two-sided vertex/triangle surface contacts; numerical clearance 0.003; no calibrated tissue thickness"}};}
}
