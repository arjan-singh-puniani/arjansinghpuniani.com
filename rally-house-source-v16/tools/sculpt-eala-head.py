"""Bake Eala's sculpt and expression surfaces on the existing verified athlete rig."""
import argparse,copy,hashlib,json,struct,subprocess,sys,shutil
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser();p.add_argument('assets',type=Path);p.add_argument('controls',type=Path);args=p.parse_args()
root=args.assets;blob=(root/'taylor.glb').read_bytes();size=struct.unpack_from('<I',blob,12)[0];source=json.loads(blob[20:20+size]);binary=blob[28+size:]
meta=json.loads((root/'provenance.json').read_text());assert hashlib.sha256(blob).hexdigest()==meta['sha256']
registration_file=Path(__file__).with_name('athlete-textures')/'eala-face-v3.registration.json';registration=json.loads(registration_file.read_text())
sculpt=json.loads(args.controls.read_text());controls=sculpt['controls'];origin=np.array([0,2.22,.13]);centres=(np.array([c['source'] for c in controls])-origin)/.1;delta=np.array([np.array(c['target'])-c['source'] for c in controls])
distance=np.linalg.norm(centres[:,None]-centres[None,:],axis=2);affine=np.column_stack([np.ones(len(centres)),centres]);system=np.block([[distance-np.eye(len(centres))*sculpt['regularization'],affine],[affine.T,np.zeros((4,4))]])
coeff=np.linalg.solve(system,np.vstack([delta,np.zeros((4,3))]))
def fit(points,normals):
 out=[];nn=[]
 for start in range(0,len(points),1500):
  p=points[start:start+1500];n=normals[start:start+1500];u=(p-origin)/.1;d=u[:,None]-centres;radius=np.linalg.norm(d,axis=2);offset=radius@coeff[:-4]+np.column_stack([np.ones(len(p)),u])@coeff[-4:]
  jacobian=np.eye(3)[None]+np.einsum('nci,cj->nji',d/np.maximum(radius[:,:,None],1e-8),coeff[:-4])/.1+coeff[-3:].T[None]/.1
  assert np.linalg.det(jacobian).min()>.12,'Sculpt folds the source surface'
  assert np.linalg.norm(offset,axis=1).max()<.06,'Sculpt exceeds the head envelope'
  normal=np.linalg.solve(np.swapaxes(jacobian,1,2),n[...,None])[...,0];normal/=np.linalg.norm(normal,axis=1)[:,None];out.append(p+offset);nn.append(normal)
 return np.vstack(out),np.vstack(nn)
def read(index):
 a=source['accessors'][index];v=source['bufferViews'][a['bufferView']];count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];dtype={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
 assert not v.get('byteStride');return np.frombuffer(binary,dtype=dtype,count=a['count']*count,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],count).copy()
eyes=next(m for m in source['meshes'] if m['name']=='eyes')['primitives'][0]['attributes'];eye_points,_=fit(read(eyes['POSITION']),read(eyes['NORMAL']));eye_points[:,1]+=.025
eye_centres=np.array([(eye_points[eye_points[:,0]*side>0].min(0)+eye_points[eye_points[:,0]*side>0].max(0))/2 for side in [-1,1]])
def facial_surface(points,normals):
 def shape(p):
  q=p.copy();smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
  for eye in eye_centres:
   x=p[:,0]-eye[0];y=p[:,1]-eye[1];front=smooth(.15,.18,p[:,2]);lid=smooth(.002,.009,y)*(1-smooth(.024,.037,y))*(1-smooth(.022,.038,np.abs(x)))*front
   q[:,1]-=.0008*lid;q[:,2]-=.0012*np.exp(-(x/.035)**2-((y-.025)/.016)**2)*front
   cheek_x=eye[0]+np.sign(eye[0])*.025;q[:,2]+=.0022*np.exp(-((p[:,0]-cheek_x)/.032)**2-((y+.045)/.035)**2)*smooth(.11,.16,p[:,2])
  return q
 result=shape(points);h=1e-5;j=np.stack([(shape(points+np.eye(3)[axis]*h)-shape(points-np.eye(3)[axis]*h))/(2*h) for axis in range(3)],axis=2)
 assert np.linalg.det(j).min()>.3,'Lid sculpt folds the source surface'
 n=np.linalg.solve(np.swapaxes(j,1,2),normals[...,None])[...,0];n/=np.linalg.norm(n,axis=1)[:,None];return result,n
