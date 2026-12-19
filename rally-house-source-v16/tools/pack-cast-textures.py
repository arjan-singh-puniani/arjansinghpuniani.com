"""Pack authored face variants and tennis palettes without changing the verified rig."""
import hashlib, json, sys
from pathlib import Path
import numpy as np
from PIL import Image

source=Path(__file__).with_name('athlete-textures')
output=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'assets/characters/taylor'
body_source=Image.open(output/'skin.webp').convert('RGB').crop((0,0,2048,1024))
reference=Image.open(source/'head-refined-v2.png').convert('RGB')
def neck(im):
 w,h=im.size
 return np.asarray(im.crop((int(w*.48),int(h*.62),int(w*.52),int(h*.66))),dtype=float).mean(axis=(0,1))
base=neck(reference)
y,x=np.mgrid[1024:2048,0:1024]
height=2.5+((1-y/2048)-.02)/.46*(5.15-2.5)
width=np.abs((x/1024-.5)*4)
palettes={'coach':('#315d4f','#315d4f','#f4e5cb','#f0ecdb'),'mika':('#a7445b','#a7445b','#f4d7bc','#fbefe2'),'nia':('#273b56','#273b56','#e9c4b5','#ce9c9e'),'eala':('#a95a70','#85465d','#a95a70','#d4a0b0')}
selected=set(sys.argv[2:]) or set(palettes)
if not selected<=palettes.keys():raise ValueError('Unknown cast identity: '+', '.join(sorted(selected-palettes.keys())))
for identity,(main,side,trim,bottom) in palettes.items():
 if identity not in selected:continue
 face=Image.open(source/(identity+('-face-v3.png' if identity=='eala' else '-face-v2.png'))).convert('RGB')
 if identity=='eala':face=Image.open(source/'eala-reference-features.png').convert('RGB').crop((0,512,1024,1024)).resize((1024,1024),Image.Resampling.LANCZOS)
 assert face.width==face.height and face.width>=1024,'Preserve the square face UV layout'
 size=1024 if identity=='eala' else 2048
 body=body_source.resize((size,size//2),Image.Resampling.LANCZOS)
 atlas=Image.new('RGB',(size,size))
 calibration=neck(face)/base
 if identity=='eala' and (output/'eala-head.json').exists():
  samples=json.loads((output/'eala-head.json').read_text())['neckSamples'];pixels=np.asarray(face);body_pixels=np.asarray(body)
  face_neck=np.array([pixels[min(face.height-1,int((s['headUV'][1]-.5)*2*face.height)),min(face.width-1,int(s['headUV'][0]*face.width))] for s in samples],dtype=float)
  body_neck=np.array([body_pixels[min(511,int(s['bodyUV'][1]*1024)),min(1023,int(s['bodyUV'][0]*1024))] for s in samples],dtype=float);calibration=face_neck.mean(0)/np.maximum(body_neck.mean(0),1)
 calibrated=np.clip(np.asarray(body,dtype=float)*calibration,0,255).astype(np.uint8)
 atlas.paste(Image.fromarray(calibrated),(0,0));atlas.paste(face.resize((size,size//2),Image.Resampling.LANCZOS),(0,size//2));atlas.save(output/(identity+'-skin.webp'),'WEBP',quality=94,method=6)
 assert Image.open(output/(identity+'-skin.webp')).size==(size,size)
 color=lambda value:tuple(bytes.fromhex(value.lstrip('#')))
 cloth=np.full((1024,1024,3),color(main),dtype=np.uint8);cloth[(width>.95)&(height<3.6)]=color(side);cloth[height>4.95]=color(trim);cloth[:,0:42]=color(main);cloth[(y>1971)&(x<42)]=color(trim)
 kit=Image.open(output/'kit.webp').convert('RGB');kit.paste(Image.fromarray(cloth),(0,1024));kit.save(output/(identity+'-kit.webp'),'WEBP',quality=94,method=6)
 Image.new('RGB',(4,4),color(bottom)).save(output/(identity+'-skirt.webp'),'WEBP',lossless=True)
meta_path=output/'provenance.json';meta=json.loads(meta_path.read_text())
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
for path in output.glob('*.webp'):meta['textures'][path.name]=sha(path)
for path in source.glob('*-face-v*.*'):
 if path.name.split('-')[0] in selected:meta['sourceHashes']['tools/athlete-textures/'+path.name]=sha(path)
if 'eala' in selected:
 for path in source.glob('eala-reference-features.*'):meta['sourceHashes']['tools/athlete-textures/'+path.name]=sha(path)
for path in [Path(__file__),Path(__file__).with_name('bake-authored-athlete.py')]:meta['authoringScripts'][path.name]=sha(path)
meta['headSource']['castTextureAdaptation']='Three original adult face variants packed at 2048 square and a separate reference-fitted Eala study at 1024 square; existing source art in tools/athlete-textures with neck-calibrated body albedo.'
meta['headSource']['ealaTextureAdaptation']='Higher-resolution neutral Tatler portrait features projected onto the existing UVs in Blender with color balancing and a soft face mask. Packed source and provenance: tools/athlete-textures/eala-reference-features.*. Photo-derived artwork; photographic redistribution rights are unverified and separate from the base mesh licenses. Not a scan or exact likeness.'
meta['headSource']['ealaReference']='https://www.tatlerasia.com/lifestyle/sports/tennis-star-alex-eala-life-career-and-dreams — photography by Mark Nicdao; neutral portrait used as an identity reference. Original photograph is not bundled; artistic approximation, not a scan.'
meta['headSource']['ealaCourtReference']='User-supplied profile and court photographs plus https://img.olympics.com/images/image/private/t_s_16_9_g_auto/t_s_w1340/f_auto/primary/w91my6ii9ul5dt2syjg8 — artistically fitted profile, white visor and match-inspired pink palette; not a scan or exact uniform replica.'
meta_path.write_text(json.dumps(meta,indent=2)+'\n')
print('Packed '+', '.join(sorted(selected))+'; original rig retained.')
