"""APEX 01 • original concept derived from the portfolio generator at 9aa7b3d.
Run: Blender --background --factory-startup --python tools/pit-stop/assets/build_car.py
Photographs guide proportions only; no downloaded meshes, logos or photo textures are exported.
"""
import bpy, math, pathlib

from mathutils import Vector, Matrix
APP = pathlib.Path(__file__).resolve().parents[3]
OUT = APP/'public/pit-stop-lab/assets'
SOURCE = APP/'assets/pit-stop'
OUT.mkdir(parents=True, exist_ok=True); SOURCE.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
scene.render.engine='CYCLES';scene.cycles.samples=8;scene.cycles.device='CPU'

def material(name,color,metal=0,rough=.4,coat=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.18
 return m
red=material('Vermilion',(.94,.052,.006),.34,.22,.85)
white=material('Graphite_satin',(.048,.064,.084),.65,.29,.65)
carbon=material('Carbon_twill',(.024,.028,.032),.28,.54,0)
rubber=material('Slick_rubber',(.012,.014,.016),0,.62)
metal=material('Machined_titanium',(.44,.48,.51),.95,.25)
rim=material('Dark_magnesium',(.055,.06,.067),.88,.26)
black=material('Intake_shadow',(.005,.007,.009),.1,.62);black.use_backface_culling=False
glass=material('Visor_glass',(.018,.055,.075),.65,.15,.7)
stripe=material('Tire_compound_mark',(.86,.81,.72),0,.67)
light=material('Rear_safety_LED',(.6,.005,.002),.1,.3);p=light.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=(1,.005,.001,1);p.inputs['Emission Strength'].default_value=2

image=bpy.data.images.load(str(OUT/'carbon-normal.png'))
image.colorspace_settings.name='Non-Color'
def normal_map(mat,image,strength,scale):
 n=mat.node_tree.nodes;l=mat.node_tree.links;tex=n.new('ShaderNodeTexImage');tex.image=image;tex.extension='REPEAT';mapping=n.new('ShaderNodeMapping');mapping.inputs['Scale'].default_value=(scale,scale,scale);uv=n.new('ShaderNodeTexCoord');l.new(uv.outputs['UV'],mapping.inputs[0]);l.new(mapping.outputs[0],tex.inputs['Vector']);normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=strength;l.new(tex.outputs['Color'],normal.inputs['Color']);l.new(normal.outputs[0],n.get('Principled BSDF').inputs['Normal'])
normal_map(carbon,image,.12,25)
wear=bpy.data.images.load(str(OUT/'rubber-normal.png'))
wear.colorspace_settings.name='Non-Color'
normal_map(rubber,wear,.17,8)
# Author in runtime X/right, Y/up, Z/aft; convert to Blender's Z/up at the boundary.
def co(v):return (v[0],-v[2],v[1])
def empty(name,parent=None,location=(0,0,0)):
 o=bpy.data.objects.new(name,None);scene.collection.objects.link(o);o.parent=parent;o.location=co(location);return o
root=empty('APEX_01');root['asset_status']='Original educational concept';root['units']='metres'
body=empty('Bodywork',root)
objects=[]
def mesh(name,verts,faces,mat,parent=body,sub=0):
 data=bpy.data.meshes.new(name);data.from_pydata([co(v) for v in verts],[],faces);data.materials.append(mat);data.update();o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.parent=parent
 for p in data.polygons:p.use_smooth=True
 if sub:
  mod=o.modifiers.new('Editable_surface_subdivision','SUBSURF');mod.levels=sub;mod.render_levels=sub
 objects.append(o);return o

def loft(name,sections,mat,offset=0,sub=2,open_top=False,parent=body,open_front=False):
 # sections are z, center-x, width, floor-y, height; Catmull-Clark supplies longitudinal continuity.
 count=32 if name.startswith('Sidepod') else 24;verts=[];faces=[]
 for z,cx,w,bottom,h in sections:
  for i in range(count):
   a=2*math.pi*i/count;exponent=.5 if name.startswith('Sidepod') else .62 if name.startswith('Nose') else 1;ca=math.cos(a);sa=math.sin(a);verts.append((offset+cx+math.copysign(abs(ca)**exponent,ca)*w,bottom+(math.copysign(abs(sa)**exponent,sa)+1)*h/2,z))
 for j in range(len(sections)-1):
  for i in range(count):
   if open_top and -.56<=sections[j][0] and sections[j+1][0]<=.42 and 2<=i<=9:continue
   faces.append((j*count+i,j*count+(i+1)%count,(j+1)*count+(i+1)%count,(j+1)*count+i))
 if not open_front:faces.append(tuple(reversed(range(count))))
 faces.append(tuple((len(sections)-1)*count+i for i in range(count)))
 return mesh(name,verts,faces,mat,parent,sub)

def tube(name,points,radius,mat,parent=body):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=5;c.bevel_depth=radius;c.bevel_resolution=2;s=c.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for b,v in zip(s.bezier_points,points):b.co=co(v);b.handle_left_type='AUTO';b.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);scene.collection.objects.link(o);o.parent=parent;o.data.materials.append(mat);return o

