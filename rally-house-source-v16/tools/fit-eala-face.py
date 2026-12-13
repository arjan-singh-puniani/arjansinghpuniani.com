# Offline sculpt controls from the neutral cover and court reference; no runtime fitting.
import argparse,json,hashlib
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser();p.add_argument('study',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
read=lambda n:json.loads((args.study/n).read_text())
surface=read('sculpt-base-surface.json');vertices=np.array(surface['positions']).reshape(-1,3);screens=np.array(surface['screens']).reshape(-1,3)
pixels=np.array(read('sculpt-base-render-landmarks.json')['pixelPoints'])[:,:2]*[1,-1]
tri=vertices.reshape(-1,3,3);screen=screens.reshape(-1,3,3);keep=(tri[:,:,1].min(1)>2.0)&(tri[:,:,2].min(1)>.07);tri,screen=tri[keep],screen[keep]
def locate(index):
 q=pixels[index];a,b,c=screen[:,0,:2],screen[:,1,:2],screen[:,2,:2];ab,ac=b-a,c-a;d=q-a
 determinant=ab[:,0]*ac[:,1]-ab[:,1]*ac[:,0];safe=np.where(abs(determinant)>1e-8,determinant,np.inf)
 v=(d[:,0]*ac[:,1]-d[:,1]*ac[:,0])/safe;w=(ab[:,0]*d[:,1]-ab[:,1]*d[:,0])/safe;u=1-v-w;hit=(u>=-.002)&(v>=-.002)&(w>=-.002)
 if hit.any():
  weights=np.column_stack([u,v,w]);depth=(weights*screen[:,:,2]).sum(1);i=np.argmin(np.where(hit,depth,np.inf));return weights[i]@tri[i]
 distance=np.sum((screen[:,:,:2]-q)**2,2);i,j=np.unravel_index(np.argmin(distance),distance.shape);assert distance[i,j]<64,(index,float(distance[i,j])**.5);return tri[i,j]
pairs=[(33,263),(133,362),(159,386),(145,374),(160,385),(144,373),(161,384),(163,390),(46,276),(52,282),(65,295),(55,285),(70,300),(105,334),(66,296),(107,336),(98,327),(97,326),(129,358),(64,294),(61,291),(37,267),(40,270),(58,288),(172,397),(136,365),(150,379),(149,378),(176,400),(148,377),(132,361),(234,454),(93,323),(123,352),(50,280),(205,425)]
mid=[168,6,197,195,4,2,0,13,17,18,200,152,10,151]
located={i:locate(i) for i in set(mid+[i for pair in pairs for i in pair])}
origin=np.mean([located[i] for i in [33,133,263,362]],axis=0);origin[0]=0
span=abs(located[454][0]-located[234][0]);assert .15<span<.3
refs=[np.array(read(n)['points']) for n in ['court_detail-landmarks.json','cover-landmarks.json','wta-landmarks.json']]
for r in refs:r-=r[[33,133,263,362]].mean(0);r*=span/abs(r[454,0]-r[234,0])
mouth={0,13,17,18,61,291,37,267,40,270};eyes={33,263,133,362,159,386,145,374,160,385,144,373,161,384,163,390,46,276,52,282,65,295,55,285,70,300,105,334,66,296,107,336};jaw={58,288,172,397,136,365,150,379,149,378,176,400,148,377,132,361,152,200};nose={98,327,97,326,129,358,64,294};controls=[]
def reference(i):
 # The court photograph has parted lips; use the neutral cover for the rest mouth.
 if i in mouth:r=refs[1][i].copy()
 elif i in eyes or i in nose:r=.7*refs[2][i]+.3*refs[0][i]
 elif i in jaw:r=.65*refs[2][i]+.35*refs[1][i]
 else:r=.75*refs[0][i]+.25*refs[1][i]
 return r+origin
for l,r in pairs:
 a,b=located[l],located[r];source=(a+b)/2;source[0]=(abs(a[0])+abs(b[0]))/2
 a,b=reference(l),reference(r);target=(a+b)/2;target[0]=(abs(a[0])+abs(b[0]))/2
 target[2]=source[2]+np.clip((target[2]-source[2])*.4,-.015,.015)
 if l in [98,97,129,64]:target[2]=source[2]-.006
 if l in [61,37,40]:target[2]=source[2]-.004
 for sign in [-1,1]:controls.append({'landmark':[l,r],'source':(source*[sign,1,1]).tolist(),'target':(target*[sign,1,1]).tolist()})
for i in mid:
 source=located[i].copy();target=reference(i);source[0]=target[0]=0;target[2]=source[2]+np.clip((target[2]-source[2])*.6,-.015,.015)
 if i in [168,6,197,195]:target[2]=source[2]-.004
 if i==4:target[2]=source[2]-.008
 if i==2:target[2]=source[2]-.014
 if i in mouth:target[2]=source[2]-.004
 controls.append({'landmark':[i],'source':source.tolist(),'target':target.tolist()})
# Preserve the closed cranium and the head/neck attachment while sculpting facial volume.
for y in [2.025,2.08,2.30,2.41]:
 for x,z in [(0,-.065),(-.10,-.015),(.10,-.015)]:controls.append({'source':[x,y,z],'target':[x,y,z]})
for x in [-.08,0,.08]:controls.append({'source':[x,2.02,.075],'target':[x,2.02,.075]})
source=np.array([c['source'] for c in controls]);target=np.array([c['target'] for c in controls]);assert np.linalg.norm(target-source,axis=1).max()<.065
names=['sculpt-base-surface.json','sculpt-base-render-landmarks.json','court_detail-landmarks.json','cover-landmarks.json','wta-landmarks.json']
args.output.write_text(json.dumps({'controls':controls,'regularization':.002,'sourceHashes':{n:hashlib.sha256((args.study/n).read_bytes()).hexdigest() for n in names},'limit':'Monocular landmark estimates guide an authored 3D sculpt; they are not a scan or a recognition score.'},indent=2)+'\n')
print(json.dumps({'controls':len(controls),'faceWidth':span,'maxDisplacement':float(np.linalg.norm(target-source,axis=1).max())}))
