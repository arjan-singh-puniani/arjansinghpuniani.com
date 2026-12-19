"""Author Eala's smile on the protected neutral head and existing expression channels."""
import json,struct,sys
from pathlib import Path
import numpy as np
p=Path(sys.argv[1]);raw=p.read_bytes();n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n]);data=bytearray(raw[28+n:])
def read(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']];w={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];return np.frombuffer(data,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*w,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,w).copy()
def put(v,kind,component=5126):
 v=np.array(v,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[component]);data.extend(bytes(-len(data)%4));offset=len(data);data.extend(v.tobytes());doc['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':v.nbytes});a={'bufferView':len(doc['bufferViews'])-1,'componentType':component,'count':len(v),'type':kind}
 if kind=='VEC3':a.update(min=v.min(0).tolist(),max=v.max(0).tolist())
 doc['accessors'].append(a);return len(doc['accessors'])-1
m=next(m for m in doc['meshes'] if m['name']=='skin')['primitives'][0];arrays={k:read(i) for k,i in m['attributes'].items()};targets=[{k:read(i) for k,i in t.items()} for t in m['targets']];original=arrays['POSITION'].copy();faces=read(m['indices']).reshape(-1,3);uv=arrays['TEXCOORD_0'];head=np.any((arrays['JOINTS_0']==4)&(arrays['WEIGHTS_0']>.99),axis=1)
# Restore the source neutral smoothing before changing the lip topology.
source_normal=arrays['NORMAL'].copy();_,neutral_weld=np.unique(np.round(original,6),axis=0,return_inverse=True)
neutral_sum=np.zeros((neutral_weld.max()+1,3));triangles=original[faces];area_normal=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
for corner in range(3):np.add.at(neutral_sum,neutral_weld[faces[:,corner]],area_normal)
neutral_normal=neutral_sum[neutral_weld];neutral_normal/=np.maximum(np.linalg.norm(neutral_normal,axis=1)[:,None],1e-9)
neutral_normal[np.einsum('ij,ij->i',neutral_normal,source_normal)<0]*=-1
changed=head&(original[:,2]>.04)&(original[:,1]>2.10);arrays['NORMAL'][changed]=neutral_normal[changed];source_normals=arrays['NORMAL'].copy()
import hashlib
fingerprint=hashlib.sha256(b''.join(np.asarray(v,dtype='<f4').tobytes() for v in [original,source_normals,uv])).hexdigest()
controls=json.loads(Path(__file__).with_name('eala-head-sculpt.json').read_text())
assert fingerprint==controls['neutralSurfaceSha256'],'The protected neutral face changed before the mouth sculpt'
print('Protected neutral surface:',fingerprint)
# Remove the misregistered original oral surface, not the surrounding cheek or nose.
centre=2.1722
region=(abs(original[:,0])<.060)&(original[:,1]>2.120)&(original[:,1]<2.200)&(original[:,2]>0)&head
removed=np.all(region[faces],axis=1);kept=faces[~removed]
_,weld=np.unique(np.round(original,6),axis=0,return_inverse=True);edges={}
for f in kept:
 for a,b in zip(f,np.roll(f,-1)):edges.setdefault(tuple(sorted((int(weld[a]),int(weld[b])))),[]).append((int(a),int(b)))
boundary_edges=[rows[0] for rows in edges.values() if len(rows)==1 and all(region[i] for i in rows[0])]
lookup={int(weld[i]):int(i) for edge in boundary_edges for i in edge};adjacency={}
for a,b in boundary_edges:
 a,b=int(weld[a]),int(weld[b]);adjacency.setdefault(a,set()).add(b);adjacency.setdefault(b,set()).add(a)
assert all(len(neighbours)==2 for neighbours in adjacency.values()),'Oral boundary is not a closed loop'
loops=[];pending=set(adjacency)
while pending:
 first=next(iter(pending));loop=[first];previous=None;current=first
 while True:
  next_point=next(n for n in adjacency[current] if n!=previous)
  if next_point==first:break
  assert next_point not in loop,'Oral contour self-intersects'
  loop.append(next_point);previous,current=current,next_point
 pending.difference_update(loop);loops.append(np.array([lookup[i] for i in loop]))
def area(ids):
 xy=original[ids,:2];return abs(np.sum(xy[:,0]*np.roll(xy[:,1],-1)-xy[:,1]*np.roll(xy[:,0],-1)))