def ellipsoid(name,pos,scale,mat,parent=body):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=co(pos));o=bpy.context.object;o.name=name;o.parent=parent;o.scale=(scale[0],scale[2],scale[1]);o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 objects.append(o);return o

def lettering(name,text,pos,size,mat,right=(1,0,0),up=(0,1,0),parent=body):
 # Original workshop identifiers only; font outlines are embedded as geometry, not a runtime font.
 normal=Vector(right).cross(Vector(up));data=bpy.data.curves.new(name,'FONT');data.body=text;data.align_x='CENTER';data.size=size;data.resolution_u=3
 o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.parent=parent;o.location=co(pos);o.rotation_euler=Matrix((Vector(co(right)),Vector(co(up)),Vector(co(normal)))).transposed().to_euler();data.materials.append(mat);return o

def plate(name,points,thick,mat,parent=body,bevel=.008):
 axis=0 if max(v[0] for v in points)-min(v[0] for v in points)<1e-5 else 1
 verts=[]
 for offset in [-thick/2,thick/2]:
  for point in points:
   v=list(point);v[axis]+=offset;verts.append(tuple(v))
 n=len(points);faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)];o=mesh(name,verts,faces,mat,parent)
 if bevel:
  m=o.modifiers.new('Machined_edge_bevel','BEVEL');m.width=bevel;m.segments=3
  o.data.use_auto_smooth=True;o.modifiers.new('Weighted_normals','WEIGHTED_NORMAL')
 return o

def foil(name,span,z0,chord,height,mat,dihedral=.025,sweep=.07,parent=body):
 verts=[];faces=[];rings=17;profile=40
 for j in range(rings):
  x=-span+2*span*j/(rings-1);out=abs(x)/span
  for i in range(profile):
   t=(1-math.cos(2*math.pi*i/profile))/2;sign=1 if i<profile/2 else -1
   thickness=5*.105*(.2969*math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4)
   camber=.038*math.sin(math.pi*t)+t**1.5*(.18 if z0>0 else .14+.135*out**2)
   verts.append((x,height+dihedral*out**3+chord*(camber+sign*thickness),z0+sweep*out**2+chord*t))
 for j in range(rings-1):
  for i in range(profile):faces.append((j*profile+i,j*profile+(i+1)%profile,(j+1)*profile+(i+1)%profile,(j+1)*profile+i))
 faces.extend([tuple(reversed(range(profile))),tuple((rings-1)*profile+i for i in range(profile))]);return mesh(name,verts,faces,mat,parent)

# Nose with rounded rectangular shoulder, a genuinely open cockpit, sculpted sidepods and air intake.
loft('Nose', [(-2.525,0,.012,.285,.018),(-2.51,0,.06,.265,.060),(-2.49,0,.10,.25,.10),(-2.46,0,.115,.25,.10),(-2.05,0,.139,.27,.15),(-1.60,0,.162,.26,.24),(-1.05,0,.23,.29,.29),(-.65,0,.275,.27,.36),(-.57,0,.28,.27,.36)],red)
loft('Cockpit_survival_cell',[(-.61,0,.27,.23,.39),(-.55,0,.28,.22,.40),(-.42,0,.28,.22,.41),(.25,0,.28,.22,.40),(.41,0,.27,.22,.43),(.48,0,.26,.23,.45)],white,open_top=True)
engine=loft('Engine_cover',[(.34,0,.122,.58,.425),(.38,0,.135,.48,.56),(.48,0,.25,.24,.805),(.68,0,.235,.22,.76),(1.0,0,.19,.21,.58),(1.45,0,.14,.24,.39),(1.87,0,.07,.28,.18),(2.0,0,.045,.30,.10)],red)
# Paint regions share one continuous mesh: overlapping white shells cause z-fighting in close-ups.
engine.data.materials.append(white)
for face in engine.data.polygons:
 face.material_index=1
