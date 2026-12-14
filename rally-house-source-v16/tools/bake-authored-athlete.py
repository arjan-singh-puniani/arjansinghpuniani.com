import json, struct, hashlib, argparse, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
parser=argparse.ArgumentParser(description='Bake the licensed Rally House athlete; requires NumPy, Pillow and Blender 4.0.')
parser.add_argument('core',type=Path);parser.add_argument('system',type=Path,help='Clothing sources, or existing runtime athlete assets with --sleeveless');parser.add_argument('output',type=Path);parser.add_argument('--sleeveless',action='store_true',help='Bake the tour top and exposed arms on the existing athlete rig');args=parser.parse_args()
SRC=args.core;ROOT=args.system;OUT=args.output;OUT.mkdir(parents=True,exist_ok=True)
def obj(path):
 p=[];uv=[];faces=[];groups={};g=''
 for l in open(path):
  a=l.split()
  if not a:continue
  if a[0]=='v':p.append(list(map(float,a[1:4])))
  elif a[0]=='vt':uv.append(list(map(float,a[1:3])))
  elif a[0]=='g':g=' '.join(a[1:])
  elif a[0]=='f':
   f=[tuple(int(x)-1 for x in s.split('/')[:2]) for s in a[1:]];faces.append((g,f));groups.setdefault(g,set()).update(v[0] for v in f)
 return np.array(p),np.array(uv),faces,groups
base,uv,faces,groups=obj(SRC/'base.obj');shape=base.copy()
for name,weight in [('asian-female-young.target',.6),('caucasian-female-young.target',.4)]:
 for l in open(SRC/name):
  a=l.split()
  if len(a)==4 and a[0].isdigit():shape[int(a[0])]+=weight*np.array(list(map(float,a[1:])))
# A restrained athletic build uses the same adult target across the entire mesh.
for l in open(SRC/'universal-female-young-maxmuscle-averageweight.target'):
 a=l.split()
 if len(a)==4 and a[0].isdigit():shape[int(a[0])]+=.24*np.array(list(map(float,a[1:])))
names=['pelvis','spine','chest','neck','head','upperArmL','foreArmL','handL','upperArmR','foreArmR','handR','thighL','shinL','thighR','shinR','footL','footR','foreArmTwistL','foreArmTwistR']
W=np.zeros((len(base),len(names)))
def bonemap(n):
 side='L' if n.endswith('.L') else 'R'
 if n.startswith(('upperarm','shoulder')):return 'upperArm'+side
 if n.startswith('lowerarm02'):return 'foreArmTwist'+side
 if n.startswith('lowerarm01'):return 'foreArm'+side
 if n.startswith(('finger','metacarpal','wrist')):return 'hand'+side
 if n.startswith('upperleg'):return 'thigh'+side
 if n.startswith('lowerleg'):return 'shin'+side
 if n.startswith(('foot','toe')):return 'foot'+side
 if n.startswith('neck'):return 'neck'
 if n in ('root','pelvis.L','pelvis.R'):return 'pelvis'
 if n.startswith('spine'):return 'chest' if n in ('spine01','spine02') else 'spine'
 if n.startswith(('breast','clavicle')):return 'chest'
 return 'head'
for bone,entries in json.load(open(SRC/'default_weights.mhw'))['weights'].items():
 for i,w in entries:W[i,names.index(bonemap(bone))]+=w
sums=W.sum(1);assert np.all(sums[:13380]>.9);W/=np.maximum(sums[:,None],1e-10)
scale=.1555;floor=float(shape[:13380,1].min())
def metric(p):return (p-np.array([0,floor,0]))*np.array([-scale,scale,scale])
# Shape the waist/hip transition before fitting clothes and deriving the bind.
height=metric(shape)[:,1];core=np.clip((.41-np.abs(metric(shape)[:,0]))/.09,0,1)
shape[:,0]*=1+core*(-.075*np.exp(-((height-1.53)/.17)**2)+.035*np.exp(-((height-1.19)/.18)**2))
def joint(s):return shape[list(groups['joint-'+s])].mean(0)
# Reduce arm girth around the source axes; keep joint helpers and palms intact.
arm_delta=np.zeros_like(shape)
for side,source in [('L','l'),('R','r')]:
 for start,end,bones,reduction in [('shoulder','elbow',['upperArm'],.18),('elbow','hand',['foreArm','foreArmTwist'],.12)]:
  a,b=joint(source+'-'+start),joint(source+'-'+end);axis=b-a;along=np.clip((shape-a)@axis/np.dot(axis,axis),0,1)
  radial=shape-(a+along[:,None]*axis);weight=W[:,[names.index(bone+side) for bone in bones]].sum(1)
  fade=np.clip((1-along)/.25,0,1) if end=='hand' else np.ones(len(shape));fade=fade*fade*(3-2*fade)
  arm_delta[:13380]-=radial[:13380]*(reduction*weight[:13380]*fade[:13380])[:,None]
assert np.isfinite(arm_delta).all() and np.max(np.linalg.norm(arm_delta,axis=1))*scale<.025
assert np.max(np.linalg.norm(arm_delta[W[:,[names.index('handL'),names.index('handR')]].sum(1)>.999],axis=1))*scale<1e-5
shape+=arm_delta
bind={
 'pelvis':joint('pelvis'),'spine':joint('spine-3'),'chest':(joint('l-shoulder')+joint('r-shoulder'))/2,'neck':joint('neck'),'head':np.array([0,6.18,.48]),
}
# MakeHuman L has positive source X; the renderer's L has negative X.
# source X is reflected once, so keep these labels on the positive-source side.
for side,source in [('L','l'),('R','r')]:
 for target,suffix in [('upperArm','shoulder'),('foreArm','elbow'),('hand','hand-2'),('thigh','upper-leg'),('shin','knee'),('foot','ankle')]:
  key='joint-'+source+'-'+suffix
  if key not in groups:
   print('missing',key);raise ValueError(key)
  bind[target+side]=joint(source+'-'+suffix)
