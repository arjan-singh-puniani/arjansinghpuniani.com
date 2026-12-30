import {overlays} from './experiments.js'
import * as T from './vendor/three.module.js'
import {OrbitControls} from './vendor/OrbitControls.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
const V=(...v)=>new T.Vector3(...v)
const views=[[.84,.325,-.68],[0,.31,-1],[1,.19,0],[.21,.34,1],[0,1,-.001]]
const parts=[
 /Front_wing|Front_endplate|Nose/,
 /Sidepod|Radiator|Intake/,
 /Halo|Cockpit|Seat|Steering|Harness/,
 /Suspension|pushrod/,
 /Wheel_|Tire_|Rim_|Bead|Hub/,
 /Brake|Caliper|disc/,
 /Floor|Diffuser/,
 /Rear_wing|Rear_endplate|swan/,
 /Engine|Airbox/
]
function part(o){
 const name=o.parent.name+' '+o.name
 const index=parts.findIndex(r=>r.test(name))
 return index<0?8:index
}
// Radiance above unity is preserved through roughness-dependent PMREM filtering.
function studioMap(renderer){
 const w=512,h=256,data=new Float32Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h
  const strip=(a,b,c,d)=>u>a&&u<b&&v>c&&v<d
  const light=strip(.12,.48,.76,.82)||strip(.59,.92,.67,.702)?3.1:
    strip(.02,.14,.51,.67)||strip(.52,.55,.51,.8)?3:strip(.7,.99,.48,.51)?1.8:v>.5?.13:.055
  data.set([light*.93,light,light*1.09,1],4*(y*w+x))
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
 tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true
 const gen=new T.PMREMGenerator(renderer),map=gen.fromEquirectangular(tex)
 gen.dispose();tex.dispose()
 return map
}
function stage(scene){
 const floor=new T.Mesh(new T.PlaneGeometry(160,160),new T.ShaderMaterial({
 vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
 fragmentShader:`varying vec3 p;
 void main(){
 vec2 q=p.xz;
 float r=length(q);
 float v=.065+.335*exp(-dot(q-vec2(-1.,1.),q-vec2(-1.,1.))*.044);
 float occlusion=exp(-pow(abs(q.x)*1.24,3.)-pow(abs(q.y)*.51,5.));
 float tires=length((abs(q)-vec2(.79,1.65))*vec2(3.,4.));
 v*=1.-.86*occlusion;
 v*=1.-.97*exp(-tires*tires);
 v+=.065*(1.-smoothstep(.001,.007,abs(r-3.06)))+.02*(1.-smoothstep(.001,.018,abs(r-3.10)));
 v+=.015*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 gl_FragColor=vec4(v*vec3(.94,.99,1.07),1.);
 }`}))
 floor.rotation.x=-Math.PI/2;scene.add(floor)
 const shadow=new T.Mesh(floor.geometry,new T.ShadowMaterial({opacity:.37}))
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.001;shadow.receiveShadow=true;scene.add(shadow)
 const key=new T.DirectionalLight(0xffeee0,2.5)
 key.position.set(3,7,-2);key.castShadow=true;key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:16})
 key.shadow.normalBias=.007;key.shadow.bias=-.0002;key.shadow.radius=4
 const rim=new T.DirectionalLight(0xc8dfff,2.15);rim.position.set(-4,3,3)
 scene.add(key,rim,new T.HemisphereLight(0xffffff,0xbec2cb,.46))
}
export async function studio(select){
 const canvas=document.querySelector('canvas'),mark=document.querySelector('#mark')
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.025,100)
 scene.background=new T.Color(0x121317)
 const controls=new OrbitControls(camera,canvas)
 controls.minDistance=.66;controls.maxDistance=20;controls.maxPolarAngle=1.525
 controls.screenSpacePanning=false
 const asset=new GLTFLoader().loadAsync('./assets/apex-01.glb')
 stage(scene)
 const map=studioMap(renderer);scene.environment=map.texture
 const car=(await asset).scene
 scene.add(car)
 const lab=overlays(scene,car)
 const meshes=[]
 car.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=o.receiveShadow=true
  o.material=o.material.clone()
  o.userData.section=part(o)
  meshes.push(o)
 })
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let motion,request,anchor,current=-1,focus=-1,dirty=true,automatic=1.65
 function draw(now){
  request=0
  if(motion){
   const m=motion,t=Math.min(1,Math.max(0,(now-m.start)/m.duration)),f=t*t*(3-2*t)
   const a=m.a.clone()
   a.theta+=(m.b.theta-a.theta)*f;a.phi+=(m.b.phi-a.phi)*f;a.radius+=(m.b.radius-a.radius)*f
   controls.target.lerpVectors(m.from,m.to,f)
   camera.position.setFromSpherical(a).add(controls.target)
   controls.update()
   if(t===1)motion=null
   else schedule()
  }
  if(anchor){
   const p=anchor.clone().project(camera)
   mark.hidden=p.z>1||Math.abs(p.x)>.87||Math.abs(p.y)>.87
   mark.style.left=Math.max(75,Math.min(canvas.clientWidth-75,(p.x+1)*canvas.clientWidth/2))+'px'
   mark.style.top=(1-p.y)*canvas.clientHeight/2+'px'
  }
  if(dirty||motion){renderer.render(scene,camera);dirty=false}
 }
 function schedule(){dirty=true;if(!request)request=requestAnimationFrame(draw)}
 controls.addEventListener('change',schedule)
 controls.addEventListener('start',()=>{motion=null})
 function move(dir,target,distance,duration=740){
  const a=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
  const b=new T.Spherical().setFromVector3(dir.normalize().multiplyScalar(distance))
  a.theta=b.theta+Math.atan2(Math.sin(a.theta-b.theta),Math.cos(a.theta-b.theta))
  motion={a,b,from:controls.target.clone(),to:target,start:performance.now(),duration:reduced.matches?1:duration}
  schedule()
 }
 function overview(index=0,intro=false){
  const portrait=camera.aspect<1,opening=current<0
  const dir=V(...views[index])
  const width=[6.45,3.25,6.45,3.65,3.7][index]
  const distance=Math.max([5.3,5.8,4.6,6.4,12][index],width/(camera.aspect*.515)+.54)
  const to=V(0,opening?(portrait?-.07:.18):.28,-.31)
  if(intro){
   controls.target.copy(to)
   camera.position.copy(dir).normalize().multiplyScalar(distance*1.06).applyAxisAngle(V(0,1,0),-.25).add(to)
   controls.update()
  }
  move(dir,to,distance,intro?1650:700)
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  camera.aspect=w/h;camera.updateProjectionMatrix()
  const level=document.querySelector('#quality').value
  renderer.setPixelRatio(Math.min(devicePixelRatio,({Low:.85,Medium:1.25,High:2,Auto:w<600?1.25:automatic})[level]))
  renderer.setSize(w,h,false)
  schedule()
 }
 resize()
 overview(0,true)
 let first=true;const observer=new ResizeObserver(()=>{if(first){first=false;return}resize();if(focus<0&&current!==6)overview(document.querySelector('#view').selectedIndex)})
 observer.observe(canvas)
 document.querySelector('#quality').onchange=resize
 let pointer
 canvas.addEventListener('pointerdown',e=>{pointer=[e.clientX,e.clientY]})
 canvas.addEventListener('click',e=>{
  if(!pointer||Math.hypot(e.clientX-pointer[0],e.clientY-pointer[1])>5)return
  const ray=new T.Raycaster()
  ray.setFromCamera({x:e.offsetX*2/canvas.clientWidth-1,y:1-e.offsetY*2/canvas.clientHeight},camera)
  const hit=ray.intersectObjects(meshes.filter(o=>o.visible),false)[0]
  if(hit&&current<=0)select(hit.object.userData.section)
 })
 function inspect(index,label,explode=false,solo=false){
  focus=index
  const bounds=new T.Box3()
  for(const key of ['FL','FR','RL','RR']){
   const wheel=car.getObjectByName('Wheel_'+key)
   wheel.position.x=(key.endsWith('L')?1:-1)*((key.startsWith('F')?.8:.7625)+(explode||index===5?.56:0))
  }
  car.updateMatrixWorld(true)
  for(const o of meshes){
   const selected=index===o.userData.section
   o.visible=(!solo||selected)&&!(explode&&/^(Sidepod_|Engine_cover|Engine_shark)/.test(o.name))
   o.material.emissive.setHex(selected?0x501803:o.name==='Rain_light'?0xff3300:0)
   if(selected&&o.visible)bounds.expandByObject(o)
  }
  anchor=null;mark.hidden=true
  if(index<0||bounds.isEmpty()){overview();return}
  const center=bounds.getCenter(V())
  if(index===4||index===5)center.copy(car.getObjectByName((index===4?'Wheel_':'Brake_')+'FL').getWorldPosition(V()))
  const direction=index===5?[.45,.55,-1]:index>=6?[1,.6,.68]:[1,.54,-.65]
  const span=[2.6,3.2,1.62,4.6,1.3,1.1,4,1.9,2.8][index]
  move(V(...direction),center,span/(.51*Math.min(1,camera.aspect)))
  mark.textContent=label;anchor=center.clone();anchor.y+=span*.29
  schedule()
 }
 return {overview,inspect,experiment(name,inputs,result){
  lab[name](inputs,result);schedule()
 },chapter(i){
  current=i;lab.clear();inspect(-1)
  if(i===6)move(V(.53,.86,-.8),V(0,.65,0),1.83)
  if(i===1||i===3)overview(2)
  if(i===2)overview(4)
 },dispose(){
  observer.disconnect();cancelAnimationFrame(request);controls.dispose()
  scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
  map.dispose();renderer.dispose()
 }}
}