for side in [-1,1]:
 sections=[(-.66,side*.536,.25,.47,.146),(-.60,side*.535,.255,.455,.165),(-.36,side*.52,.272,.392,.248),(-.04,side*.50,.29,.25,.36),(.34,side*.47,.29,.18,.335),(.83,side*.36,.245,.156,.225),(1.33,side*.245,.15,.17,.13),(1.64,side*.18,.08,.27,.09)]
 loft(f'Radiator_{side}',[(-.38,side*.39,.135,.17,.31),(-.19,side*.41,.162,.152,.34),(.44,side*.34,.15,.146,.28),(.77,side*.28,.122,.16,.26)],carbon)
 for i in range(5):
  x=side*(.31+.073*i)
  tube(f'Intake_vane_{side}_{i}',[(x,.475,-.608),(x,.60,-.608)],.004,metal)
 for i in range(3):
  x=side*(.45+.11*i)
  plate(f'Floor_fence_{side}_{i}',[(x,.13,-1.04+i*.07),(x,.26,-.83+i*.07),(x,.32,-.46),(x,.14,-.19)],.007,carbon,bevel=.003)
 tube(f'Floor_sill_{side}',[(side*.63,.15,-.84),(side*.79,.167,-.46),(side*.81,.163,.39),(side*.70,.156,1.12)],.005,red)
 tube(f'Cockpit_rail_{side}',[(side*.18,.587,-.66),(side*.28,.608,-.32),(side*.28,.62,.24),(side*.19,.78,.45)],.034,white)
 loft(f'Sidepod_{side}',sections,red,open_front=True)
 # Hollow, asymmetric inlet rings with visible depth and a black throat.
 ring=[]
 for i in range(33):
  a=2*math.pi*i/32;ca=math.cos(a);sa=math.sin(a);ring.append((side*(.536+math.copysign(abs(ca)**.50,ca)*.25),.543+math.copysign(abs(sa)**.5,sa)*.073,-.66))
 tube(f'Intake_lip_{side}',ring,.009,white)
 loft(f'Sidepod_inner_{side}',[(z,cx,w*.90,bottom+h*.05,h*.90) for z,cx,w,bottom,h in sections[:3]],black,open_front=True)
 for i in range(7):
  z=.12+i*.058
  tube(f'Cooling_louvre_{side}_{i}',[(side*.27,.46-i*.017,z+.07),(side*.37,.571-i*.017,z+.03),(side*.52,.51-i*.017,z)],.008,black)
 loft(f'Sidepod_keel_{side}',[(-.54,side*.4,.135,.18,.31),(-.09,side*.47,.20,.142,.30),(.44,side*.42,.24,.135,.23),(.85,side*.32,.16,.138,.14)],white)
 tube(f'Intake_blade_{side}',[(side*.28,.474,-.72),(side*.53,.457,-.745),(side*.77,.477,-.695)],.011,carbon)
 tube(f'Mirror_stalk_{side}',[(side*.40,.58,-.54),(side*.67,.64,-.60),(side*.76,.65,-.59)],.012,carbon)
 ellipsoid(f'Mirror_{side}',(side*.76,.66,-.59),(.105,.035,.048),red)
 ellipsoid(f'Mirror_glass_{side}',(side*.76,.658,-.552),(.083,.025,.008),glass)
 plate(f'Engine_panel_{side}',[(side*.239,.535,.36),(side*.239,.77,.48),(side*.239,.81,.81),(side*.239,.61,1.39),(side*.239,.395,1.53),(side*.239,.382,.82)],.016,white)
 lettering(f'Engine_wordmark_{side}','A P E X',(side*.251,.577,.93),.128,stripe,right=(0,0,-side))
 tube(f'Engine_stripe_{side}',[(side*.25,.776,.55),(side*.25,.795,.79),(side*.25,.602,1.385)],.009,red)
 for z in [.52,1.32]:
  ellipsoid(f'Fastener_{side}_{z}',(side*.251,.555,z),(.004,.008,.008),metal)
