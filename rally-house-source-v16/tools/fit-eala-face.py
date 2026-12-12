# Offline authoring: fit the existing Eala head to court and neutral portrait references.
import argparse,json,hashlib
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser();p.add_argument('study',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
read=lambda n:json.loads((args.study/n).read_text())
surface=read('before-surface.json');vertices=np.array(surface['positions']).reshape(-1,3);screens=np.array(surface['screens']).reshape(-1,3)
render=read('render-landmarks.json');pixels=np.array(render['pixelPoints'])[:,:2]*[1,-1]
refs=[np.array(read(n)['points']) for n in ['court_detail-landmarks.json','cover-landmarks.json']]
tri=vertices.reshape(-1,3,3);screen=screens.reshape(-1,3,3)
keep=(tri[:,:,1].min(1)>2.0)&(tri[:,:,2].min(1)>.07)
tri,screen=tri[keep],screen[keep]
def locate(index):
 q=pixels[index];a,b,c=screen[:,0,:2],screen[:,1,:2],screen[:,2,:2];ab,ac=b-a,c-a;d=q-a
 determinant=ab[:,0]*ac[:,1]-ab[:,1]*ac[:,0];safe=np.where(abs(determinant)>1e-8,determinant,np.inf)
 v=(d[:,0]*ac[:,1]-d[:,1]*ac[:,0])/safe;w=(ab[:,0]*d[:,1]-ab[:,1]*d[:,0])/safe;u=1-v-w
 hit=(u>=-.001)&(v>=-.001)&(w>=-.001)&(abs(determinant)>1e-8)
 if hit.any():
  weights=np.column_stack([u,v,w]);depth=(weights*screen[:,:,2]).sum(1);i=np.argmin(np.where(hit,depth,np.inf));return weights[i]@tri[i]
 distances=np.sum((screen[:,:,:2]-q)**2,2);i,j=np.unravel_index(np.argmin(distances),distances.shape)
 assert distances[i,j]<36, ('No facial surface near landmark',index,float(distances[i,j])**.5)
 return tri[i,j]
pairs=[(33,263),(133,362),(159,386),(145,374),(46,276),(52,282),(65,295),(55,285),(70,300),(105,334),(66,296),(107,336),(98,327),(97,326),(61,291),(37,267),(40,270),(58,288),(172,397),(136,365),(234,454)]
mid=[168,6,4,2,0,13,17,152,10]
ids=sorted(set(mid+[i for pair in pairs for i in pair]));located={i:locate(i) for i in ids}
origin=np.mean([located[i][1] for i in [33,133,263,362]])
span=abs(located[454][0]-located[234][0]);assert .1<span<.4
for r in refs:
 r[:,:2]-=np.mean(r[[33,133,263,362],:2],axis=0);r[:,:2]*=span/abs(r[454,0]-r[234,0])
# Use the cover for closed lips and the forehead/nose landmarks obscured in the court view.
reference=lambda i:(refs[1][i] if i in [10,98,327,97,326] else refs[1][i]*.65+refs[0][i]*.35 if i in [0,13,17,61,291,37,267,40,270] else refs[0][i])
eyeCentre=np.mean([located[i] for i in [33,133,263,362]],axis=0);eyeCentre[0]=0
up=located[10]-located[152];up[0]=0;up/=np.linalg.norm(up)
def target(source,ref):
 localY=np.dot(source-eyeCentre,up)
 return np.array([ref[0],source[1]+up[1]*(ref[1]-localY)])
assert np.isfinite(up).all() and up[1]>.95, 'Reference fit requires the registered upright source head'
# Invert the existing width/height fit; this sculpt runs after eye fitting and before those fields.
meta=json.loads((Path(__file__).parents[1]/'assets/characters/taylor/provenance.json').read_text());headY=meta['bind']['head'][1]
def raw(p):
 y=headY+(p[1]-headY)/.92;sx=1.02*(1+.10*np.exp(-((y-headY+.10)/.09)**2));return np.array([p[0]/sx,y])
controls=[]
for l,r in pairs:
 a,b=located[l],located[r];source=(a+b)/2;source[0]=(abs(a[0])+abs(b[0]))/2;a,b=reference(l),reference(r);ref=np.array([(abs(a[0])+abs(b[0]))/2,(a[1]+b[1])/2]);to=target(source,ref)
 for sign in [-1,1]:controls.append((raw(source[:2]*[sign,1]),raw(to*[sign,1])))
for i in mid:
 source=located[i].copy();source[0]=0;ref=reference(i)[:2].copy();ref[0]=0;controls.append((raw(source),raw(target(source,ref))))
for x,y in [(0,origin+.18),(0,origin-.23),(-.20,origin-.20),(.20,origin-.20),(-.20,origin+.18),(.20,origin+.18)]:controls.append((raw([x,y]),raw([x,y])))
source=np.array([s for s,t in controls]);delta=np.array([t-s for s,t in controls]);assert np.isfinite(delta).all() and np.linalg.norm(delta,axis=1).max()<.03
originY=float(raw([0,origin])[1]);centres=(source-[0,originY])/.1;distance=np.sum((centres[:,None,:]-centres[None,:,:])**2,2);kernel=distance*np.log(distance+1e-12);P=np.column_stack([np.ones(len(centres)),centres]);regularization=.003
A=np.block([[kernel+np.eye(len(kernel))*regularization,P],[P.T,np.zeros((3,3))]])
weights=np.linalg.solve(A,np.vstack([delta,np.zeros((3,2))]));residual=np.max(np.abs(np.column_stack([kernel,P])@weights-delta));assert residual<.003
fmt=lambda a:json.dumps(np.round(a,9).tolist(),separators=(',',':'))
header='// Court/portrait reference fit; expression and profile checks remain necessary.\n// shortcut: monocular proportions are not a scan; refit against a calibrated head for exact likeness.\n'
constants='const originY='+str(round(originY,9))+';\nconst centres:number[][]='+fmt(centres)+';\nconst weights:number[][]='+fmt(weights)+';\n'
source_hashes={n:hashlib.sha256((args.study/n).read_bytes()).hexdigest() for n in ['before-surface.json','render-landmarks.json','court_detail-landmarks.json','cover-landmarks.json']}
(args.study/'face-sculpt-controls.json').write_text(json.dumps({'source':source.tolist(),'delta':delta.tolist(),'maxResidual':float(residual),'sourceHashes':source_hashes,'limits':'Court and neutral portrait proportions; no measured profile depth or likeness score.'},indent=2))
args.output.write_text(header+constants)
print(json.dumps({'controls':len(centres),'maxDisplacement':float(np.linalg.norm(delta,axis=1).max()),'residual':float(residual),'originY':originY,'faceWidth':span}))