doc={k:copy.deepcopy(source[k]) for k in ['asset','nodes','skins','materials','images','textures']};doc.update(meshes=[],accessors=[],bufferViews=[],buffers=[]);payload=bytearray()
def write(values,kind,component=5126):
 values=np.asarray(values,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[component]);payload.extend(bytes((-len(payload))%4));offset=len(payload);payload.extend(values.tobytes());view=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':values.nbytes});a={'bufferView':view,'componentType':component,'count':len(values),'type':kind}
 if kind=='VEC3':a.update(min=values.min(0).tolist(),max=values.max(0).tolist())
 doc['accessors'].append(a);return len(doc['accessors'])-1
doc['skins'][0]['inverseBindMatrices']=write(read(source['skins'][0]['inverseBindMatrices']),'MAT4')
neck=meta['bind']['neck'][1];head_bone=4;parts=[]
# The neck joins the existing body's actual cut contour, including its weights and normals.
kit=(root/'eala-kit.glb').read_bytes();kn=struct.unpack_from('<I',kit,12)[0];kd=json.loads(kit[20:20+kn]);kb=kit[28+kn:];ka=kd['meshes'][0]['primitives'][0]['attributes']
def kit_read(name):
 a=kd['accessors'][ka[name]];v=kd['bufferViews'][a['bufferView']];return np.frombuffer(kb,dtype='<u2' if a['componentType']==5123 else '<f4',count=a['count']*({'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]),offset=v.get('byteOffset',0)).reshape(a['count'],-1)
kp=kit_read('POSITION');cut=np.flatnonzero((np.abs(kp[:,1]-2.04)<2e-5)&(np.linalg.norm(kp[:,[0,2]],axis=1)<.14));assert len(cut)>10,'Missing body neck contour'
knorm=kit_read('NORMAL');kj=kit_read('JOINTS_0');kw=kit_read('WEIGHTS_0');kuv=kit_read('TEXCOORD_0');angles=np.arctan2(kp[cut,0],kp[cut,2]);neck_samples=[]
for mesh in source['meshes']:
 if mesh['name'] not in ['skin','eyes','hair']:continue
 primitive=mesh['primitives'][0];a=primitive['attributes'];positions=read(a['POSITION']);normals=read(a['NORMAL']);uv=read(a['TEXCOORD_0']);joints=read(a['JOINTS_0']).astype(int);weights=read(a['WEIGHTS_0']);indices=read(primitive['indices']).reshape(-1,3).astype(int);targets=[{k:read(v) for k,v in t.items()} for t in primitive['targets']]
 head=np.any((joints==head_bone)&(weights>.99),axis=1);tail=head&((uv[:,0]>.5)&(uv[:,1]>.8) if mesh['name']!='hair' else np.ones(len(head),dtype=bool))&(positions[:,2]<-.075);sculpted=head&~tail
 old=positions.copy();original_normals=normals.copy();positions[sculpted],normals[sculpted]=fit(old[sculpted],original_normals[sculpted])
 for t in targets:
  moved,normal=fit((old+t['POSITION'])[sculpted],(original_normals+t['NORMAL'])[sculpted]);t['POSITION'][sculpted]=moved-positions[sculpted];t['NORMAL'][sculpted]=normal-normals[sculpted]
 positions[head,1]+=.025
 if mesh['name']=='skin':
  before=positions.copy();before_normals=normals.copy();positions[sculpted],normals[sculpted]=facial_surface(before[sculpted],before_normals[sculpted])
  for t in targets:
   point,normal=facial_surface((before+t['POSITION'])[sculpted],(before_normals+t['NORMAL'])[sculpted]);t['POSITION'][sculpted]=point-positions[sculpted];t['NORMAL'][sculpted]=normal-normals[sculpted]
 top=meta['bind']['head'][1]+.055;short=tail&(positions[:,1]<top);positions[short,1]=top+(positions[short,1]-top)*.45;normals[short,1]/=.45;normals[short]/=np.linalg.norm(normals[short],axis=1)[:,None]
 if mesh['name']=='hair':indices=indices[~np.all((old[indices,1]<2.30)&(old[indices,2]>.10),axis=1)]
 if mesh['name']=='skin':
  indices=indices[~(np.any(~head[indices],axis=1)&np.any(old[indices,1]>1.88,axis=1))]
  # Register painted openings to their sculpted surface; the pixels themselves are unchanged.
  u,v=uv[:,0].copy(),uv[:,1].copy();smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));nose=np.exp(-(((u-.499612)/.035)**2+((v-.677337)/.012)**2))*head;mouth=smooth(.680,.692,v)*(1-smooth(.720,.743,v))*(1-smooth(.060,.10,np.abs(u-.498548)))*head
  marks=registration['features'];src=np.array([f['source'] for f in marks[:2]]);dst=np.array([f['target'] for f in marks[:2]]);weight=np.exp(-(((src[:,0]-.499612)/.035)**2+((src[:,1]-.677337)/.012)**2));horizontal=np.linalg.solve(np.column_stack([src[:,0]-.499612,np.ones(2)])*weight[:,None],dst[:,0]-src[:,0]);vertical=np.mean((dst[:,1]-src[:,1])/weight);lip=np.array(marks[2]['target'])-marks[2]['source']
  uv[:,0]+=nose*(horizontal[0]*(u-.499612)+horizontal[1])+mouth*lip[0];uv[:,1]+=nose*vertical+mouth*lip[1]
  # Extend the actual cut neck boundary beneath the collar, instead of hiding its gaps with a new object.
  edges={};_,welded=np.unique(np.round(old,6),axis=0,return_inverse=True)
  for triangle in indices[np.all(head[indices],axis=1)&~np.any(tail[indices],axis=1)]:
   for x,y in zip(triangle,np.roll(triangle,-1)):edges.setdefault(tuple(sorted((int(welded[x]),int(welded[y])))),[]).append((int(x),int(y)))
  boundary=[rows[0] for rows in edges.values() if len(rows)==1 and max(old[list(rows[0]),1])<2.10]
  # Source UV seams duplicate vertices, so only physical bottom cuts are extended.
  boundary=[(x,y) for x,y in boundary if max(old[[x,y],1])-min(old[[x,y],1])<.035 and np.linalg.norm(old[x]-old[y])<.04]
  # Stitch the complete contours; nearest-point overlaps leave a visible collar-shaped step.
  upper_ids=np.array(sorted(set(v for edge in boundary for v in edge)));_,unique=np.unique(np.round(old[upper_ids],6),axis=0,return_index=True);upper_ids=upper_ids[unique]
  upper_angles=np.mod(np.arctan2(positions[upper_ids,0],positions[upper_ids,2]),2*np.pi);order=np.argsort(upper_angles);upper_ids=upper_ids[order];upper_angles=upper_angles[order]
  _,unique=np.unique(np.round(kp[cut],6),axis=0,return_index=True);lower_ids=cut[unique];lower_angles=np.mod(np.arctan2(kp[lower_ids,0],kp[lower_ids,2]),2*np.pi);order=np.argsort(lower_angles);lower_ids=lower_ids[order];lower_angles=lower_angles[order]
  assert len(upper_ids)>8 and len(lower_ids)>8,'Missing a complete neck contour'
  bridge_upper=[];bridge_lower=[]
  for ids,is_lower in [(upper_ids,False),(lower_ids,True)]:
   for vertex in ids:
    if is_lower:point=kp[vertex];normal=knorm[vertex];coord=kuv[vertex];bones=kj[vertex];influence=kw[vertex]
    else:
     angle=np.arctan2(positions[vertex,0],positions[vertex,2]);at=cut[np.argmin(np.abs(np.arctan2(np.sin(angles-angle),np.cos(angles-angle))))]
     point=positions[vertex];normal=normals[vertex];coord=kuv[at];bones=joints[vertex];influence=weights[vertex];neck_samples.append({'headUV':uv[vertex].tolist(),'bodyUV':coord.tolist()})
    (bridge_lower if is_lower else bridge_upper).append(len(positions));positions=np.vstack([positions,point]);normals=np.vstack([normals,normal]);uv=np.vstack([uv,coord]);joints=np.vstack([joints,bones]);weights=np.vstack([weights,influence])
    for t in targets:
     for key in ['POSITION','NORMAL']:t[key]=np.vstack([t[key],[0,0,0] if is_lower else t[key][vertex]])
  i=j=0;new_indices=[];nu,nl=len(bridge_upper),len(bridge_lower)
  while i<nu or j<nl:
   next_upper=upper_angles[(i+1)%nu]+(2*np.pi if i+1>=nu else 0) if i<nu else np.inf
   next_lower=lower_angles[(j+1)%nl]+(2*np.pi if j+1>=nl else 0) if j<nl else np.inf
   if next_upper<next_lower:triangle=[bridge_upper[i%nu],bridge_lower[j%nl],bridge_upper[(i+1)%nu]];i+=1
   else:triangle=[bridge_upper[i%nu],bridge_lower[j%nl],bridge_lower[(j+1)%nl]];j+=1
   point=positions[triangle];normal=np.cross(point[1]-point[0],point[2]-point[0]);reference=normals[triangle].sum(0)
   if np.dot(normal,reference)<0:triangle.reverse()
   assert np.linalg.norm(normal)>1e-12,'Degenerate neck bridge triangle'
   new_indices.append(triangle)
  indices=np.vstack([indices,new_indices])
  # Smooth the closed-lid surface across the source's duplicated UV corners.
  closed=positions+targets[2]['POSITION'];_,weld=np.unique(np.round(closed,6),axis=0,return_inverse=True);smooth=np.zeros((weld.max()+1,3));tri=closed[indices];area=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);reference=(normals+targets[2]['NORMAL'])[indices].sum(1);area[np.einsum('ij,ij->i',area,reference)<0]*=-1
  for corner in range(3):np.add.at(smooth,weld[indices[:,corner]],area)
  smooth=smooth[weld];smooth/=np.maximum(np.linalg.norm(smooth,axis=1)[:,None],1e-8);lid=(np.linalg.norm(targets[2]['POSITION'],axis=1)>.0005)&(positions[:,1]>2.19)&(positions[:,2]>.16)
  targets[2]['NORMAL'][lid]=smooth[lid]-normals[lid]
 used=np.unique(indices);mapping=np.full(len(positions),-1);mapping[used]=np.arange(len(used));indices=mapping[indices]
 attrs={name:write(value[used],kind,component) for name,value,kind,component in [('POSITION',positions,'VEC3',5126),('NORMAL',normals,'VEC3',5126),('TEXCOORD_0',uv,'VEC2',5126),('JOINTS_0',joints,'VEC4',5123),('WEIGHTS_0',weights,'VEC4',5126)]}
 out={'attributes':attrs,'indices':write(indices.reshape(-1,1),'SCALAR',5125),'material':primitive['material'],'targets':[{k:write(v[used],'VEC3') for k,v in t.items()} for t in targets]};doc['meshes'].append({'name':mesh['name'],'primitives':[out],'extras':mesh['extras']});parts.append({'name':mesh['name'],'vertices':len(used),'triangles':len(indices)})