lettering('Nose_identifier','01',(0,.508,-1.6),.13,stripe,right=(-1,0,0),up=(0,.18,1))
# Cockpit interior, seat, steering wheel and harness remain separate inspectable components.
ellipsoid('Cockpit_inner',(0,.46,-.02),(.235,.12,.39),black)
ellipsoid('Seat',(0,.46,.15),(.19,.10,.25),carbon)
tube('Steering_rim',[(-.125,.57,-.33),(-.11,.63,-.35),(.11,.63,-.35),(.125,.57,-.33),(-.125,.57,-.33)],.015,carbon)
for side in [-1,1]:tube(f'Harness_{side}',[(side*.08,.57,.25),(side*.09,.48,-.01),(side*.13,.45,-.15)],.012,stripe)
tube('Halo_hoop',[(-.20,.59,.39),(-.31,.66,.36),(-.35,.78,.03),(-.28,.80,-.42),(0,.83,-.66),(.28,.80,-.42),(.35,.78,.03),(.31,.66,.36),(.20,.59,.39)],.025,carbon)
tube('Halo_center_pylon',[(0,.60,-.62),(0,.72,-.63),(0,.83,-.66)],.016,carbon)
ring=[(-.11,.78,.30),(-.12,.84,.30),(-.055,1.02,.30),(.055,1.02,.30),(.12,.84,.30),(.11,.78,.30),(-.11,.78,.30)]
tube('Airbox_lip',ring,.014,white);mesh('Airbox_throat',[(x,y,z+.005) for x,y,z in ring[:-1]],[tuple(range(6))],black)
plate('Engine_shark_fin',[(0,.55,.63),(0,1.01,.65),(0,.84,1.4),(0,.61,1.85),(0,.36,1.83)],.016,white,bevel=.004)
# Shaped carbon floor and diffuser, with swept edges rather than rectangular slabs.
floor=[(-.36,.125,-1.28),(-.59,.125,-.95),(-.78,.125,-.55),(-.81,.125,.45),(-.70,.125,1.18),(-.44,.24,2.03),(.44,.24,2.03),(.70,.125,1.18),(.81,.125,.45),(.78,.125,-.55),(.59,.125,-.95),(.36,.125,-1.28)]
plate('Floor',floor,.025,black)
for side in [-1,1]:tube(f'Floor_edge_{side}',[(side*.60,.14,-1.0),(side*.78,.15,-.45),(side*.80,.15,.50),(side*.68,.15,1.2),(side*.46,.26,2.0)],.012,carbon)
for x in [-.32,-.16,0,.16,.32]:plate(f'Diffuser_strake_{x}',[(x,.12,1.25),(x,.16,1.3),(x,.40,2.08),(x,.24,2.08)],.012,carbon,bevel=.003)
for i,(z,ch,h) in enumerate([(-2.65,.34,.078),(-2.48,.235,.137),(-2.33,.195,.19),(-2.22,.158,.242)]):foil(f'Front_wing_{i}',.90,z,ch,h,red if i==3 else carbon,dihedral=.032,sweep=.09)
for side in [-1,1]:
 # Endplate vertical silhouette is a curved polyline surface with beveled edges.
 points=[(side*.905,.11,-2.56),(side*.905,.15,-2.65),(side*.905,.30,-2.55),(side*.905,.38,-2.13),(side*.905,.18,-1.98)]
 o=plate(f'Front_endplate_{side}',points,.014,carbon);o.modifiers['Machined_edge_bevel'].width=.012
 tube(f'Front_wing_pylon_{side}',[(side*.075,.28,-2.25),(side*.09,.19,-2.32),(side*.13,.15,-2.35)],.018,carbon)
 for axle,z,track in [('F',-1.65,.80),('R',1.65,.7625)]:
  for level,y in [('upper',.49),('lower',.27)]:
   for direction in [-1,1]:tube(f'{axle}_{level}_{side}_{direction}',[(side*.079,(.387 if level=='upper' else .298) if axle=='F' else y,z+direction*.23),(side*(track-.11),y-.025,z)],.022 if level=='upper' else .019,carbon)
  tube(f'{axle}_pushrod_{side}',[(side*.084,.47,z+.30),(side*(track-.10),.27,z)],.014,carbon)
  tube(f'{axle}_steering_{side}',[(side*.079,.36,z-.10),(side*(track-.11),.35,z-.08)],.008,metal)
