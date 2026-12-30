import * as T from './vendor/three.module.js'
const v=(...xyz)=>new T.Vector3(...xyz)
const amber=0xff794a,blue=0x65daf7
function arrow(group,origin,direction,length,color){
 if(length<.001)return
 const head=Math.min(.084,length*.32)
 group.add(new T.ArrowHelper(direction.normalize(),origin,length,color,head,head*.48))
}
function oval(group,position,scale,color){
 const mesh=new T.Mesh(new T.SphereGeometry(1,36,24),new T.MeshStandardMaterial({color,roughness:.35}))
 mesh.scale.set(...scale);mesh.position.copy(position);group.add(mesh)
}
export function overlays(scene,car){
 const group=new T.Group()
 scene.add(group)
 const wheels=['FL','FR','RL','RR'].map(k=>car.getObjectByName('Wheel_'+k))
 function clear(){
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  group.clear()
  wheels.forEach(w=>{w.rotation.y=0})
 }
 function flow({speed,height,angle},r){
  clear()
  if(!speed)return
  // Schematic paths, displaced around the envelope. Not a velocity solution.
  for(let i=-4;i<=4;i++){
   const x=i*.226,y=1.25-.098*Math.abs(i),kick=.15+angle*.014
   const path=new T.CatmullRomCurve3([v(x,.4,-3.28),v(x,.42+kick,-2.31),v(x,Math.max(y,.835),-1.48),v(x,y,.24),v(x,Math.max(y,.87),1.41),v(x,Math.abs(i)<4?1.26:.92,2.45),v(x*1.1,1.12+kick,3.25)])
   const material=new T.LineBasicMaterial({color:blue,transparent:true,opacity:.22+speed/600})
   group.add(new T.Line(new T.BufferGeometry().setFromPoints(path.getPoints(80)),material))
   arrow(group,path.getPoint(.32),path.getTangent(.32),speed/1050,blue)
   if(Math.abs(i)<3){
    const under=new T.CatmullRomCurve3([v(x,.032,-2.92),v(x,height/900,-.55),v(x,height/900,1.18),v(x,.185,2.25),v(x,.36,3.28)])
    group.add(new T.Line(new T.BufferGeometry().setFromPoints(under.getPoints(60)),material))
   }
  }
  const front=r.load*r.balance/100
  for(const [z,f] of [[-1.65,front],[1.65,r.load-front]])arrow(group,v(0,1.95,z),v(0,-1,0),f/10000,amber)
  arrow(group,v(0,1.55,-1),v(0,0,1),r.resistance/2900,amber)
 }
 function suspension(inputs,r){
  clear()
  wheels.forEach((wheel,i)=>{
   if(i<2)wheel.rotation.y=-(i===0?r.outer:r.inner)*Math.PI/180
   const length=r.wheels[i]/4000
   arrow(group,wheel.position.clone().add(v(0,.45+length,0)),v(0,-1,0),length,amber)
  })
 }
 function driver({braking,lateral},r){
  clear()
  const head=v(0,.754,.075)
  oval(group,v(0,.535,.098),[.192,.115,.181],0x414750)
  oval(group,v(0,.636,.097),[.063,.105,.073],0x242429)
  oval(group,head,[.126,.144,.146],0xf0eee8)
  oval(group,v(0,.759,.002),[.129,.055,.084],0x133043)
  for(const side of [-1,1]){
   oval(group,v(side*.094,.585,.057),[.035,.041,.155],0xff4e22)
   const arm=new T.CatmullRomCurve3([v(side*.145,.559,.07),v(side*.192,.526,-.164),v(side*.125,.585,-.326)])
   group.add(new T.Mesh(new T.TubeGeometry(arm,18,.034,10),new T.MeshStandardMaterial({color:0x343a45})))
  }
  const d=v(lateral,0,-braking).normalize()
  arrow(group,head.clone().addScaledVector(d,.15),d,r.force/680,amber)
 }
 return {clear,flow,suspension,driver}
}