ids=max(loops,key=area)
print('Oral boundary loops:',[len(loop) for loop in loops],'outer',len(ids),'depth',original[ids,2].min(),original[ids,2].max())
# Stitch the actual boundary order; sorting a concave cut by angle leaves triangular gaps.
xy=original[ids,:2]
if np.sum(xy[:,0]*np.roll(xy[:,1],-1)-xy[:,1]*np.roll(xy[:,0],-1))<0:ids=ids[::-1]
start=np.argmin(np.abs(np.arctan2((original[ids,1]-centre)/.042,original[ids,0]/.060)))
ids=np.roll(ids,-start);xy=original[ids,:2];segments=np.linalg.norm(np.roll(xy,-1,axis=0)-xy,axis=1)
angles=np.r_[0,np.cumsum(segments[:-1])]/segments.sum()*2*np.pi
for a,b in zip(ids,np.roll(ids,-1)):assert int(weld[b]) in adjacency[int(weld[a])],'Patch left an unstiched boundary'
tri=original[faces];q=tri[:,:,:2];a,b,c=q[:,0],q[:,1],q[:,2];ab,ac=b-a,c-a;det=ab[:,0]*ac[:,1]-ab[:,1]*ac[:,0];safe=np.where(abs(det)>1e-10,det,np.inf)
def front_uv(point,a=a,ab=ab,ac=ac,safe=safe,tri=tri):
 d=point[:2]-a;v=(d[:,0]*ac[:,1]-d[:,1]*ac[:,0])/safe;w=(ab[:,0]*d[:,1]-ab[:,1]*d[:,0])/safe;u=1-v-w;weights=np.c_[u,v,w];hit=(weights.min(1)>=-.001)&(np.abs(det)>1e-10)&np.all(head[faces],axis=1)
 z=(weights*tri[:,:,2]).sum(1);index=np.argmax(np.where(hit,z,-np.inf));assert np.isfinite(safe[index]) and abs(weights[index].sum()-1)<1e-6;assert hit[index],'Lip UV left the source face';return weights[index]@uv[faces[index]],weights[index]@tri[index],weights[index]@source_normals[faces[index]]
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def smile_delta(points):
 x,y,z=points.T;front=smooth(.10,.17,z);cheek=np.exp(-((abs(x)-.057)/.032)**2-((y-2.222)/.035)**2)*front;corners=np.exp(-((abs(x)-.034)/.027)**2-((y-centre)/.027)**2)*front;lid=np.exp(-((abs(x)-.046)/.020)**2-((y-2.252)/.008)**2)*front
 return np.c_[np.sign(x)*.007*corners,.0075*corners+.0045*cheek+.0017*lid,.0035*cheek]
targets[0]['POSITION']=smile_delta(original)*head[:,None]
# Rings converge on a new closed lip seam. Morphs open that same seam into the smile.
outer=ids.tolist();rows=[];newfaces=kept.tolist();count=len(ids)
for ring in range(1,25):
 t=ring/24;row=[]
 for k,(i,angle) in enumerate(zip(ids,angles)):
  co=np.cos(angle);si=np.sin(angle);inner=np.array([.03236*co,centre-.0012*(abs(co)**3)-.00015*si,.21598-.01575*abs(co)**2+.00015*si]);point=original[i]*(1-t)+inner*t
  row.append(len(arrays['POSITION']));coord,surface,normal=front_uv(point);point[2]=surface[2];normal/=np.linalg.norm(normal)
  for key,extra in [('POSITION',point),('NORMAL',normal),('TEXCOORD_0',coord),('JOINTS_0',np.array([4,0,0,0])),('WEIGHTS_0',np.array([1,0,0,0]))]:arrays[key]=np.vstack([arrays[key],extra])
  smile_inner=inner+np.array([.009*co,.008*abs(co)**2+(.0038 if si>=0 else -.0048)*abs(si),.001*abs(si)])
  smile_point=point+targets[0]['POSITION'][i]*(1-t)+(smile_inner-inner)*t
  jaw_inner=inner+np.array([0,-.016*max(0,-si),-.003*max(0,-si)])
  for j,target in enumerate(targets):
   delta=smile_point-point if j==0 else (target['POSITION'][i]*(1-t)+(jaw_inner-inner)*t if j==1 else target['POSITION'][i]*(1-t))
   target['POSITION']=np.vstack([target['POSITION'],delta]);target['NORMAL']=np.vstack([target['NORMAL'],[0,0,0]])
 for k in range(count):
  a,b,c,d=outer[k],outer[(k+1)%count],row[(k+1)%count],row[k]
  for f in [[a,b,c],[a,c,d]]:
   tri=arrays['POSITION'][f];normal=np.cross(tri[1]-tri[0],tri[2]-tri[0]);newfaces.append(f if normal[2]>0 else f[::-1])
 outer=row;rows.append(row)
# A dark inner surface is placed behind the lip seam, using the source oral UVs.
# Source texture coordinates on the old cavity avoid a second face material or draw path.
oral=np.flatnonzero(head&(original[:,1]>2.13)&(original[:,1]<2.17)&(original[:,2]>.10)&(original[:,2]<.18));assert len(oral)
dark_uv=uv[oral[np.argmin(original[oral,2])]]
back=[]
for i in outer:
 point=arrays['POSITION'][i].copy();point[2]-=.025;back.append(len(arrays['POSITION']))
 for key,extra in [('POSITION',point),('NORMAL',[0,0,1]),('TEXCOORD_0',dark_uv),('JOINTS_0',[4,0,0,0]),('WEIGHTS_0',[1,0,0,0])]:arrays[key]=np.vstack([arrays[key],extra])
 for target in targets:
  target['POSITION']=np.vstack([target['POSITION'],target['POSITION'][i]]);target['NORMAL']=np.vstack([target['NORMAL'],[0,0,0]])