for i,(z,ch,h) in enumerate([(1.90,.43,.90),(2.03,.34,1.00),(2.17,.22,1.08)]):foil(f'Rear_wing_{i}',.61,z,ch,h,red if i==2 else carbon,dihedral=.015,sweep=0)
for side in [-1,1]:
 plate(f'Rear_endplate_{side}',[(side*.62,.88,1.86),(side*.62,1.12,1.95),(side*.62,1.14,2.4),(side*.62,.90,2.4)],.014,carbon,bevel=.006)
 tube(f'Rear_swan_neck_{side}',[(side*.16,.39,1.57),(side*.19,.57,1.90),(side*.20,.89,2.10)],.016,carbon)
# Rear structure takes the inboard wishbone pivots and supports the rain light.
loft('Suspension_transaxle',[(1.23,0,.138,.23,.30),(1.43,0,.189,.208,.35),(1.63,0,.194,.208,.35),(1.83,0,.146,.221,.32),(1.98,0,.121,.243,.265),(2.05,0,.069,.26,.166),(2.112,0,.064,.268,.144)],rim)
for side in [-1,1]:
 for z in [1.42,1.88]:
  for y in [.274,.486]:
   tube('Suspension_anchor',[(side*.042,y,z),(side*.171,y,z)],.035,rim)
   tube('Suspension_collar',[(side*.147,y,z),(side*.159,y,z)],.036,metal)
 tube('Suspension_spine',[(side*.109,.311,1.67),(side*.095,.395,1.86),(side*.045,.398,2.096)],.011,carbon)
 for x in [.365,.714]:
  tube('Front_wing_link',[(side*x,.12,-2.39+.09*x*x),(side*x,.176,-2.32+.09*x*x),(side*x,.216,-2.215+.09*x*x)],.006,rim)
 tube('Rear_wing_link',[(side*.395,.949,2.161),(side*.395,1.042,2.218),(side*.395,1.104,2.272)],.007,metal)
# Fair the roll hoop into the airbox behind the intake lip.
loft('Airbox_inlet',[(.306,0,.119,.772,.266),(.333,0,.124,.761,.275),(.446,0,.13,.732,.29),(.547,0,.129,.704,.271)],white,open_front=True)
ellipsoid('Rain_light',(0,.34,2.12),(.045,.045,.018),light)

# Revolved wheel profiles around the actual axle; captive nuts are children of each wheel.
def lathe(name,profile,mat,parent,segments=96):
 verts=[];faces=[]
 for x,r in profile:
  for i in range(segments):a=2*math.pi*i/segments;verts.append((x,math.cos(a)*r,math.sin(a)*r))
 for j in range(len(profile)-1):
  for i in range(segments):faces.append((j*segments+i,(j+1)*segments+i,(j+1)*segments+(i+1)%segments,j*segments+(i+1)%segments))
 return mesh(name,verts,[tuple(reversed(f)) for f in faces],mat,parent)
