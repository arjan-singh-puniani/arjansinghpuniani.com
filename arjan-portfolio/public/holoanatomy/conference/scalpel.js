import * as THREE from 'three';
/** Original instrument illustration. Blade engagement is a visual cue, not a calibrated depth. */
export class Scalpel {
  constructor(scene) {
    this.group=new THREE.Group();this.group.name='Illustrative scalpel';this.group.visible=false;scene.add(this.group);
    const steel=new THREE.MeshStandardMaterial({color:0xd8e1e6,metalness:.45,roughness:.28});
    const bladeShape=new THREE.Shape();bladeShape.moveTo(0,0);bladeShape.bezierCurveTo(-.035,.045,-.11,.062,-.16,.052);bladeShape.lineTo(-.19,.017);bladeShape.lineTo(-.12,0);bladeShape.closePath();
    const blade=new THREE.Mesh(new THREE.ExtrudeGeometry(bladeShape,{depth:.004,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.001,bevelThickness:.001}),steel);blade.position.z=-.002;this.group.add(blade);
    const handle=new THREE.Mesh(new THREE.BoxGeometry(.34,.038,.017),steel);handle.position.set(-.34,.023,0);this.group.add(handle);
    const grip=new THREE.MeshStandardMaterial({color:0x405c60,metalness:.25,roughness:.55});
    const ribs=new THREE.InstancedMesh(new THREE.BoxGeometry(.003,.04,.02),grip,10);
    for(let i=0;i<10;i++)ribs.setMatrixAt(i,new THREE.Matrix4().makeTranslation(-.27-i*.018,.023,0));this.group.add(ribs);
    this.contact=new THREE.Vector3();this.normal=new THREE.Vector3();this.direction=new THREE.Vector3(1,0,0);this.targetRotation=new THREE.Quaternion();
  }
  show(hit,camera,engaged=false) {
    if(!hit){this.hide();return;}
    const normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
    if(normal.dot(camera.position.clone().sub(hit.point))<0)normal.negate();
    if(this.group.visible){const delta=hit.point.clone().sub(this.contact);delta.addScaledVector(normal,-delta.dot(normal));if(delta.lengthSq()>.00001)this.direction.copy(delta.normalize());}
    else this.direction.setFromMatrixColumn(camera.matrixWorld,0).addScaledVector(normal,-new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0).dot(normal)).normalize();
    this.direction.addScaledVector(normal,-this.direction.dot(normal));
    if(this.direction.lengthSq()<1e-8)this.direction.setFromMatrixColumn(camera.matrixWorld,1).addScaledVector(normal,-new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1).dot(normal));
    this.direction.normalize();
    this.contact.copy(hit.point);this.normal.copy(normal);
    const x=this.direction.clone().multiplyScalar(.94).addScaledVector(normal,-.342).normalize(),side=new THREE.Vector3().crossVectors(x,normal).normalize(),up=new THREE.Vector3().crossVectors(side,x).normalize(),y=up.multiplyScalar(.65).addScaledVector(side,.76).normalize(),z=new THREE.Vector3().crossVectors(x,y).normalize();
    this.targetRotation.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
    if(!this.group.visible)this.group.quaternion.copy(this.targetRotation);
    if(engaged&&!this.engaged)this.engagedAt=performance.now();
    this.engaged=engaged;this.group.visible=true;
  }
  advance(time) {
    if(!this.group.visible)return false;
    const dt=this.lastTime==null?16:Math.max(0,Math.min(50,time-this.lastTime));this.lastTime=time;
    this.group.quaternion.slerp(this.targetRotation,1-Math.exp(-dt/35));
    const turning=this.group.quaternion.angleTo(this.targetRotation)>.002;
    const progress=this.engaged?Math.max(0,Math.min(1,(time-this.engagedAt)/140)):0;
    this.depth=this.engaged?-.022+progress*.032:-.022;
    this.group.position.copy(this.contact).addScaledVector(this.normal,-this.depth);
    return turning||this.engaged&&progress<1;
  }
  hide(){this.group.visible=false;this.engaged=false;this.depth=0;this.lastTime=null;}
  diagnostics(){return{visible:this.group.visible,engaged:Boolean(this.engaged),illustrativeDepth:this.depth||0};}
}


/** Original forceps illustration; jaw motion communicates contact, not measured clamping force. */
export class Forceps {
  constructor(scene){
    this.group=new THREE.Group();this.group.name='Illustrative forceps';this.group.scale.setScalar(2);this.group.visible=false;scene.add(this.group);this.arms=[];
    const steel=new THREE.MeshStandardMaterial({color:0xc6d0d2,metalness:.55,roughness:.32});
    for(const side of [-1,1]){
      const arm=new THREE.Group();arm.position.set(0,.31,.05);this.group.add(arm);this.arms.push(arm);
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(side*.007,-.31,-.05),new THREE.Vector3(side*.027,-.25,-.025),new THREE.Vector3(side*.034,-.10,0),new THREE.Vector3(0,0,0)]);
      arm.add(new THREE.Mesh(new THREE.TubeGeometry(curve,14,.0035,6,false),steel));
      const tip=new THREE.Mesh(new THREE.BoxGeometry(.008,.028,.006),steel);tip.position.set(side*.007,-.298,-.05);arm.add(tip);
    }
    const joint=new THREE.Mesh(new THREE.BoxGeometry(.018,.03,.012),steel);joint.position.set(0,.31,.05);this.group.add(joint);this.target=new THREE.Quaternion();
  }
  show(point,normal,camera){
    const n=normal.clone().normalize();if(n.lengthSq()<.1)n.copy(camera.position).sub(point).normalize();if(n.dot(camera.position.clone().sub(point))<0)n.negate();
    const up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1).addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),.5);
    up.addScaledVector(n,-up.dot(n));
    if(up.lengthSq()<1e-8)up.setFromMatrixColumn(camera.matrixWorld,0).addScaledVector(n,-new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0).dot(n));
    up.normalize().addScaledVector(n,.7).normalize();
    const right=new THREE.Vector3().crossVectors(up,n).normalize(),back=new THREE.Vector3().crossVectors(right,up).normalize();
    this.target.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,back));
    if(!this.group.visible){this.started=performance.now();this.group.quaternion.copy(this.target);}
    this.group.position.copy(point);this.group.visible=true;
  }
  advance(time){
    if(!this.group.visible)return false;
    const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,progress=reduced?1:Math.max(0,Math.min(1,(time-this.started)/120)),ease=progress*progress*(3-2*progress);
    this.arms.forEach((arm,i)=>{arm.rotation.z=(i?1:-1)*.065*(1-ease);});if(reduced)this.group.quaternion.copy(this.target);else this.group.quaternion.slerp(this.target,.35);
    return progress<1||this.group.quaternion.angleTo(this.target)>.002;
  }
  hide(){this.group.visible=false;}
  diagnostics(){return{visible:this.group.visible,illustrative:true};}
}