for side,source in [('L','l'),('R','r')]:bind['hand'+side]=(joint(source+'-hand')+joint(source+'-finger-3-1'))/2
for side,source in [('L','l'),('R','r')]:bind['wrist'+side]=joint(source+'-hand')
source_rig=json.load(open(SRC/'default.mhskel'))
for side in ['L','R']:
 ids=source_rig['joints'][source_rig['bones']['lowerarm02.'+side]['head']];bind['foreArmTwist'+side]=shape[ids].mean(0)
bind={k:metric(v) for k,v in bind.items()};bind['footL'][1]-=.022;bind['footR'][1]-=.022;bind['forward']=np.array([0.,0.,1.])
for side,source in [('L','l'),('R','r')]:
 hand=metric(shape[W[:,names.index('hand'+side)]>.8]);center=hand.mean(0);_,axes=np.linalg.eigh((hand-center).T@(hand-center));normal=axes[:,0]
 if normal[2]<0:normal=-normal
 direction=metric(joint(source+'-finger-3-1'))-metric(joint(source+'-hand'));direction/=np.linalg.norm(direction)
 bind['handDirection'+side]=direction;bind['handForward'+side]=normal;bind['foreArmForward'+side]=normal
children=['spine','chest','neck','head','neck','foreArmL','foreArmTwistL','foreArmL','foreArmR','foreArmTwistR','foreArmR','shinL','footL','shinR','footR',None,None,'handL','handR']
def frame(k):
 a=bind[k]
 if k.startswith('foot') or k=='head':y=np.array([0.,1.,0.]);f=bind['forward']
 elif k.startswith('hand'):
  side=k[-1];y=bind['handDirection'+side];f=bind['handForward'+side]
 else:
  b=bind.get('wrist'+k[-1],bind[children[names.index(k)]]) if k.startswith('foreArmTwist') else bind[children[names.index(k)]];y=b-a
  if k in ('head','handL','handR'):y=-y
  y/=np.linalg.norm(y);f=bind.get('foreArmForward'+k[-1],bind['forward']) if k.startswith('foreArmTwist') else bind['forward']
  if k.startswith(('shin','thigh')):f=np.cross(np.array([-1.,0.,0.]),y)
 z=f-y*np.dot(f,y);z/=np.linalg.norm(z);x=np.cross(y,z);m=np.eye(4);m[:3,:3]=np.stack([x,y,z],1);m[:3,3]=a;return m
frames=[frame(n) for n in names]
# Bake the finger curl; the fitted handle defines the grip frame below.
grip_delta=np.zeros_like(shape);source_weights=json.load(open(SRC/'default_weights.mhw'))['weights'];grip_sign={}
for side,source in [('L','l'),('R','r')]:
 normal=bind['handForward'+side]*np.array([-1,1,1]);palm_width=metric(joint(source+'-finger-2-1'))-metric(joint(source+'-finger-5-1'));grip_sign[side]=1 if np.dot(frames[names.index('hand'+side)][:3,0],palm_width)>0 else -1
 for finger in range(1,6):
  parent=np.eye(4);closed_joints=[]
  for segment in range(1,4):
   pivot=joint(f'{source}-finger-{finger}-{segment}');tip=joint(f'{source}-finger-{finger}-{segment+1}');closed_joints.append((parent@np.append(pivot,1))[:3]);direction=tip-pivot;direction/=np.linalg.norm(direction);axis=np.cross(direction,normal);axis/=np.linalg.norm(axis)
   angle=([.55,.65,.50] if finger==1 else [1.05,1.20,.85])[segment-1];cross=np.array([[0,-axis[2],axis[1]],[axis[2],0,-axis[0]],[-axis[1],axis[0],0]]);rotation=np.eye(3)+np.sin(angle)*cross+(1-np.cos(angle))*(cross@cross);local=np.eye(4);local[:3,:3]=rotation;local[:3,3]=pivot-rotation@pivot;parent=parent@local
   for vertex,weight in source_weights[f'finger{finger}-{segment}.{side}']:grip_delta[vertex]+=weight*((parent@np.append(shape[vertex],1))[:3]-shape[vertex])
  if finger==3:closed_joints.append((parent@np.append(tip,1))[:3]);grip_curve=closed_joints
 hand_frame=frames[names.index('hand'+side)];local=np.array([(np.linalg.inv(hand_frame)@np.append(metric(p),1))[1:3] for p in grip_curve]);coeff=np.linalg.lstsq(np.column_stack([local,np.ones(len(local))]),-(local*local).sum(1),rcond=None)[0];center=-coeff[:2]/2;assert np.linalg.norm(center)<.18
 bind['hand'+side]+=hand_frame[:3,:3]@np.array([0,*center])

# Anchor the fitted handle instead of translating palm skin across the wrist.
frames=[frame(n) for n in names]

parts=[];hidden=set();morph_data={};normal_data={};normal_delta_data={}