for corner,x,z,width in [('FL',.8,-1.65,.28),('FR',-.8,-1.65,.28),('RL',.7625,1.65,.375),('RR',-.7625,1.65,.375)]:
 w=empty('Wheel_'+corner,root,(x,.355,z));half=width/2
 lathe('Tire_'+corner,[(-half,.233),(-half-.002,.274),(-half*.94,.32),(-half*.868,.346),(-half*.763,.354),(0,.355),(half*.763,.354),(half*.868,.346),(half*.94,.32),(half+.002,.274),(half,.233)],rubber,w)
 lathe('Rim_'+corner,[(-half,.215),(-half,.233),(-half+.014,.236),(-half+.035,.224),(half-.035,.224),(half-.014,.236),(half,.233),(half,.215)],rim,w)
 lathe('Bead_'+corner,[(-half-.002,.231),(-half-.004,.235),(half+.004,.235),(half+.002,.231)],metal,w)
 for outer in [-1,1]:
  lathe(f'Sidewall_mark_{corner}_{outer}',[(outer*(half+.003),.287),(outer*(half+.003),.291)],stripe,w)
  lettering(f'Tire_stencil_{corner}_{outer}','SLICK',(outer*(half+.004),.303,0),.035,stripe,right=(0,0,-outer),parent=w)
  lettering(f'Tire_size_{corner}_{outer}','18 / DRY',(outer*(half+.005),-.326,0),.026,stripe,right=(0,0,-outer),parent=w)
  lathe(f'Rim_lip_{corner}_{outer}',[(outer*half,.213),(outer*(half+.003),.222),(outer*half,.226)],white,w)
  lathe(f'Hub_{corner}_{outer}',[(outer*(half-.042),.034),(outer*(half-.008),.05),(outer*(half-.019),.083)],rim,w)
  for a in [1,-1]:
   lettering(f'Compound_{corner}_{outer}_{a}','A P E X',(outer*(half+.004),0,a*.30),.032,stripe,right=(0,a*outer,0),up=(0,0,a),parent=w)
  # Recessed aero dish, rolled rim, annular vent and radial vanes.
  def dish(label,profile,finish):
   path=[(outer*(half+d),r) for d,r in profile]
   lathe(label+'_'+corner,path[::outer],finish,w,72)
  dish('Wheel_shroud',[(-.008,.047),(-.017,.059),(-.014,.078),(.001,.129),(.005,.167),(.004,.18),(-.009,.183)],white)
  dish('Wheel_band',[(.004,.164),(.006,.167),(.006,.172),(.004,.173)],red)
  dish('Wheel_throat',[(-.009,.182),(-.016,.185),(-.016,.207),(.001,.211),(.002,.216)],black)
  dish('Lock_ring',[(-.006,.044),(.002,.047),(.003,.055),(-.01,.059)],red)
  for i in range(30):
   a=i*2*math.pi/30
   points=[(outer*(half-.002),math.cos(a)*.181,math.sin(a)*.181),(outer*half,math.cos(a+.073)*.212,math.sin(a+.073)*.212)]
   tube(f'Vent_{corner}_{outer}_{i}',points,.003,metal,w)
 lathe('Captive_nut_'+corner,[(-half-.013,.023),(-half-.013,.043),(half+.013,.043),(half+.013,.023)],metal,w,segments=6)
 # Brake assemblies stay on the body when the wheel is removed.
 brake=empty('Brake_'+corner,body,(x-(.13 if x>0 else -.13),.355,z))
 loft('Brake_duct_'+corner,[(-.182,0,.041,-.057,.126),(-.135,0,.055,-.068,.154),(-.074,0,.046,-.059,.121)],carbon,offset=-.086 if x>0 else .086,parent=brake,open_front=True)
 lathe('Brake_bell_'+corner,[(-.045,.042),(-.032,.086),(.032,.086),(.045,.042)],rim,brake)
 for j in range(8):
  a=j*math.pi/4
  ellipsoid(f'Bolt_{corner}_{j}',(.035 if x>0 else -.035,.082*math.sin(a),.082*math.cos(a)),(.007,.007,.007),metal,brake)
 lathe('Carbon_disc_'+corner,[(-.025,.084),(-.025,.192),(-.024,.196),(-.020,.2),(.020,.2),(.024,.196),(.025,.192),(.025,.084)],carbon,brake,96)
 sign=1 if x>0 else -1
 lathe('Brake_hub_'+corner,[(-.06,.031),(-.06,.042),(.06,.042),(.06,.031)],metal,brake,48)
 for j in range(48):
  a=j*math.pi/24
  verts=[(sign*.0257,.16*math.cos(a)+.004*math.sin(k*math.pi/4),.16*math.sin(a)+.004*math.cos(k*math.pi/4)) for k in range(8)]
  mesh('Vent_'+str(j),verts,[tuple(range(8))],black,brake)
 for r in [.098,.107,.186,.192]:
  lathe('Brake_ring_'+corner,[(sign*.0255,r),(sign*.0255,r+.0015)],rim,brake,96)
 for a in range(12):
  angle=a*math.pi/6;tube(f'Disc_slot_{corner}_{a}',[(.027 if x>0 else -.027,math.cos(angle)*.13,math.sin(angle)*.13),(.027 if x>0 else -.027,math.cos(angle+.12)*.18,math.sin(angle+.12)*.18)],.003,black,brake)
 for side in [1,-1]:
  plate('Caliper_'+corner+str(side),[(side*.045,y,z) for y,z in [(-.111,.105),(-.098,.16),(-.056,.194),(.052,.194),(.096,.16),(.11,.108),(.04,.129),(-.04,.129)]],.035,red,brake,.006)
  for y in [-.064,0,.064]:
   ellipsoid('Caliper_cap_'+corner,(side*.064,y,.153),(.006,.018,.018),rim,brake)
   ellipsoid('Caliper_bolt_'+corner,(side*.07,y,.153),(.004,.008,.008),metal,brake)
 for y in [-.067,.067]:
  tube('Caliper_bridge_'+corner,[(-.05,y,.168),(-.03,y,.198),(.03,y,.198),(.05,y,.168)],.014,red,brake)