# Reuse the existing visor geometry, authored onto the same head bone instead of a second pose path.
module=Path(__file__).resolve().parents[1]/'dist/animation/TaylorHuman.js'
code="""import {pathToFileURL} from 'node:url';const {humanHairMeshes}=await import(pathToFileURL(process.argv[1])),{Vec3}=await import(pathToFileURL(process.argv[2]));console.log(JSON.stringify(humanHairMeshes(new Vec3(...JSON.parse(process.argv[3])),0,0,{visor:true,hairStyle:'tied'}).filter(m=>m.skin?.id.startsWith('tennis-visor-')).map(m=>({p:Array.from(m.skin.positions),n:Array.from(m.skin.normals),origin:m.position}))));"""
visors=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,str(module),str(module.parent.parent/'rendering/Math3D.js'),json.dumps(meta['bind']['head'])],text=True))
for kind,g in zip(['visorBand','visorBrim'],visors):
 positions=np.array(g['p']).reshape(-1,3)+[g['origin']['x'],g['origin']['y']+.025,g['origin']['z']];normals=np.array(g['n']).reshape(-1,3);joints=np.zeros((len(positions),4),dtype=int);joints[:,0]=head_bone;weights=np.zeros_like(joints,dtype=float);weights[:,0]=1
 material=len(doc['materials']);doc['materials'].append({'name':kind,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1]},'doubleSided':True})
 attrs={name:write(value,kind,component) for name,value,kind,component in [('POSITION',positions,'VEC3',5126),('NORMAL',normals,'VEC3',5126),('JOINTS_0',joints,'VEC4',5123),('WEIGHTS_0',weights,'VEC4',5126)]};doc['meshes'].append({'name':kind,'primitives':[{'attributes':attrs,'material':material}]});parts.append({'name':kind,'vertices':len(positions),'triangles':len(positions)//3})
doc['nodes']=doc['nodes'][:len(doc['skins'][0]['joints'])]+[{'mesh':i,'skin':0} for i in range(len(doc['meshes']))];doc['scenes']=[{'nodes':list(range(len(doc['nodes'])))}];doc['scene']=0;doc['buffers']=[{'byteLength':len(payload)}];payload.extend(bytes((-len(payload))%4));header=json.dumps(doc,separators=(',',':')).encode();header+=b' '*((-len(header))%4);glb=struct.pack('<III',0x46546c67,2,28+len(header)+len(payload))+struct.pack('<II',len(header),0x4e4f534a)+header+struct.pack('<II',len(payload),0x004e4942)+payload
(root/'eala-head.glb').write_bytes(glb)
blender=shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender'
blender_script=Path(__file__).with_name('sculpt-eala-blender.py')
subprocess.run([blender,'--background','--factory-startup','--python-exit-code','1','--python',str(blender_script),'--',str(root)],check=True)
glb=(root/'eala-head.glb').read_bytes()
final_doc=json.loads(glb[20:20+struct.unpack_from('<I',glb,12)[0]])
parts=[{'name':m['name'],'vertices':final_doc['accessors'][m['primitives'][0]['attributes']['POSITION']]['count'],'triangles':final_doc['accessors'][m['primitives'][0].get('indices',m['primitives'][0]['attributes']['POSITION'])]['count']//3} for m in final_doc['meshes']]
record={k:meta[k] for k in ['author','license','source','boneMap']};record.update(sha256=hashlib.sha256(glb).hexdigest(),rigSha256=meta['sha256'],kitSha256=hashlib.sha256(kit).hexdigest(),registrationSha256=hashlib.sha256(registration_file.read_bytes()).hexdigest(),skinTextureSha256=meta['textures']['eala-skin.webp'],neckSamples=neck_samples,parts=parts,sculptSha256=hashlib.sha256(args.controls.read_bytes()).hexdigest(),scriptSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),blenderScriptSha256=hashlib.sha256(blender_script.read_bytes()).hexdigest(),limit='Reference-guided authored Eala head; not a scan. Likeness requires visual review.')
(root/'eala-head.json').write_text(json.dumps(record,indent=2)+'\n')
# Pack against this neck's samples, then bind the final paint checksum to the sculpt.
subprocess.run([sys.executable,str(Path(__file__).with_name('pack-cast-textures.py')),str(root),'eala'],check=True)
record['skinTextureSha256']=json.loads((root/'provenance.json').read_text())['textures']['eala-skin.webp'];(root/'eala-head.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({'bytes':len(glb),'parts':parts}))