for k in range(count):
 j=(k+1)%count;newfaces.extend([[outer[k],back[k],back[j]],[outer[k],back[j],outer[j]]])
# Close the back of the cavity with a fan; upper teeth fit in front during the Blender pass.
for k in range(1,count-1):newfaces.append([back[0],back[k],back[k+1]])
correction=controls['smileCorrective'];origin=np.array([0,2.22,.13]);anchors=correction['controls']
centres=(np.array([a['source'] for a in anchors])-origin)/.1;offsets=np.array([np.array(a['target'])-a['source'] for a in anchors]);affine=np.c_[np.ones(len(centres)),centres]
distance=np.linalg.norm(centres[:,None]-centres[None,:],axis=2)
system=np.block([[distance-np.eye(len(centres))*correction['regularization'],affine],[affine.T,np.zeros((4,4))]])
coeff=np.linalg.solve(system,np.vstack([offsets,np.zeros((4,3))]))
# Evaluate on the same full-smile pose used for the reference correspondences.
posed=arrays['POSITION']+sum(targets[i]['POSITION']*weight for i,weight in enumerate(correction['pose']))+targets[2]['POSITION']*.08
for start in range(0,len(posed),1500):
 points=(posed[start:start+1500]-origin)/.1;radius=np.linalg.norm(points[:,None]-centres,axis=2);delta=radius@coeff[:-4]+np.c_[np.ones(len(points)),points]@coeff[-4:]
 delta*=smooth(.10,.17,posed[start:start+1500,2])[:,None]
 assert np.isfinite(delta).all() and np.linalg.norm(delta,axis=1).max()<correction['limit'],'Smile corrective exceeds the protected head envelope'
 targets[0]['POSITION'][start:start+1500]+=delta
newfaces=np.array(newfaces);used_vertices=np.unique(newfaces);vertex_map=np.full(len(arrays['POSITION']),-1);vertex_map[used_vertices]=np.arange(len(used_vertices));newfaces=vertex_map[newfaces]
arrays={k:v[used_vertices] for k,v in arrays.items()};targets=[{k:v[used_vertices] for k,v in target.items()} for target in targets]
for key,arr in arrays.items():m['attributes'][key]=put(arr,{'POSITION':'VEC3','NORMAL':'VEC3','TEXCOORD_0':'VEC2','JOINTS_0':'VEC4','WEIGHTS_0':'VEC4'}[key],5123 if key=='JOINTS_0' else 5126)
for target,arr in zip(m['targets'],targets):
 for key,v in arr.items():target[key]=put(v,'VEC3')
m['indices']=put(np.array(newfaces).reshape(-1,1),'SCALAR',5125)
# Compact the GLB to referenced accessors; scratch authoring buffers are not a runtime asset.
used=set()
for mesh in doc['meshes']:
 for prim in mesh['primitives']:
  used.update(prim['attributes'].values())
  if 'indices' in prim:used.add(prim['indices'])
  for target in prim.get('targets',[]):used.update(target.values())
for skin in doc['skins']:used.add(skin['inverseBindMatrices'])
mapping={old:i for i,old in enumerate(sorted(used))};access=[];views=[];compact=bytearray()
for old in sorted(used):
 a=doc['accessors'][old];v=doc['bufferViews'][a['bufferView']];compact.extend(bytes(-len(compact)%4));start=len(compact);compact.extend(data[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]);views.append({**v,'byteOffset':start});access.append({**a,'bufferView':len(views)-1})
for mesh in doc['meshes']:
 for prim in mesh['primitives']:
  prim['attributes']={k:mapping[v] for k,v in prim['attributes'].items()}
  if 'indices' in prim:prim['indices']=mapping[prim['indices']]
  for target in prim.get('targets',[]):
   for key,v in target.items():target[key]=mapping[v]
for skin in doc['skins']:skin['inverseBindMatrices']=mapping[skin['inverseBindMatrices']]
doc.update(accessors=access,bufferViews=views,buffers=[{'byteLength':len(compact)}]);compact.extend(bytes(-len(compact)%4));header=json.dumps(doc,separators=(',',':')).encode();header+=b' '*(-len(header)%4);p.write_bytes(struct.pack('<III',0x46546c67,2,28+len(header)+len(compact))+struct.pack('<II',len(header),0x4e4f534a)+header+struct.pack('<II',len(compact),0x004e4942)+compact)
print('Replacement lip contour:',count,'anchors;',int(removed.sum()),'misregistered triangles removed;',len(rows),'lip rings')