# Convert curves; author UVs and keep subdivision editable in the .blend source.
bpy.ops.object.select_all(action='DESELECT')
for o in list(scene.objects):
 if o.type in ['CURVE','FONT']:
  o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False)
for o in list(scene.objects):
 if o.type!='MESH':continue
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
 bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.015);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False)
 for p in o.data.polygons:p.use_smooth=not any(m.type=='BEVEL' for m in o.modifiers)
# Group parts with the same functional root/material to reduce draw calls while retaining service roots.
for parent in [body]+[o for o in scene.objects if o.name.startswith(('Wheel_','Brake_'))]:
 candidates=[o for o in scene.objects if o.type=='MESH' and o.parent==parent and not o.modifiers]
 groups={}
 for o in candidates:
  functional='Engine_panel' if o.name.startswith(('Engine_wordmark','Engine_stripe','Fastener')) else 'Front_wing' if o.name.startswith(('Front_wing','Front_endplate')) else 'Rear_wing' if o.name.startswith(('Rear_wing','Rear_endplate','Rear_swan')) else 'Halo' if o.name.startswith('Halo') else 'Suspension' if o.name.startswith(('Suspension_','F_upper','F_lower','R_upper','R_lower','F_pushrod','R_pushrod','F_steering','R_steering')) else 'Floor' if o.name.startswith(('Floor','Diffuser')) else 'Cockpit' if o.name.startswith(('Steering','Seat','Harness','Cockpit_inner')) else 'Intake' if o.name.startswith(('Intake','Airbox','Cooling')) else 'Trim'
  if o.name.startswith(('Intake_','Mirror','Cooling_')):functional='PodTrim_'+o.name.split('_')[-2 if o.name.startswith(('Intake_vane','Cooling_')) else -1]
  if o.name.startswith('Airbox'):functional='Airbox'
  key=(functional,o.data.materials[0].name);groups.setdefault(key,[]).append(o)
 for key,group in groups.items():
  if len(group)<2:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in group:o.select_set(True)
  bpy.context.view_layer.objects.active=group[0];bpy.ops.object.join();group[0].name=f'{parent.name}_{key[0]}_{key[1]}'
# The main body sections retain named surface objects and their editable Subdivision modifiers.
for img in [image,wear]:img.pack()


def export(name):
 for o in scene.objects:
  if o.type=='MESH':
   o.modifiers.new('Export_triangles','TRIANGULATE')
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.export_scene.gltf(filepath=str(OUT/name),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_texcoords=True,export_normals=True,export_tangents=False,export_materials='EXPORT',export_extras=True,export_cameras=False,export_lights=False)

for o in scene.objects:
 for mod in o.modifiers:
  if mod.type=='SUBSURF':mod.levels=2 if o.name=='Cockpit_survival_cell' else 1;mod.render_levels=mod.levels
export('apex-01.glb')

# Share identical binary streams across mirrored stations. Keep separate nodes
# for wheel service. Standard GLB, including the embedded texture views.
import json,struct,hashlib
path=OUT/'apex-01.glb'
data=path.read_bytes()
n=struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:20+n])
blob=data[28+n:]
packed=bytearray()
seen={}
for view in doc['bufferViews']:
 start=view.get('byteOffset',0)
 chunk=blob[start:start+view['byteLength']]
 if chunk not in seen:
  seen[chunk]=len(packed)
  packed.extend(chunk)
  packed.extend(bytes(-len(packed)%4))
 view['byteOffset']=seen[chunk]
doc['buffers'][0]['byteLength']=len(packed)
header=json.dumps(doc,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
result=struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(packed),len(header),b'JSON')+header+struct.pack('<II',len(packed),0x004e4942)+packed
path.write_bytes(result)
manifest=OUT/'provenance.json'
info=json.loads(manifest.read_text())
info['files'][path.name].update(bytes=len(result),sha256=hashlib.sha256(result).hexdigest())
manifest.write_text(json.dumps(info,indent=2,ensure_ascii=False)+'\n')