def clip_faces(p,u,f,pw,distances):
 positions=list(p);coords=list(u);influences=list(pw);values=list(distances);clipped=[];intersections={}
 for group,face in f:
  for j in range(1,len(face)-1):
   polygon=[face[0],face[j],face[j+1]];result=[]
   for previous,current in zip(polygon[-1:]+polygon[:-1],polygon):
    a,b=previous[0],current[0];insideA=values[a]>=0;insideB=values[b]>=0
    if insideA!=insideB:
     t=values[a]/(values[a]-values[b]);edge=tuple(sorted((a,b)));vi=intersections.get(edge)
     if vi is None:
      vi=len(positions);intersections[edge]=vi;positions.append(positions[a]+(positions[b]-positions[a])*t);influences.append(influences[a]+(influences[b]-influences[a])*t);values.append(0)
     ui=len(coords);coords.append(coords[previous[1]]+(coords[current[1]]-coords[previous[1]])*t);result.append((vi,ui))
    if insideB:result.append(current)
   for k in range(1,len(result)-1):
    tri=[result[0],result[k],result[k+1]];a,b,c=[positions[v] for v,_ in tri]
    if np.linalg.norm(np.cross(b-a,c-a))>1e-12:clipped.append((group,tri))
 p=np.array(positions);u=np.array(coords);pw=np.array(influences);f=clipped
 return p,u,f,pw

def write_glb(parts,path):
 doc={'asset':{'version':'2.0','generator':'Rally House authored athlete / MakeHuman, punkduck and Microsoft Rocketbox'},'accessors':[],'bufferViews':[],'buffers':[],'meshes':[],'materials':[],'textures':[],'images':[], 'nodes':[]};binary=bytearray()
 def accessor(a,t,component=5126):
  a=np.array(a,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[component]);binary.extend(bytes((-len(binary))%4));offset=len(binary);binary.extend(a.tobytes());view=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':a.nbytes});ac={'bufferView':view,'componentType':component,'count':len(a),'type':t}
  if t=='VEC3':ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  doc['accessors'].append(ac);return len(doc['accessors'])-1
 inverse=accessor([np.linalg.inv(m).T.flatten() for m in frames],'MAT4')
 for n,m in zip(names,frames):doc['nodes'].append({'name':n,'matrix':m.T.flatten().tolist()})
 doc['skins']=[{'joints':list(range(len(names))),'inverseBindMatrices':inverse}]
 def smooth_normals(p,faces):
  normal=np.zeros_like(p)
  for _,face in faces:
   ids=[v[0] for v in face];normal[ids]+=np.cross(p[ids[1]]-p[ids[0]],p[ids[2]]-p[ids[0]])
  return normal/np.maximum(np.linalg.norm(normal,axis=1)[:,None],1e-12)
 report=[]
 for name,p,u,f,w,tex,mat in parts:
  normal=smooth_normals(p,f)
  if name in normal_data:region,values=normal_data[name];normal[region]=values
  mapping={};pos=[];norm=[];uvs=[];bi=[];bw=[];tri=[];source_ids=[]
  for _,face in f:
   indices=[]
   for vi,ui in face:
    key=(vi,ui)
    if key not in mapping:
     mapping[key]=len(pos);source_ids.append(vi);pos.append(metric(p[vi]));norm.append(normal[vi]*[-1,1,1]);uvs.append([u[ui,0],1-u[ui,1]])
     order=np.argsort(w[vi])[-4:][::-1];weights=w[vi,order];weights/=max(weights.sum(),1e-8);assert weights.sum()>.99
     bi.append(order);bw.append(weights)
    indices.append(mapping[key])
   for i in range(1,len(indices)-1):tri.append([indices[0],indices[i+1],indices[i]])
  ti=len(doc['textures']);doc['images'].append({'uri':tex});doc['textures'].append({'source':ti});doc['materials'].append({'name':name,'pbrMetallicRoughness':{'baseColorTexture':{'index':ti},'metallicFactor':0,'roughnessFactor':.75},'doubleSided':name in ('hair','brows','lashes','eyes','skirt','kit'),'alphaMode':'MASK' if name in ('hair','brows','lashes','eyes') else 'OPAQUE','alphaCutoff':.35})
  attrs={'POSITION':accessor(pos,'VEC3'),'NORMAL':accessor(norm,'VEC3'),'TEXCOORD_0':accessor(uvs,'VEC2'),'JOINTS_0':accessor(bi,'VEC4',5123),'WEIGHTS_0':accessor(bw,'VEC4')}
  primitive={'attributes':attrs,'indices':accessor(np.array(tri).flatten(),'SCALAR',5125),'material':ti};extras={}
  if name in morph_data:
   source_delta=morph_data[name]
   primitive['targets']=[]
   for channel,delta in enumerate(source_delta):
    normals=smooth_normals(p+delta,f)-normal
    if name in normal_delta_data:region,values=normal_delta_data[name];normals[region]=values[channel]
    normals=normals[source_ids]*np.array([-1,1,1])
    primitive['targets'].append({'POSITION':accessor(delta[source_ids]*np.array([-scale,scale,scale]),'VEC3'),'NORMAL':accessor(normals,'VEC3')})
   extras={'targetNames':['seatedDrape','crouchDrape','reserved2','reserved3','reserved4'] if name=='skirt' else ['smile','mouthOpen','blink','browRaise','grip']}
  doc['meshes'].append({'name':name,'primitives':[primitive],'extras':extras});doc['nodes'].append({'mesh':len(doc['meshes'])-1,'skin':0});report.append({'name':name,'triangles':len(tri),'vertices':len(pos),'material':mat})
 doc['scenes']=[{'nodes':list(range(len(doc['nodes'])))}];doc['scene']=0;doc['buffers']=[{'byteLength':len(binary)}];binary.extend(bytes((-len(binary))%4));j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4);glb=struct.pack('<III',0x46546c67,2,28+len(j)+len(binary))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(binary),0x004e4942)+binary;path.write_bytes(glb)
 return glb,report

if args.sleeveless:
 original=json.loads((ROOT/'provenance.json').read_text())
 for name in bind:assert np.max(np.abs(bind[name]-original['bind'][name]))<2e-6, 'Tour kit must retain the exact body bind: '+name
 body_faces=[(g,f) for g,f in faces if g=='body'];normal=np.zeros_like(shape)
 for _,face in body_faces:
  ids=[v for v,_ in face];normal[ids]+=np.cross(shape[ids[1]]-shape[ids[0]],shape[ids[2]]-shape[ids[0]])
 normal/=np.maximum(np.linalg.norm(normal,axis=1)[:,None],1e-12)
 arm_ids=[names.index(n+side) for side in ['L','R'] for n in ['upperArm','foreArm','foreArmTwist','hand']]
 arm=W[:,arm_ids].sum(1);mp=metric(shape)
 # The exposed source arms overlap beneath the armholes and existing wrist skin.
 neck_band=np.minimum(mp[:,1]-1.88,2.04-mp[:,1])
 p,u,f,w=clip_faces(shape,uv,body_faces,np.column_stack([W,normal]),np.maximum(arm-.12,neck_band))
 for side in ['L','R']:
  axis=bind['wrist'+side]-bind['foreArm'+side];axis/=np.linalg.norm(axis)
  p,u,f,w=clip_faces(p,u,f,w,-(metric(p)-bind['wrist'+side])@axis-.002)
 p,u,f,w=clip_faces(p,u,f,w,2.08-metric(p)[:,1])
 u=u.copy();u[:,1]=.5+u[:,1]*.5
 nn=w[:,len(names):];nn/=np.maximum(np.linalg.norm(nn,axis=1)[:,None],1e-12)
 normal_data['skin']=(slice(None),nn)
 parts.append(('skin',p,u,f,w[:,:len(names)],'skin.webp','humanSkin'))
 # Retain the verified torso, collar and shorts; clip only the jersey sleeves.
 import subprocess
 intake=Path(__file__).resolve().parents[1]/'dist/animation/CharacterAssetIntake.js'
 code="""import fs from 'node:fs';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
 const [module,root]=process.argv.slice(1),{inspectCharacterAsset}=await import(pathToFileURL(module));
 const meta=JSON.parse(fs.readFileSync(root+'/provenance.json')),bytes=fs.readFileSync(root+'/taylor.glb');
 if(createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Source kit checksum failed');
 const asset=inspectCharacterAsset(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),[],meta);
 const g=asset.primitives.find(p=>p.materialSlot==='kit').geometry;
 console.log(JSON.stringify(Object.fromEntries(['positions','normals','uvs','boneIndices','boneWeights'].map(k=>[k,Array.from(g[k])]))));"""
 source=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,str(intake),str(ROOT)],text=True))
 p=np.array(source['positions']).reshape(-1,3);nn=np.array(source['normals']).reshape(-1,3)*[-1,1,1];u=np.array(source['uvs']).reshape(-1,2);u[:,1]=1-u[:,1]
 joints=np.array(source['boneIndices'],dtype=int).reshape(-1,4);values=np.array(source['boneWeights']).reshape(-1,4);w=np.zeros((len(p),len(names)))
 for j in range(4):np.add.at(w,(np.arange(len(p)),joints[:,j]),values[:,j])
 core=w[:,[0,1,2,11,13]].sum(1);top=u[:,1]<.5;t=np.clip((1.80-p[:,1])/.18,0,1);drop=.28*core*top
 p[:,1]-=drop*t*t*(3-2*t);nn[:,1]/=1+drop*6*t*(1-t)/.18;nn/=np.linalg.norm(nn,axis=1)[:,None]
 p=p/[-scale,scale,scale]+[0,floor,0]
 f=[('',[(i,i),(i+2,i+2),(i+1,i+1)]) for i in range(0,len(p),3)]
 p,u,f,w=clip_faces(p,u,f,np.column_stack([w,nn]),.38-w[:,arm_ids].sum(1))
 # Cut a continuous athletic neckline rather than folding the old high collar downward.
 neckline=1.93+.16*np.minimum(1,(metric(p)[:,0]/.20)**2)
 p,u,f,w=clip_faces(p,u,f,w,neckline-metric(p)[:,1])
 corners=[corner for _,face in f for corner in face];vi,ui=np.array(corners).T;p,u,w=p[vi],u[ui],w[vi]
 f=[('',[(i,i),(i+1,i+1),(i+2,i+2)]) for i in range(0,len(p),3)]
 values,_,indices=np.unique(np.asarray(np.column_stack([p,u,w]),dtype=np.float32),axis=0,return_index=True,return_inverse=True)
 p,u,w=values[:,:3],values[:,3:5],values[:,5:];f=[(g,[(int(indices[v]),int(indices[v])) for v,_ in face]) for g,face in f]
 nn=w[:,len(names):];nn/=np.maximum(np.linalg.norm(nn,axis=1)[:,None],1e-12);normal_data['kit']=(slice(None),nn)
 parts.append(('kit',p,u,f,w[:,:len(names)],'kit.webp','performanceKnit'))
 glb,report=write_glb(parts,OUT/'eala-kit.glb')
 sources=['base.obj','default_weights.mhw','default.mhskel','LICENSE.ASSETS.md','asian-female-young.target','caucasian-female-young.target','universal-female-young-maxmuscle-averageweight.target']
 meta={'author':original['author']+'; Rally House sleeveless kit fit','license':original['license'],'source':original['source'],'sha256':hashlib.sha256(glb).hexdigest(),'rigSha256':original['sha256'],'boneMap':original['boneMap'],'bind':{k:v.tolist() for k,v in bind.items()},'parts':report,'sourceHashes':{name:hashlib.sha256((SRC/name).read_bytes()).hexdigest() for name in sources},'authoringScriptSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'limit':'Original athletic tennis kit on the existing rig, not a scan or an exact licensed uniform replica.'}
 (OUT/'eala-kit.json').write_text(json.dumps(meta,indent=2)+'\n')
 print(json.dumps(report));print('Tour kit bytes',len(glb))
 raise SystemExit(0)

def fitted(name,folder,stem,texture,material='matte',force=None,clip=None):
 global hidden
 lines=(ROOT/folder/(stem+'.mhclo')).read_text().splitlines();obj_file=next(l.split()[1] for l in lines if l.startswith('obj_file '));p,u,f,g=obj(ROOT/folder/obj_file);
 if name=='kit':f=[(g,face) for g,face in f if np.mean(p[[v[0] for v in face],1])<1.5]
 active=False;rows=[];sc=np.ones(3);deleting=False
 for l in lines:
  a=l.split()
  if not a or a[0].startswith('#'):continue
  if a[0] in ('x_scale','y_scale','z_scale'):
   axis={'x_scale':0,'y_scale':1,'z_scale':2}[a[0]];sc[axis]=abs(shape[int(a[1]),axis]-shape[int(a[2]),axis])/float(a[3])
  elif a[0]=='verts':active=True
  elif a[0]=='delete_verts':active=False;deleting=True
  elif active:
   if not a[0].lstrip('-').isdigit():continue
   rows.append(a)
  elif deleting:
   if not a[0].isdigit():deleting=False;continue
   i=0
   while i<len(a):
    start=int(a[i]);end=start
    if i+2<len(a) and a[i+1]=='-':end=int(a[i+2]);i+=2
    hidden.update(v for v in range(start,end+1) if name!='skirt' and (name!='kit' or shape[v,1]<1.5) and (name!='top' or shape[v,1]<5.10) and shape[v,1]>(clip+.1 if name in ('kit','top') else -2.25));i+=1
 assert len(rows)==len(p),(name,len(rows),len(p))
 pw=[]
 for i,a in enumerate(rows):
  if len(a)==1:idx=int(a[0]);p[i]=shape[idx];pw.append(W[idx])
  else:
   ix=np.array(list(map(int,a[:3])));bw=np.array(list(map(float,a[3:6])));p[i]=(shape[ix]*bw[:,None]).sum(0)+np.array(list(map(float,a[6:9])))*sc;pw.append((W[ix]*bw[:,None]).sum(0))
 pw=np.array(pw)
 if name=='skirt':
  top,bottom=p[:,1].max(),p[:,1].min();p[:,1]=top-(top-p[:,1])*.90;clip=top-(top-bottom)*.52
  p[:,0]*=.90
  # A skirt spans both legs: smooth hip weights avoid nearest-leg seams and shin folds.
  depth=np.clip((top-p[:,1])/(top-clip),0,1);depth=depth*depth*(3-2*depth)
  front=np.clip((p[:,2]+.55)/1.4,0,1);left=1/(1+np.exp(-p[:,0]*3))
  follow=depth*front*.92;pw[:]=0;pw[:,names.index('pelvis')]=1-follow;pw[:,names.index('thighL')]=follow*left;pw[:,names.index('thighR')]=follow*(1-left)
 if name in ('kit','skirt','top'):
  import subprocess
  with tempfile.TemporaryDirectory(prefix='rally-athlete-') as directory:
   fitting=Path(directory)/'kit.json';fitting.write_text(json.dumps({'garment':name,'body':shape[:13380].tolist(),'faces':[[v[0] for v in face] for g,face in faces if g=='body'],'kit':p.tolist(),'weights':W[:13380].tolist()}))
   subprocess.run(['/Applications/Blender.app/Contents/MacOS/Blender','--background','--factory-startup','--python',str(Path(__file__).with_name('fit-athlete-kit.py')),'--',str(fitting)],check=True,stdout=subprocess.DEVNULL)
   original=p.copy();fitted_data=json.loads(fitting.with_suffix('.fitted.json').read_text());p=np.array(fitted_data['positions']);surface_weights=np.array(fitted_data['weights'])
   if name=='skirt':
    # Keep the authored waistband loops; nearest-body projection can invert their narrow strip.
    waist=np.clip((original[:,1]-original[:,1].max()+.08)/.04,0,1);waist=waist*waist*(3-2*waist);p=p*(1-waist[:,None])+original*waist[:,None]
    seam=np.clip((.65-depth)/.25,0,1);seam=seam*seam*(3-2*seam);pw=pw*(1-seam[:,None])+surface_weights*seam[:,None]
    pw*=1-waist[:,None];pw[:,names.index('spine')]+=waist
   else:pw=surface_weights
 if force is not None:pw[:]=0;pw[:,names.index(force)]=1
 if clip is not None:p,u,f,pw=clip_faces(p,u,f,pw,p[:,1]-clip)
 if name=='top':p,u,f,pw=clip_faces(p,u,f,pw,5.15-p[:,1])
 if name=='skirt':
  # The thigh pivot rolls the front hem up; this corrective restores its seated drape.
  used=np.unique([v for _,face in f for v,_ in face]);mp=metric(p);lo,hi=mp[used,1].min(),mp[used,1].max();depth=np.clip((hi-mp[:,1])/(hi-lo),0,1);depth=depth*depth*(3-2*depth);front=np.clip((mp[:,2]-.02)/.18,0,1);front=front*front*(3-2*front)
  morph_data[name]=np.zeros((5,len(p),3));morph_data[name][0,:,1]=-.22/scale*depth*front;morph_data[name][0,:,2]=(.23-mp[:,2])/scale*depth*front
  # Counter the raised-thigh fold while the front panel hangs from the crouched pelvis.
  pose=np.array(json.loads(Path(__file__).with_name('athlete-poses').joinpath('crouch.json').read_text())['boneMatrices']).reshape(-1,4,4).transpose(0,2,1)
  order=np.argsort(pw,axis=1)[:,-4:];weights=np.take_along_axis(pw,order,axis=1);weights/=weights.sum(1)[:,None]
  skin=np.einsum('vi,vijk->vjk',weights,pose[order]);points=np.column_stack([mp,np.ones(len(mp))]);posed=np.einsum('vij,vj->vi',skin,points)
  hanging=points@pose[names.index('pelvis')].T;forward=pose[names.index('pelvis'),:3,2];forward/=np.linalg.norm(forward)
  crouch_front=np.clip((mp[:,2]+.04)/.16,0,1);crouch_front=crouch_front*crouch_front*(3-2*crouch_front)
  waist=np.clip((hi-mp[:,1])/.08,0,1);waist=waist*waist*(3-2*waist)
  target=posed+(hanging-posed)*(crouch_front*waist)[:,None];target[:,:3]+=forward[None,:]*(.18*depth*crouch_front*waist)[:,None]
  delta=np.linalg.solve(skin,target[...,None])[...,0]-points
  assert np.isfinite(delta).all() and np.max(np.linalg.norm(delta[used,:3],axis=1))<.4, np.max(np.linalg.norm(delta[used,:3],axis=1))
  morph_data[name][1]=delta[:,:3]*np.array([-1,1,1])/scale
 parts.append((name,p,u,f,pw,texture,material))
fitted('kit','clothes/female_sportsuit01','female_sportsuit01','kit.webp','performanceKnit',clip=-.55)
fitted('top','clothes/punkduck_high_neck_crop_top','punkduck_high_neck_crop_top','kit.webp','performanceKnit',clip=2.5)
# One body-derived jersey joins torso and sleeves without overlapping armhole surfaces.
body_faces=[(g,f) for g,f in faces if g=='body'];normals=np.zeros_like(shape)
for _,face in body_faces:
 ids=[v[0] for v in face];normals[ids]+=np.cross(shape[ids[1]]-shape[ids[0]],shape[ids[2]]-shape[ids[0]])
normals/=np.maximum(np.linalg.norm(normals,axis=1)[:,None],1e-12)
arm_bones=[names.index(n+side) for side in ['L','R'] for n in ['upperArm','foreArm','foreArmTwist','hand']]
arm=W[:,arm_bones].sum(1);jp=shape+normals*.025
jp,ju,jf,jw=clip_faces(jp,uv,body_faces,W,np.where(arm>.5,1.0,jp[:,1]-2.5))
jp,ju,jf,jw=clip_faces(jp,ju,jf,jw,5.15-jp[:,1])
for side in ['L','R']:
 axis=bind['wrist'+side]-bind['foreArm'+side];axis/=np.linalg.norm(axis)
 jp,ju,jf,jw=clip_faces(jp,ju,jf,jw,-(metric(jp)-bind['wrist'+side])@axis-.005)
top_index=next(i for i,p in enumerate(parts) if p[0]=='top');top=parts[top_index];blend=1-np.clip((jw[:,arm_bones].sum(1)-.02)/.33,0,1);blend=.9*blend*blend*(3-2*blend)
import subprocess
with tempfile.TemporaryDirectory(prefix='rally-jersey-') as directory:
 fitting=Path(directory)/'jersey.json';fitting.write_text(json.dumps({'garment':'jersey','kitFaces':[[v for v,_ in face] for _,face in jf],'kitWeights':jw.tolist(),'body':shape[:13380].tolist(),'faces':[[v[0] for v in face] for _,face in body_faces],'kit':jp.tolist(),'weights':W[:13380].tolist(),'reference':{'positions':top[1].tolist(),'faces':[[v[0] for v in face] for _,face in top[3]]},'blend':blend.tolist()}))
 subprocess.run(['/Applications/Blender.app/Contents/MacOS/Blender','--background','--factory-startup','--python',str(Path(__file__).with_name('fit-athlete-kit.py')),'--',str(fitting)],check=True,stdout=subprocess.DEVNULL)
 fitted_data=json.loads(fitting.with_suffix('.fitted.json').read_text());jp=np.array(fitted_data['positions']);jw=np.array(fitted_data['weights']);jf=[('',[(i,i) for i in face]) for face in fitted_data['faces']]
ju=np.column_stack([np.clip(.5+jp[:,0]/4,0,1),.02+.46*np.clip((jp[:,1]-2.5)/(5.15-2.5),0,1)])
collar=np.clip((4.95-jp[:,1])/.15,0,1);collar=collar*collar*(3-2*collar)
for side in ['L','R']:
 arm_weight=np.clip((jw[:,[names.index(n+side) for n in ['upperArm','foreArm','foreArmTwist','hand']]].sum(1)-.02)/.33,0,1);arm_weight=arm_weight*arm_weight*(3-2*arm_weight)*collar
 axis=bind['wrist'+side]-bind['foreArm'+side];axis/=np.linalg.norm(axis);distance=-(metric(jp)-bind['wrist'+side])@axis
 fade=np.clip((distance-.08)/.08,0,1);fade=fade*fade*(3-2*fade)
 sleeve_uv=np.column_stack([np.full(len(jp),.02),.01+.08*np.clip(distance/.07,0,1)+.31*fade])
 # Blend through the same blue atlas row at the shoulder, retaining the physical cuff strip.
 ju=ju*(1-arm_weight[:,None])+sleeve_uv*arm_weight[:,None]
joined=[(g,[(v,v) for v,_ in face]) for g,face in jf];parts[top_index]=('top',jp,ju,joined,jw,'kit.webp','performanceKnit')
fitted('skirt','clothes/toigo_skirt_with_lace_ruffle','toigo_skirt_with_lace_ruffle','skirt.webp','performanceKnit')
fitted('shoes','clothes/shoes05','shoes05','shoes.webp','performanceKnit')
fitted('eyes','eyes/high-poly','high-poly','eyes.webp','iris',force='head')
# One draw retains the shorts, fitted crop and sleeves; atlas swatches cannot bleed.
ki=next(i for i,p in enumerate(parts) if p[0]=='kit');kit=parts[ki];kp,ku,kf,kw=kit[1:5];ku=ku.copy();ku[:,1]=.5+ku[:,1]*.5
for top in [p for p in parts if p[0]=='top']:
 tp,tu,tf,tw=top[1:5]
 ku=np.vstack([ku,tu]);kf=[*kf,*[(g,[(v+len(kp),ui+len(ku)-len(tu)) for v,ui in face]) for g,face in tf]];kp=np.vstack([kp,tp]);kw=np.vstack([kw,tw]);parts.remove(top)
parts[ki]=('kit',kp,ku,kf,kw,'kit.webp','performanceKnit')
# Align the authored head to the original eye landmarks; the live anatomical rig stays unchanged.
alignment=next(p for p in parts if p[0]=='eyes');parts.remove(alignment);eye_points=metric(alignment[1]);target_eyes=[]
for side in [-1,1]:
 eye=eye_points[eye_points[:,0]*side>0];target_eyes.append(((eye.min(0)+eye.max(0))/2).tolist())
import subprocess
with tempfile.TemporaryDirectory(prefix='rally-head-') as directory:
 fitting=Path(directory)/'input.json';output=Path(directory)/'head.json';fitting.write_text(json.dumps({'source':str(SRC/'rocketbox'),'eyes':target_eyes}))
 subprocess.run(['/Applications/Blender.app/Contents/MacOS/Blender','--background','--factory-startup','--python',str(Path(__file__).with_name('fit-athlete-head.py')),'--',str(fitting),str(output)],check=True,stdout=subprocess.DEVNULL)
 head=json.loads(output.read_text())
covered_arms=np.zeros(len(shape),dtype=bool);weight_ids=np.argsort(W,axis=1)[:,-4:];visible_weights=np.zeros_like(W)
np.put_along_axis(visible_weights,weight_ids,np.take_along_axis(W,weight_ids,axis=1),axis=1);visible_weights/=np.maximum(visible_weights.sum(1)[:,None],1e-10)
for side in ['L','R']:
 axis=bind['wrist'+side]-bind['foreArm'+side];axis/=np.linalg.norm(axis)
 covered_arms|=(visible_weights[:,[names.index(n+side) for n in ['upperArm','foreArm','foreArmTwist','hand']]].sum(1)>.5)&((metric(shape)-bind['wrist'+side])@axis<-.005)
bodyfaces=[(g,f) for g,f in faces if g=='body' and not all(v[0] in hidden or covered_arms[v[0]] or 2.5<shape[v[0],1]<5.10 for v in f) and np.mean(shape[[v[0] for v in f],1])>-6.5 and np.mean(W[[v[0] for v in f],names.index('head')])<.15]
body_uv=uv.copy();body_uv[:,1]=.5+body_uv[:,1]*.5
for part in head['parts']:
 name='skin' if part['kind']=='face' else part['kind'];hp=np.array(part['p']).reshape(-1,3)*np.array([-1,1,1])/scale+np.array([0,floor,0]);hu=np.array(part['uv']).reshape(-1,2);hu[:,1]=1-hu[:,1]
 if name!='hair':hu[:,1]*=.5
 hf=[('',[(i,i),(i+2,i+2),(i+1,i+1)]) for i in range(0,len(hp),3)];hw=np.zeros((len(hp),len(names)));hw[:,names.index('head')]=1
 delta=np.array(part['morphs']).reshape(5,len(hp),3)*np.array([-1,1,1])/scale;normal=np.array(part['n']).reshape(-1,3)*np.array([-1,1,1]);normal_delta=np.array(part['morphNormals']).reshape(5,len(hp),3)*np.array([-1,1,1])
 if name=='skin':
  # The imported head extends beneath the collar; keep its ponytail, omit covered neck faces.
  head_points=metric(hp);tail=(hu[:,0]>.5)&(hu[:,1]<.2)&(head_points[:,2]<-.075)
  hf=[(g,f) for g,f in hf if any(tail[v] for v,_ in f) or max(head_points[v,1] for v,_ in f)>=bind['neck'][1]+.03]
  offset=len(shape);hp=np.vstack([shape,hp]);hu=np.vstack([body_uv,hu]);hf=[*bodyfaces,*[(g,[(v+offset,u+len(body_uv)) for v,u in face]) for g,face in hf]];hw=np.vstack([W,hw]);morph_data[name]=np.zeros((5,len(hp),3));morph_data[name][4,:offset]=grip_delta;morph_data[name][:,offset:]=delta;normal_data[name]=(slice(offset,None),normal);normal_delta_data[name]=(slice(offset,None),normal_delta);parts.insert(0,(name,hp,hu,hf,hw,'skin.webp','humanSkin'))
 else:
  morph_data[name]=delta;normal_data[name]=(slice(None),normal);normal_delta_data[name]=(slice(None),normal_delta);parts.append((name,hp,hu,hf,hw,'hair.webp' if name=='hair' else 'skin.webp','groomedHair' if name=='hair' else 'iris'))
# Keep only the clothed runtime mesh; covered torso/pelvis and helper geometry are absent.
textures={
 'skin.webp':SRC/'skins/skins/bobby_03_young_female_hairless/Young_Female_Hairless.png',
 'kit.webp':ROOT/'clothes/female_sportsuit01/female_sportsuit01_diffuse.png',
 'shoes.webp':ROOT/'clothes/shoes05/shoes05_diffuse.png',
 'hair.webp':SRC/'rocketbox/f001_opacity_color.tga'}
for name,p in textures.items():
 im=Image.open(p);im.thumbnail((2048,2048) if name=='skin.webp' else (1024,1024));im.save(OUT/name,'WEBP',quality=91,method=6)
atlas=Image.new('RGB',(1024,2048),(40,67,172));atlas.paste(Image.open(textures['kit.webp']).convert('RGB').resize((1024,1024)),(0,0))
y,x=np.mgrid[1024:2048,0:1024];height=2.5+((1-y/2048)-.02)/.46*(5.15-2.5);width=np.abs((x/1024-.5)*4)
cloth=np.full((1024,1024,3),(40,67,172),dtype=np.uint8);cloth[height>4.95]=(210,231,89)
# Sleeve strip maps physical wrist distance, giving both cuffs a continuous edge.
cloth[:,0:42]=(40,67,172);cloth[(y>1971)&(x<42)]=(210,231,89)
atlas.paste(Image.fromarray(cloth),(0,1024));atlas.save(OUT/'kit.webp','WEBP',lossless=True,method=6)
# Match the body’s neutral neck pigment to the authored head without tinting facial detail.
body_albedo=np.asarray(Image.open(textures['skin.webp']).convert('RGB').resize((2048,1024)),dtype=float)
body_albedo=Image.fromarray(np.clip(body_albedo*np.array([1.09,1.025,.95]),0,255).astype('uint8'))
skin_atlas=Image.new('RGB',(2048,2048));skin_atlas.paste(body_albedo,(0,0));skin_atlas.paste(Image.open(Path(__file__).with_name('athlete-textures')/'head-refined-v2.png').convert('RGB').resize((2048,1024)),(0,1024));skin_atlas.save(OUT/'skin.webp','WEBP',quality=92,method=6)
Image.new('RGB',(4,4),(210,231,89)).save(OUT/'skirt.webp','WEBP',lossless=True)
# The other adult women share the verified mesh, with painted faces and individual kit palettes.
cast_atlas=skin_atlas.copy();cast_atlas.paste(Image.open(Path(__file__).with_name('athlete-textures')/'cast-face-stylized-v1.png').convert('RGB').resize((2048,1024)),(0,1024));cast_atlas.save(OUT/'cast-skin.webp','WEBP',quality=92,method=6)
for identity,main,side,trim,bottom in [('coach','#315d4f','#315d4f','#f4e5cb','#f0ecdb'),('mika','#b95069','#b95069','#f8e9d5','#fff0df'),('nia','#344575','#344575','#e5d2d6','#e6b8bb')]:
 color=lambda value:tuple(bytes.fromhex(value.lstrip('#')))
 dyed=np.full_like(cloth,color(main));dyed[(width>.95)&(height<3.6)]=color(side);dyed[height>4.95]=color(trim);dyed[:,0:42]=color(main);dyed[(y>1971)&(x<42)]=color(trim)
 kit_atlas=atlas.copy();kit_atlas.paste(Image.fromarray(dyed),(0,1024));kit_atlas.save(OUT/(identity+'-kit.webp'),'WEBP',quality=91,method=6)
 Image.new('RGB',(4,4),color(bottom)).save(OUT/(identity+'-skirt.webp'),'WEBP',lossless=True)

glb,report=write_glb(parts,OUT/'taylor.glb')
meta={'author':'MakeHuman Community; MargaretToigo; Bobby_03; punkduck; Microsoft Rocketbox; Rally House fit and runtime adaptation','source':'https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482','license':'CC0-1.0 AND CC-BY-4.0 AND MIT','sha256':hashlib.sha256(glb).hexdigest(),'boneMap':{n:n for n in names},'bind':{k:v.tolist() for k,v in bind.items()},'parts':report,'textures':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.glob('*.webp'))},'sourceHashes':{str(p.relative_to(SRC)) if p.is_relative_to(SRC) else str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [SRC/'base.obj',SRC/'default_weights.mhw',SRC/'default.mhskel',*textures.values(),*list((SRC/'rocketbox').iterdir())]}}
meta['gripSign']=grip_sign;meta['facialTargets']=head['channels'];meta['headSource']={'author':'Microsoft Rocketbox','license':'MIT','revision':'0943055db6ec570bcef9f2c8b41c9e5467c808f9','source':'https://github.com/microsoft/Microsoft-Rocketbox'}
meta['assetPacks']=['https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html','https://static.makehumancommunity.org/assets/assetpacks/skins01.html','https://static.makehumancommunity.org/assets/assetpacks/skirts01.html','https://static.makehumancommunity.org/assets/assetpacks/shirts03.html']
for p in [*SRC.glob('*.target'),*[p for folder in ['clothes/female_sportsuit01','clothes/punkduck_high_neck_crop_top','clothes/toigo_skirt_with_lace_ruffle','clothes/shoes05','eyes/high-poly'] for p in (ROOT/folder).iterdir() if p.suffix in ('.obj','.mhclo')]]:meta['sourceHashes'][str(p.relative_to(SRC)) if p.is_relative_to(SRC) else str(p.relative_to(ROOT))]=hashlib.sha256(p.read_bytes()).hexdigest()
for p in Path(__file__).with_name('athlete-textures').iterdir():meta['sourceHashes']['tools/athlete-textures/'+p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
for p in Path(__file__).with_name('athlete-poses').glob('*.json'):meta['sourceHashes']['tools/athlete-poses/'+p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
meta['headSource']['textureAdaptation']='Brunette recolor and face albedo refinement using built-in imagegen; source image and exact prompt in tools/athlete-textures/'
meta['authoringScripts']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [Path(__file__),Path(__file__).with_name('fit-athlete-kit.py'),Path(__file__).with_name('fit-athlete-head.py')]}
(OUT/'provenance.json').write_text(json.dumps(meta,indent=2)+'\n');print(json.dumps(report));print('triangles',sum(p['triangles'] for p in report),'glb',len(glb))

# Keep the runtime cast variants reproducible after a full mesh bake.
import sys
subprocess.run([sys.executable,str(Path(__file__).with_name('pack-cast-textures.py')),str(OUT)],check=True)
