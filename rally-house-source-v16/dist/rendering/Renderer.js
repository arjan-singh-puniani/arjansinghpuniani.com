import { foliageGeometry } from './FoliageGeometry.js';
import { Vec3, clamp, compose, hexToRgb, sunViewProjection } from './Math3D.js';
/** The academy footprint. The shadow frustum is fitted to this once, so texel density stays constant all day. */
export const SHADOW_CENTRE = new Vec3(-.4, 1.5, -1.0);
export const SHADOW_RADIUS = 17.0;
export const SHADOW_RESOLUTION = 2048;
export const LAMP_SHADOW_RESOLUTION = 1024;
const MATERIAL_ID = { matte: 0, wood: 1, fabric: 2, ceramic: 3, metal: 4, glass: 5, court: 6, skin: 7, hair: 8, leaf: 9, stone: 10, toon: 11, humanSkin: 12, groomedHair: 13, lip: 14, iris: 15, performanceKnit: 16, referenceSkin: 17 };
/** Opaque primitive copies share a draw; transparent/custom geometry keeps its original path. */
export function rigidBatches(meshes, depth = false) {
    const batches = [], groups = new Map();
    for (const m of meshes) {
        if (m.geometry || (m.alpha ?? 1) < .999 || m.overlay) {
            batches.push([m]);
            continue;
        }
        const key = JSON.stringify(depth ? [m.kind, !!m.doubleSided] : [m.kind, !!m.doubleSided, m.color, m.material ?? 'matte', m.alpha ?? 1, !!m.unlit, m.emission ?? 0]);
        let group = groups.get(key);
        if (!group) {
            group = [];
            groups.set(key, group);
            batches.push(group);
        }
        group.push(m);
    }
    return batches;
}
/** Shared lighting maths. One source of truth for both the rigid and skinned fragment shaders. */
const LIGHT_UNIFORMS = `
uniform vec4 u_expression;uniform float u_maskCoverage;uniform float u_brownIris;uniform vec3 u_irisCenters[2];uniform sampler2D u_albedo;uniform float u_textured;uniform float u_alphaCutoff;uniform int u_material;uniform vec3 u_color;uniform vec3 u_sun;uniform vec3 u_viewPos;uniform float u_ambient;uniform float u_alpha;uniform float u_unlit;uniform float u_emission;uniform float u_warmth;uniform float u_roughness;uniform float u_specular;uniform float u_softness;
uniform vec3 u_pointPos[8];uniform vec3 u_pointColor[8];uniform vec2 u_pointParams[8];
uniform mat4 u_lightVP;uniform highp sampler2DShadow u_shadowMap;uniform float u_shadowStrength;uniform float u_shadowTexel;
uniform mat4 u_lampVP;uniform highp sampler2DShadow u_lampShadow;uniform float u_lampStrength;uniform vec3 u_lampDir;uniform float u_lampTexel;
uniform vec3 u_sunColor;uniform vec3 u_skyColor;uniform vec3 u_bounceColor;`;
const LIGHT_BODY = `
float shadowFactor(vec3 world,vec3 N,float ndl){
  if(u_shadowStrength<=0.001) return 1.0;
  // Normal offset scales with grazing angle, which removes acne without visible peter-panning.
  float slope=clamp(1.0-ndl,0.0,1.0);
  vec3 offset=world+N*(u_shadowTexel*(1.1+slope*3.4));
  vec4 lp=u_lightVP*vec4(offset,1.0);
  vec3 proj=lp.xyz/lp.w*0.5+0.5;
  if(proj.x<0.0||proj.x>1.0||proj.y<0.0||proj.y>1.0||proj.z>1.0) return 1.0;
  float bias=0.0013+slope*0.0032;
  float lit=0.0;
  for(int y=-1;y<=1;y++){
    for(int x=-1;x<=1;x++){
      vec2 o=vec2(float(x),float(y))*1.35/float(${SHADOW_RESOLUTION});
      lit+=texture(u_shadowMap,vec3(proj.xy+o,proj.z-bias));
    }
  }
  lit/=9.0;
  // Fade the shadow out at the very edge of the map so the club border does not get a hard line.
  vec2 edge=abs(proj.xy-0.5)*2.0;
  float fade=1.0-smoothstep(0.86,1.0,max(edge.x,edge.y));
  return mix(1.0,mix(1.0,lit,fade),u_shadowStrength);
}


float lampFactor(vec3 world,vec3 N){
  if(u_lampStrength<=0.001) return 1.0;
  vec3 L=normalize(-u_lampDir);
  float ndl=max(dot(N,L),0.0);
  if(ndl<=0.02) return 1.0;
  float slope=clamp(1.0-ndl,0.0,1.0);
  vec3 offset=world+N*(u_lampTexel*(1.2+slope*3.2));
  vec4 lp=u_lampVP*vec4(offset,1.0);
  vec3 proj=lp.xyz/lp.w*0.5+0.5;
  if(proj.x<0.0||proj.x>1.0||proj.y<0.0||proj.y>1.0||proj.z>1.0) return 1.0;
  float bias=0.0015+slope*0.0035;
  float lit=0.0;
  for(int y=-1;y<=1;y++){
    for(int x=-1;x<=1;x++){
      vec2 o=vec2(float(x),float(y))*1.25/float(${LAMP_SHADOW_RESOLUTION});
      lit+=texture(u_lampShadow,vec3(proj.xy+o,proj.z-bias));
    }
  }
  lit/=9.0;
  vec2 edge=abs(proj.xy-0.5)*2.0;
  float fade=1.0-smoothstep(0.90,1.0,max(edge.x,edge.y));
  return mix(1.0,mix(1.0,lit,fade),u_lampStrength);
}

// Rest/local coordinates keep grain attached to furniture and to animated cloth.
// Filter periodic detail with screen derivatives to avoid sparkling on phones.
float filteredWave(float phase){return sin(phase)*(1.0-smoothstep(0.6,3.0,fwidth(phase)));}
vec3 surfaceColor(vec3 p){
  float variation=0.0;
  if(u_material==1){
    float grain=p.x*72.0+sin(p.z*4.0)*3.0+sin(p.y*3.0);
    variation=filteredWave(grain)*.034+filteredWave(grain*2.3)*.014;
  }else if(u_material==2){
    variation=filteredWave(p.x*420.0)*filteredWave(p.y*420.0)*.035;
  }else if(u_material==6){
    variation=filteredWave(p.x*195.0+sin(p.z*137.0))*.022;
  }else if(u_material==8){
    variation=filteredWave(p.y*95.0+p.x*11.0)*.065;
  }else if((u_material==12||u_material==17)){
    variation=filteredWave(dot(p,vec3(821.0,619.0,743.0))+2.7*sin(dot(p,vec3(379.0,521.0,433.0))))*.006;
  }else if(u_material==13&&u_textured<.5){
    // Authored textures already contain strand direction and contrast.
    float flow=p.x*840.0+p.z*300.0+sin(p.y*25.0)*12.0;
    variation=filteredWave(flow)*.09+filteredWave(flow*.47)*.035;
  }else if(u_material==14){
    variation=filteredWave(p.x*1700.0+sin(p.y*400.0))*.025;
  }else if(u_material==16){
    variation=filteredWave(p.y*620.0)*filteredWave(p.x*480.0+p.z*140.0)*.035;
  }else if(u_material==9){
    variation=sin(p.x*43.0+p.z*31.0)*.10;
  }else if(u_material==10){
    vec2 tile=p.xz/1.5;
    vec2 edge=min(fract(tile),1.0-fract(tile));
    vec2 aa=max(fwidth(tile),vec2(.001));
    float grout=1.0-min(smoothstep(.009-aa.x,.009+aa.x,edge.x),smoothstep(.009-aa.y,.009+aa.y,edge.y));
    variation=sin(dot(floor(tile),vec2(3.1,7.7)))*.025-grout*.12;
    variation+=filteredWave(p.x*110.0+sin(p.z*97.0))*.014;
  }else if(u_material==0){
    variation=filteredWave(p.x*77.0+sin(p.y*61.0+p.z*43.0))*.018;
  }
  vec3 pigment=pow(max(u_color,vec3(0.0)),vec3(2.2))*(1.0+variation);
  if((u_material==12||u_material==17)){
    // Face-local warm cheek/nose undertones; body bind coordinates are outside
    // this region. The pigment stays attached to the sculpt through motion.
    vec2 cheek=vec2((abs(p.x)-.073)/.031,(p.y+.032)/.029);
    float warmth=exp(-dot(cheek,cheek))*smoothstep(.045,.085,p.z);
    pigment*=mix(vec3(1.0),vec3(1.08,.86,.83),warmth*.38);
    if(u_material==17){
      // Small facial cavities are below the room shadow-map resolution; keep their shading face-local.
      vec2 orbit=vec2((abs(p.x)-.059)/.030,(p.y-.034)/.014);
      vec2 underEye=vec2((abs(p.x)-.060)/.031,(p.y+.001)/.010);
      vec2 wing=vec2((abs(p.x)-.025)/.012,(p.y+.061)/.009);
      vec2 philtrum=vec2(p.x/.012,(p.y+.078)/.011);
      float cavity=.16*exp(-dot(orbit,orbit))+.07*exp(-dot(underEye,underEye))+.10*exp(-dot(wing,wing))+.05*exp(-dot(philtrum,philtrum));
      float front=smoothstep(.045,.085,p.z);
      pigment*=1.0-cavity*front;
      float beard=(1.0-smoothstep(-.115,-.055,p.y))*smoothstep(-.18,-.15,p.y)*front;
      pigment*=mix(vec3(1.0),vec3(.83,.87,.91),beard*.38);
    }
  }else if(u_material==15&&u_textured<.5){
    vec2 eye=vec2((abs(p.x)-.048)/.0073,(p.y-.018)/.0073);
    float radius=clamp(length(eye),0.0,1.0),angle=dot(eye,eye)>.000001?atan(eye.y,eye.x):0.0;
    float fibres=filteredWave(angle*27.0+radius*9.0)*.08;
    pigment*=mix(vec3(1.28,1.05,.73),vec3(.36,.40,.43),smoothstep(.55,1.0,radius))*(1.0+fibres);
  }
  if(u_textured>.5){
    vec3 albedo=texture(u_albedo,v_uv).rgb;
    // shortcut: this authored atlas paints open sockets onto lids; replace with painted lid art when available.
    if(u_material==12&&p.y>2.05&&p.z>.12&&u_expression.z>.2){
      vec2 eye=vec2((v_uv.x-(v_uv.x<.5?.425:.573))/.050,(v_uv.y-.640)/.014);
      float lid=(1.0-smoothstep(.7,1.2,dot(eye,eye)))*smoothstep(.2,.9,u_expression.z);
      albedo=mix(albedo,texture(u_albedo,vec2(v_uv.x,.664)).rgb,lid);
    }
    pigment*=pow(albedo,vec3(2.2));
  }
  // Tint the licensed iris detail in place; the flag is reset per mesh so other characters keep their eyes.
  if(u_brownIris>.5&&u_material==15&&u_textured>.5){vec2 centre=u_irisCenters[p.x<0.0?0:1].xy;float iris=1.0-smoothstep(.0078,.0094,length(p.xy-centre));float light=max(pigment.r,max(pigment.g,pigment.b));pigment=mix(pigment,vec3(1.0,.26,.08)*light*.38,iris);}
  return pigment;
}
// Surface gradients use rest coordinates for stable detail and world-space
// derivatives for the correct normal under nonuniform skin deformation.
vec3 characterSurfaceNormal(vec3 N,vec3 world){
  float h=0.0;vec3 p=v_surface;
  if((u_material==12||u_material==17)){
    h=.000018*filteredWave(dot(p,vec3(1243.0,1399.0,1583.0))+3.0*sin(dot(p,vec3(733.0,617.0,911.0))));
  }else if(u_material==13&&u_textured<.5){
    h=.00007*filteredWave(p.x*840.0+p.z*300.0+sin(p.y*25.0)*12.0);
  }else return N;
  vec3 dx=dFdx(world),dy=dFdy(world),r1=cross(dy,N),r2=cross(N,dx);
  float det=dot(dx,r1);if(abs(det)<.0000000001)return N;
  return normalize(abs(det)*N-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));
}
float skinSpecular(vec3 N,vec3 L,vec3 V){
  float nl=max(dot(N,L),0.0),nv=max(dot(N,V),.001);
  if(nl<=0.0)return 0.0;
  vec3 halfVector=L+V;if(dot(halfVector,halfVector)<.000001)return 0.0;
  vec3 H=normalize(halfVector);float nh=max(dot(N,H),0.0),lh=max(dot(L,H),0.0);
  float a=u_roughness*u_roughness,a2=a*a,d=nh*nh*(a2-1.0)+1.0;
  float distribution=a2/(3.14159265*d*d);
  float visibility=.5/max(nl*sqrt(nv*nv*(1.0-a2)+a2)+nv*sqrt(nl*nl*(1.0-a2)+a2),.0001);
  float fresnel=u_specular+(1.0-u_specular)*pow(1.0-lh,5.0);
  return min(3.0,distribution*visibility*fresnel*nl);
}
vec3 shade(vec3 N,vec3 world){
  N=characterSurfaceNormal(N,world);
  vec3 base=surfaceColor(v_surface);
  vec3 L=normalize(-u_sun);vec3 V=normalize(u_viewPos-world);
  float ndl=max(dot(N,L),0.0);
  float wrap=clamp((dot(N,L)+0.16)/1.16,0.0,1.0);
  float hemi=N.y*0.5+0.5;
  float shadow=shadowFactor(world,N,ndl);

  // Authored cartoon colours keep their reference palette. A restrained
  // cel band reveals curvature; both rigid and skinned paths use this branch.
  if(u_material==11){
    if(u_unlit>0.5)return u_color;
    float band=mix(0.91,1.0,smoothstep(0.08,0.55,wrap));
    return u_color*band*mix(0.96,1.0,shadow);
  }

  // Ambient: sky above, warm bounce below. This is what gives the model its soft modelled look.
  vec3 ambient=u_ambient*mix(u_bounceColor,u_skyColor,hemi);
  // Direct sun, occluded by the shadow map.
  vec3 direct=u_sunColor*wrap*0.62*shadow;
  if((u_material==12||u_material==17)){ambient*=.88;direct*=1.18;}
  // Very soft sky-side rim so silhouettes separate from the background.
  float rim=pow(1.0-max(dot(N,V),0.0),3.2)*0.055;
  // Contact darkening near the floor keeps small props anchored.
  float ground=0.86+0.14*smoothstep(0.02,1.35,world.y);

  vec3 H=normalize(L+V);
  float glossExp=mix(72.0,9.0,clamp(u_roughness,0.0,1.0));
  float spec=pow(max(dot(N,H),0.0),glossExp)*u_specular*(0.18+ndl*0.82)*shadow;
  if((u_material==12||u_material==17)){
    // View-dependent dielectric reflection replaces the painted-looking broad gloss.
    spec=skinSpecular(N,L,V)*shadow;
  }else if(u_material==13){
    // Keep the authored strand highlights readable under the room lights.
    spec+=pow(1.0-abs(dot(N,V)),2.5)*pow(max(dot(N,H),0.0),5.0)*.035*shadow;
  }
  float velvet=pow(1.0-max(dot(N,V),0.0),2.0)*u_softness*0.055;
  vec3 local=vec3(0.0);
  vec3 localSpec=vec3(0.0);
  float lampOcc=lampFactor(world,N);
  for(int i=0;i<8;i++){
    float intensity=u_pointParams[i].x;float radius=max(.001,u_pointParams[i].y);
    if(intensity>0.0){
      vec3 D=u_pointPos[i]-world;float dist=length(D);
      float att=pow(clamp(1.0-dist/radius,0.0,1.0),2.0);
      vec3 localL=normalize(D);
      float nl=max(dot(N,localL),0.0);
      float occ=(i==0)?lampOcc:mix(1.0,lampOcc,0.55);
      local+=u_pointColor[i]*intensity*att*(0.24+nl*0.76)*occ;
      // Practical lights should reveal what objects are made from. A tiny local
      // specular response lets glazed cups, metal, glass and satin wood catch
      // warm highlights without turning the whole room glossy.
      vec3 localH=normalize(localL+V);
      float localGloss=mix(58.0,8.0,clamp(u_roughness,0.0,1.0));
      float ls=pow(max(dot(N,localH),0.0),localGloss)*u_specular*att*intensity*.20*occ;
      if(u_material==12||u_material==17)ls=skinSpecular(N,localL,V)*att*intensity*.20*occ;
      localSpec+=u_pointColor[i]*ls;
    }
  }
  vec3 warmTint=mix(vec3(1.0),vec3(1.06,0.985,0.905),clamp(u_warmth,0.0,1.0));
  vec3 c=base*warmTint*((ambient+direct)*ground)+base*local+localSpec+u_sunColor*rim+u_sunColor*spec+base*velvet;
  if((u_material==12||u_material==17)){
    // Soft wrap is an artistic thin-surface approximation, not a skin volume
    // simulation. It is deliberately small and follows the actual lights.
    float back=pow(max(dot(-L,V),0.0),3.0)*(1.0-ndl)*shadow;
    c+=base*vec3(1.0,.43,.28)*back*.055;
  }
  if(u_material==15&&u_textured>.5){
    // shortcut: one sky lobe; use local reflection probes for room-specific eye highlights.
    vec3 reflection=reflect(-V,N);float window=pow(max(dot(reflection,normalize(vec3(-.45,.65,1.0))),0.0),96.0);
    c+=u_skyColor*window*u_ambient*.75;
  }
  c=mix(c,base,u_unlit)+base*u_emission;
  // Linear-light shading and a filmic highlight roll-off preserve wood/skin colour.
  c=max(c,vec3(0.0))*.78;
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.0,1.0);
  c=pow(c,vec3(1.0/2.2));
  return c;
}`;
export class Renderer {
    canvas;
    gl;
    staticData = new WeakMap();
    lightPositions = new Float32Array(24);
    lightColors = new Float32Array(24);
    lightParams = new Float32Array(16);
    program;
    skinProgram;
    depthProgram;
    depthSkinProgram;
    geos = new Map();
    skinGeos = new Map();
    albedos = new WeakMap();
    // Shared pose arrays are immutable within a frame; each shader owns its uniforms.
    skinBones = null;
    shadowBones = null;
    instanceBuffer;
    instanceOffsets = new Map();
    frameModels = new Map();
    shadowFB;
    shadowTex;
    lampFB;
    lampTex;
    lampStaticFB;
    lampStaticMeshes = [];
    lampStaticVP = null;
    shadowEnabled = true;
    lampShadowEnabled = true;
    u = {};
    su = {};
    du = {};
    dsu = {};
    alphaCoverage = false;
    renderScale = 1;
    drawCalls = 0;
    triangles = 0;
    shadowCasters = 0;
    instancedDraws = 0;
    constructor(canvas) {
        this.canvas = canvas;
        const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', premultipliedAlpha: false });
        if (!gl)
            throw new Error('WebGL2 is unavailable.');
        this.gl = gl;
        this.instanceBuffer = gl.createBuffer();
        this.alphaCoverage = gl.getParameter(gl.SAMPLES) > 1;
        this.program = this.link(this.rigidVS(false), this.litFS());
        this.skinProgram = this.link(this.skinVS(false), this.litFS());
        this.depthProgram = this.link(this.rigidVS(true), this.depthFS());
        this.depthSkinProgram = this.link(this.skinVS(true), this.depthFS());
        const litNames = ['u_instanced', 'u_maskCoverage', 'u_brownIris', 'u_irisCenters[0]', 'u_textured', 'u_alphaCutoff', 'u_albedo', 'u_model', 'u_vp', 'u_material', 'u_color', 'u_sun', 'u_ambient', 'u_alpha', 'u_unlit', 'u_emission', 'u_viewPos', 'u_warmth', 'u_roughness', 'u_specular', 'u_softness', 'u_pointPos[0]', 'u_pointColor[0]', 'u_pointParams[0]', 'u_lightVP', 'u_shadowMap', 'u_shadowStrength', 'u_shadowTexel', 'u_lampVP', 'u_lampShadow', 'u_lampStrength', 'u_lampDir', 'u_lampTexel', 'u_sunColor', 'u_skyColor', 'u_bounceColor'];
        const grab = (p, names, required) => {
            const map = {};
            for (const n of names) {
                const loc = gl.getUniformLocation(p, n);
                if (loc)
                    map[n.replace('[0]', '')] = loc;
                else if (required.includes(n))
                    throw new Error(`Missing uniform ${n}`);
            }
            return map;
        };
        // u_model/u_vp/u_color must exist; the rest are allowed to be optimised away.
        this.u = grab(this.program, litNames, ['u_model', 'u_vp', 'u_color']);
        this.su = grab(this.skinProgram, [...litNames, 'u_bones[0]', 'u_expression', 'u_handGrip', 'u_eyeYaw', 'u_eyeCenters[0]', 'u_skirt', 'u_skirtPelvis', 'u_skirtHips[0]', 'u_skirtKnees[0]'], ['u_model', 'u_vp', 'u_color', 'u_bones[0]']);
        this.du = grab(this.depthProgram, ['u_instanced', 'u_model', 'u_lightVP', 'u_albedo', 'u_textured', 'u_alphaCutoff'], ['u_model', 'u_lightVP']);
        this.dsu = grab(this.depthSkinProgram, ['u_model', 'u_lightVP', 'u_bones[0]', 'u_expression', 'u_handGrip', 'u_eyeYaw', 'u_eyeCenters[0]', 'u_skirt', 'u_skirtPelvis', 'u_skirtHips[0]', 'u_skirtKnees[0]', 'u_albedo', 'u_textured', 'u_alphaCutoff'], ['u_model', 'u_lightVP', 'u_bones[0]']);
        const foliage = foliageGeometry();
        this.geos.set('foliage', this.upload({ p: [...foliage.positions], n: [...foliage.normals] }));
        this.geos.set('box', this.upload(this.boxGeometry()));
        this.geos.set('roundBox', this.upload(this.roundedBoxGeometry(4, .095)));
        this.geos.set('sphere', this.upload(this.sphereGeometry(14, 20)));
        this.geos.set('cylinder', this.upload(this.cylinderGeometry(20, 1, 1)));
        this.geos.set('cone', this.upload(this.cylinderGeometry(20, 0.04, 1)));
        this.geos.set('torus', this.upload(this.torusGeometry(28, 10, .37, .075)));
        const [fb, tex] = this.makeShadowTarget(SHADOW_RESOLUTION);
        this.shadowFB = fb;
        this.shadowTex = tex;
        const [lfb, ltex] = this.makeShadowTarget(LAMP_SHADOW_RESOLUTION);
        this.lampFB = lfb;
        this.lampTex = ltex;
        const [staticFB, staticTex, cacheReady] = this.makeShadowTarget(LAMP_SHADOW_RESOLUTION, false);
        this.lampStaticFB = cacheReady ? staticFB : null;
        if (!cacheReady) {
            gl.deleteFramebuffer(staticFB);
            gl.deleteTexture(staticTex);
        }
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    makeShadowTarget(res, required = true) {
        const gl = this.gl;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, res, res, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
        // Comparison sampling gives free hardware bilinear PCF on top of the 3x3 tap loop.
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
        const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (status !== gl.FRAMEBUFFER_COMPLETE && required) {
            this.shadowEnabled = false;
            console.warn('Rally House: shadow map unavailable, falling back to ambient-only lighting.');
        }
        return [fb, tex, status === gl.FRAMEBUFFER_COMPLETE];
    }
    startupScale() {
        // Large Retina views start at the measured steady-state budget, avoiding visible buffer reallocations on arrival.
        const dpr = Math.min(1.65, devicePixelRatio || 1), pixels = this.canvas.clientWidth * this.canvas.clientHeight * dpr * dpr;
        return Math.max(.64, Math.min(dpr > 1.25 ? .76 : 1, Math.sqrt(1900000 / Math.max(1, pixels))));
    }
    resize() { const dpr = Math.min(1.65, devicePixelRatio || 1) * this.renderScale, w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr)); if (this.canvas.width !== w)
        this.canvas.width = w; if (this.canvas.height !== h)
        this.canvas.height = h; this.gl.viewport(0, 0, w, h); return this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight); }
    /** Thin floor decals and glass must not cast, or the court fills with acne. */
    casts(it) {
        if (it.noShadow || it.unlit)
            return false;
        if ((it.alpha ?? 1) < .92)
            return false;
        if (!('skin' in it)) {
            const flat = it.scale.y <= .09 && it.position.y < .55;
            if (flat)
                return false;
        }
        return true;
    }
    render(items, viewProjection, lighting, viewPosition) {
        const gl = this.gl;
        this.drawCalls = 0;
        this.triangles = 0;
        this.shadowCasters = 0;
        this.instancedDraws = 0;
        this.skinBones = null;
        this.shadowBones = null;
        this.frameModels.clear();
        const meshes = [], skins = [], overlays = [];
        for (const it of items) {
            if ('skin' in it)
                skins.push(it);
            else if (it.overlay)
                overlays.push(it);
            else
                meshes.push(it);
        }
        const lightVP = sunViewProjection(lighting.sunDir, SHADOW_CENTRE, SHADOW_RADIUS, SHADOW_RESOLUTION);
        const strength = this.shadowEnabled ? (lighting.shadowStrength ?? 1) : 0;
        const lamp = lighting.castingLight;
        const lampStrength = (this.shadowEnabled && this.lampShadowEnabled && lamp) ? lamp.strength : 0;
        const lampVP = lamp ? sunViewProjection(lamp.direction, lamp.centre, lamp.radius, LAMP_SHADOW_RESOLUTION) : lightVP;
        if (strength > 0.001)
            this.shadowPass(meshes, skins, lightVP, this.shadowFB, SHADOW_RESOLUTION);
        if (lampStrength > 0.001)
            this.shadowPass(meshes, skins, lampVP, this.lampFB, LAMP_SHADOW_RESOLUTION);
        const canvasW = this.canvas.width, canvasH = this.canvas.height;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvasW, canvasH);
        gl.clearColor(...lighting.background);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const opaque = [], trans = [];
        for (const m of meshes)
            ((m.alpha ?? 1) >= .999 ? opaque : trans).push(m);
        trans.sort((a, b) => { const da = (a.position.x - viewPosition.x) ** 2 + (a.position.y - viewPosition.y) ** 2 + (a.position.z - viewPosition.z) ** 2, db = (b.position.x - viewPosition.x) ** 2 + (b.position.y - viewPosition.y) ** 2 + (b.position.z - viewPosition.z) ** 2; return db - da; });
        const skinOpaque = skins.filter(s => (s.alpha ?? 1) >= .999), skinTrans = skins.filter(s => (s.alpha ?? 1) < .999);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.lampTex);
        gl.activeTexture(gl.TEXTURE0);
        this.setupProgram(this.program, this.u, viewProjection, lighting, viewPosition, lightVP, strength, lampVP, lampStrength);
        const opaqueGroups = rigidBatches(opaque);
        this.prepareInstances(opaqueGroups);
        gl.depthMask(true);
        for (const group of opaqueGroups)
            this.drawMesh(group[0], group);
        this.setupProgram(this.skinProgram, this.su, viewProjection, lighting, viewPosition, lightVP, strength, lampVP, lampStrength);
        for (const sk of skinOpaque)
            this.drawSkin(sk);
        gl.depthMask(false);
        this.setupProgram(this.program, this.u, viewProjection, lighting, viewPosition, lightVP, strength, lampVP, lampStrength);
        for (const m of trans)
            this.drawMesh(m);
        this.setupProgram(this.skinProgram, this.su, viewProjection, lighting, viewPosition, lightVP, strength, lampVP, lampStrength);
        for (const sk of skinTrans)
            this.drawSkin(sk);
        // Annotation depth is presentation only: world geometry and captured joints stay untouched.
        if (overlays.length) {
            gl.disable(gl.DEPTH_TEST);
            this.setupProgram(this.program, this.u, viewProjection, lighting, viewPosition, lightVP, strength, lampVP, lampStrength);
            for (const m of overlays)
                this.drawMesh(m);
            gl.enable(gl.DEPTH_TEST);
        }
        gl.depthMask(true);
    }
    /** World architecture is immutable after construction. Reuse its CPU data in all three passes. */
    cacheStatic(meshes) {
        this.lampStaticVP = null;
        for (const m of meshes)
            this.staticData.set(m, { model: compose(m.position, m.rotation ?? new Vec3(), m.scale), color: hexToRgb(m.color), material: this.materialParams(m.material) });
    }
    model(item) {
        const cached = ('skin' in item ? undefined : this.staticData.get(item)?.model) ?? this.frameModels.get(item);
        if (cached)
            return cached;
        // Mesh transforms are immutable during a frame; both shadow passes and color use the same matrix.
        const matrix = compose(item.position, item.rotation ?? new Vec3(), item.scale ?? new Vec3(1, 1, 1));
        this.frameModels.set(item, matrix);
        return matrix;
    }
    shadowPass(meshes, skins, lightVP, fb, res) {
        const gl = this.gl;
        if (fb === this.lampFB && this.lampStaticFB) {
            const fixed = meshes.filter(m => this.staticData.has(m) && this.casts(m));
            const valid = this.lampStaticVP && lightVP.every((v, i) => v === this.lampStaticVP[i]) && fixed.length === this.lampStaticMeshes.length && fixed.every((m, i) => m === this.lampStaticMeshes[i]);
            if (!valid) {
                const casters = this.shadowCasters;
                this.shadowPass(fixed, [], lightVP, this.lampStaticFB, res);
                this.shadowCasters = casters;
                this.lampStaticMeshes = fixed;
                this.lampStaticVP = lightVP.slice();
            }
            // The fixed lamp and immutable architecture share exact depth. Actors, moved props
            // and camera-dependent cutaways still redraw every frame over that depth.
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.lampStaticFB);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
            gl.blitFramebuffer(0, 0, res, res, 0, 0, res, res, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
            this.shadowCasters += fixed.length;
            meshes = meshes.filter(m => !this.staticData.has(m));
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        }
        else {
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.clear(gl.DEPTH_BUFFER_BIT);
        }
        gl.viewport(0, 0, res, res);
        gl.colorMask(false, false, false, false);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.6, 3.0);
        gl.useProgram(this.depthProgram);
        gl.uniform1f(this.du['u_textured'], 0);
        gl.uniform1i(this.du['u_albedo'], 2);
        gl.uniformMatrix4fv(this.du['u_lightVP'], false, lightVP);
        const groups = rigidBatches(meshes.filter(m => this.casts(m)), true);
        this.prepareInstances(groups);
        for (const group of groups) {
            const m = group[0], g = m.geometry ? this.skinGeometry(m.geometry) : this.geos.get(m.kind);
            if (m.doubleSided)
                gl.disable(gl.CULL_FACE);
            this.drawRigidGeometry(g, m, this.du, group);
            if (m.doubleSided)
                gl.enable(gl.CULL_FACE);
            this.shadowCasters += group.length;
        }
        gl.useProgram(this.depthSkinProgram);
        gl.uniformMatrix4fv(this.dsu['u_lightVP'], false, lightVP);
        for (const s of skins) {
            if (!this.casts(s))
                continue;
            const g = this.skinGeometry(s.skin);
            this.bindSurface(s, this.dsu);
            gl.uniformMatrix4fv(this.dsu['u_model'], false, this.model(s));
            if (this.shadowBones !== s.boneMatrices) {
                gl.uniformMatrix4fv(this.dsu['u_bones'], false, s.boneMatrices);
                this.shadowBones = s.boneMatrices;
            }
            gl.bindVertexArray(g.vao);
            gl.drawArrays(gl.TRIANGLES, 0, g.count);
            this.shadowCasters++;
        }
        gl.enable(gl.CULL_FACE);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(0, 0);
        gl.colorMask(true, true, true, true);
    }
    setupProgram(program, u, vp, lighting, viewPosition, lightVP, strength, lampVP, lampStrength) {
        const gl = this.gl;
        gl.useProgram(program);
        gl.enable(gl.CULL_FACE);
        const pls = lighting.pointLights ?? [], pos = this.lightPositions, col = this.lightColors, par = this.lightParams;
        pos.fill(0);
        col.fill(0);
        par.fill(0);
        for (let i = 0; i < 8; i++) {
            const l = pls[i];
            if (l) {
                pos.set([l.position.x, l.position.y, l.position.z], i * 3);
                col.set(l.color, i * 3);
                par.set([l.intensity, l.radius], i * 2);
            }
        }
        const set = (n, fn) => { const loc = u[n]; if (loc)
            fn(loc); };
        set('u_vp', l => gl.uniformMatrix4fv(l, false, vp));
        set('u_sun', l => gl.uniform3f(l, lighting.sunDir.x, lighting.sunDir.y, lighting.sunDir.z));
        set('u_ambient', l => gl.uniform1f(l, lighting.ambient));
        set('u_viewPos', l => gl.uniform3f(l, viewPosition.x, viewPosition.y, viewPosition.z));
        set('u_warmth', l => gl.uniform1f(l, lighting.warmth ?? 0));
        set('u_pointPos', l => gl.uniform3fv(l, pos));
        set('u_pointColor', l => gl.uniform3fv(l, col));
        set('u_pointParams', l => gl.uniform2fv(l, par));
        set('u_lightVP', l => gl.uniformMatrix4fv(l, false, lightVP));
        set('u_albedo', l => gl.uniform1i(l, 2));
        set('u_shadowMap', l => gl.uniform1i(l, 0));
        set('u_shadowStrength', l => gl.uniform1f(l, strength));
        set('u_shadowTexel', l => gl.uniform1f(l, (SHADOW_RADIUS * 2) / SHADOW_RESOLUTION));
        const lamp = lighting.castingLight;
        set('u_lampVP', l => gl.uniformMatrix4fv(l, false, lampVP));
        set('u_lampShadow', l => gl.uniform1i(l, 1));
        set('u_lampStrength', l => gl.uniform1f(l, lampStrength));
        set('u_lampDir', l => { const dir = lamp?.direction ?? lighting.sunDir; gl.uniform3f(l, dir.x, dir.y, dir.z); });
        set('u_lampTexel', l => gl.uniform1f(l, (((lamp?.radius ?? SHADOW_RADIUS) * 2)) / LAMP_SHADOW_RESOLUTION));
        set('u_sunColor', l => gl.uniform3fv(l, lighting.sunColor ?? [1.0, .96, .89]));
        set('u_skyColor', l => gl.uniform3fv(l, lighting.skyColor ?? [.90, .94, 1.0]));
        set('u_bounceColor', l => gl.uniform3fv(l, lighting.bounceColor ?? [.82, .77, .70]));
    }
    materialId(kind) { return MATERIAL_ID[kind ?? 'matte']; }
    materialParams(kind) {
        switch (kind) {
            case 'stone': return { roughness: .92, specular: .020, softness: .02 };
            case 'wood': return { roughness: .58, specular: .090, softness: .040 };
            case 'fabric': return { roughness: .96, specular: .012, softness: .52 };
            case 'ceramic': return { roughness: .22, specular: .215, softness: .020 };
            case 'metal': return { roughness: .20, specular: .285, softness: 0 };
            case 'glass': return { roughness: .075, specular: .36, softness: 0 };
            case 'court': return { roughness: .84, specular: .026, softness: .035 };
            case 'skin': return { roughness: .68, specular: .040, softness: .30 };
            case 'hair': return { roughness: .72, specular: .028, softness: .14 };
            case 'referenceSkin':
            case 'humanSkin': return { roughness: .43, specular: .028, softness: .27 };
            case 'groomedHair': return { roughness: .52, specular: .065, softness: .10 };
            case 'lip': return { roughness: .28, specular: .19, softness: .16 };
            case 'iris': return { roughness: .18, specular: .18, softness: .02 };
            case 'performanceKnit': return { roughness: .78, specular: .052, softness: .20 };
            case 'leaf': return { roughness: .67, specular: .052, softness: .18 };
            default: return { roughness: .82, specular: .028, softness: .04 };
        }
    }
    drawMesh(m, group) { const gl = this.gl, g = m.geometry ? this.skinGeometry(m.geometry) : this.geos.get(m.kind); const cached = this.staticData.get(m), c = cached?.color ?? hexToRgb(m.color), mp = cached?.material ?? this.materialParams(m.material); gl.uniform1i(this.u['u_material'], this.materialId(m.material)); gl.uniform3f(this.u['u_color'], c[0], c[1], c[2]); gl.uniform1f(this.u['u_alpha'], m.alpha ?? 1); gl.uniform1f(this.u['u_unlit'], m.unlit ? 1 : 0); gl.uniform1f(this.u['u_emission'], m.emission ?? 0); gl.uniform1f(this.u['u_roughness'], mp.roughness); gl.uniform1f(this.u['u_specular'], mp.specular); gl.uniform1f(this.u['u_softness'], mp.softness); if (m.doubleSided)
        gl.disable(gl.CULL_FACE);
    else
        gl.enable(gl.CULL_FACE); this.drawRigidGeometry(g, m, this.u, group); this.drawCalls++; this.triangles += g.count / 3 * (group?.length ?? 1); }
    prepareInstances(groups) {
        this.instanceOffsets.clear();
        let count = 0;
        for (const group of groups)
            if (group.length > 1) {
                this.instanceOffsets.set(group, count * 64);
                count += group.length;
            }
        if (!count)
            return;
        const matrices = new Float32Array(count * 16);
        let offset = 0;
        for (const group of groups)
            if (group.length > 1)
                for (const item of group) {
                    matrices.set(this.model(item), offset);
                    offset += 16;
                }
        // One upload per pass avoids a driver synchronization for every small batch.
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, matrices, gl.STREAM_DRAW);
    }
    drawRigidGeometry(g, m, u, group) {
        const gl = this.gl;
        gl.bindVertexArray(g.vao);
        const instanced = !!group && group.length > 1;
        gl.uniform1i(u['u_instanced'], instanced ? 1 : 0);
        if (instanced) {
            gl.bindBuffer(gl.ARRAY_BUFFER, this.instanceBuffer);
            const offset = this.instanceOffsets.get(group);
            for (let column = 0; column < 4; column++) {
                const loc = 2 + column;
                gl.enableVertexAttribArray(loc);
                gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, offset + column * 16);
                gl.vertexAttribDivisor(loc, 1);
            }
            gl.drawArraysInstanced(gl.TRIANGLES, 0, g.count, group.length);
            this.instancedDraws++;
            // Leave each shared VAO valid for ordinary draws and geometry inspection too.
            for (let column = 0; column < 4; column++) {
                gl.disableVertexAttribArray(2 + column);
                gl.vertexAttribDivisor(2 + column, 0);
            }
        }
        else {
            gl.uniformMatrix4fv(u['u_model'], false, this.model(m));
            gl.drawArrays(gl.TRIANGLES, 0, g.count);
        }
    }
    drawSkin(m) {
        const gl = this.gl, g = this.skinGeometry(m.skin);
        gl.uniformMatrix4fv(this.su['u_model'], false, this.model(m));
        if (this.skinBones !== m.boneMatrices) {
            gl.uniformMatrix4fv(this.su['u_bones'], false, m.boneMatrices);
            this.skinBones = m.boneMatrices;
        }
        this.bindSurface(m, this.su);
        const c = hexToRgb(m.color), mp = this.materialParams(m.material);
        gl.uniform1i(this.su['u_material'], this.materialId(m.material));
        gl.uniform3f(this.su['u_color'], c[0], c[1], c[2]);
        gl.uniform1f(this.su['u_alpha'], m.alpha ?? 1);
        gl.uniform1f(this.su['u_unlit'], m.unlit ? 1 : 0);
        gl.uniform1f(this.su['u_emission'], 0);
        gl.uniform1f(this.su['u_roughness'], mp.roughness);
        gl.uniform1f(this.su['u_specular'], mp.specular);
        gl.uniform1f(this.su['u_softness'], mp.softness);
        const coverage = this.alphaCoverage && (m.alphaCutoff ?? 0) > 0 && (m.alpha ?? 1) >= .999;
        gl.uniform1f(this.su['u_maskCoverage'], coverage ? 1 : 0);
        // Coverage smooths cutout strands without blending their color twice or changing transparent gestures.
        if (coverage) {
            gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            gl.disable(gl.BLEND);
        }
        gl.bindVertexArray(g.vao);
        gl.drawArrays(gl.TRIANGLES, 0, g.count);
        if (coverage) {
            gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            gl.enable(gl.BLEND);
        }
        this.drawCalls++;
        this.triangles += g.count / 3;
    }
    bindSurface(m, u) {
        // shortcut: bounds approximate cloth contact; use authored or simulated cloth when folds need independent motion.
        const gl = this.gl;
        if (u['u_brownIris'])
            gl.uniform1f(u['u_brownIris'], m.brownIris && m.eyeCenters ? 1 : 0);
        if (u['u_irisCenters'] && m.brownIris && m.eyeCenters)
            gl.uniform3fv(u['u_irisCenters'], m.eyeCenters);
        if (u['u_skirt']) {
            const pose = m.skirt ? m.rig?.pose : undefined;
            gl.uniform1f(u['u_skirt'], pose ? 1 : 0);
            if (pose) {
                gl.uniform3f(u['u_skirtPelvis'], pose.pelvis.x, pose.pelvis.y, pose.pelvis.z);
                gl.uniform4fv(u['u_skirtHips'], new Float32Array([pose.thighL.x, pose.thighL.y, pose.thighL.z, .18, pose.thighR.x, pose.thighR.y, pose.thighR.z, .18]));
                gl.uniform4fv(u['u_skirtKnees'], new Float32Array([pose.shinL.x, pose.shinL.y, pose.shinL.z, .145, pose.shinR.x, pose.shinR.y, pose.shinR.z, .145]));
            }
        }
        if (u['u_eyeYaw'])
            gl.uniform1f(u['u_eyeYaw'], m.eyeCenters ? m.eyeYaw ?? 0 : 0);
        if (u['u_eyeCenters'] && m.eyeCenters)
            gl.uniform3fv(u['u_eyeCenters'], m.eyeCenters);
        if (u['u_expression'])
            gl.uniform4fv(u['u_expression'], m.expression ?? [0, 0, 0, 0]);
        if (u['u_handGrip'])
            gl.uniform2fv(u['u_handGrip'], m.handGrip ?? [0, 0]);
        gl.uniform1i(u['u_albedo'], 2);
        gl.uniform1f(u['u_textured'], m.diffuse ? 1 : 0);
        gl.uniform1f(u['u_alphaCutoff'], m.alphaCutoff ?? 0);
        if (m.diffuse) {
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D, this.albedo(m.diffuse));
            gl.activeTexture(gl.TEXTURE0);
        }
        if (m.doubleSided)
            gl.disable(gl.CULL_FACE);
        else
            gl.enable(gl.CULL_FACE);
    }
    albedo(image) {
        const hit = this.albedos.get(image);
        if (hit)
            return hit;
        if (!image.complete || !image.naturalWidth)
            throw new Error('Character texture is not decoded');
        const gl = this.gl, texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.albedos.set(image, texture);
        return texture;
    }
    skinGeometry(data) { const hit = this.skinGeos.get(data.id); if (hit)
        return hit; const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const put = (loc, arr, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); }; put(0, data.positions, 3); put(1, data.normals, 3); put(2, data.boneIndices, 4); put(3, data.boneWeights, 4); if (data.uvs) {
        if (data.uvs.length !== data.positions.length / 3 * 2 || !data.uvs.every(Number.isFinite))
            throw new Error('Invalid skinned UV coordinates');
        put(4, data.uvs, 2);
    } if (data.morphs) {
        if (data.morphs.length !== 5)
            throw Error('Unsupported character expressions');
        data.morphs.forEach((delta, i) => { if (delta.length !== data.positions.length || !delta.every(Number.isFinite))
            throw Error('Invalid character expression'); put(5 + i, delta, 3); });
    } if (data.morphNormals) {
        if (data.morphNormals.length !== 5)
            throw Error('Unsupported normal expressions');
        data.morphNormals.forEach((delta, i) => { if (delta.length !== data.positions.length || !delta.every(Number.isFinite))
            throw Error('Invalid expression normals'); put(10 + i, delta, 3); });
    } gl.bindVertexArray(null); const geo = { vao, count: data.positions.length / 3 }; this.skinGeos.set(data.id, geo); return geo; }
    rigidVS(depthOnly) {
        return `#version 300 es
    precision highp float;layout(location=0) in vec3 a_position;layout(location=1) in vec3 a_normal;layout(location=2) in mat4 a_instance;
    uniform int u_instanced;uniform mat4 u_model;uniform mat4 ${depthOnly ? 'u_lightVP' : 'u_vp'};
    out vec2 v_uv;${depthOnly ? '' : 'out vec3 v_normal;out vec3 v_world;out vec3 v_surface;'}
    void main(){mat4 model=u_instanced==1?a_instance:u_model;vec4 wp=model*vec4(a_position,1.0);
    v_uv=vec2(0.0);${depthOnly ? '' : 'v_world=wp.xyz;mat3 basis=mat3(model);vec3 axisScale=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));v_normal=normalize(basis*(a_normal/max(axisScale,vec3(.000001))));v_surface=a_position*sqrt(axisScale);'}
    gl_Position=${depthOnly ? 'u_lightVP' : 'u_vp'}*wp;}`;
    }
    skinVS(depthOnly) {
        return `#version 300 es
    precision highp float;layout(location=0) in vec3 a_position;layout(location=1) in vec3 a_normal;layout(location=2) in vec4 a_bones;layout(location=3) in vec4 a_weights;layout(location=4) in vec2 a_uv;layout(location=5) in vec3 a_smile;layout(location=6) in vec3 a_mouth;layout(location=7) in vec3 a_blink;layout(location=8) in vec3 a_brow;layout(location=9) in vec3 a_grip;layout(location=10) in vec3 a_smileNormal;layout(location=11) in vec3 a_mouthNormal;layout(location=12) in vec3 a_blinkNormal;layout(location=13) in vec3 a_browNormal;layout(location=14) in vec3 a_gripNormal;
    uniform mat4 u_model;uniform mat4 ${depthOnly ? 'u_lightVP' : 'u_vp'};uniform mat4 u_bones[19];uniform vec4 u_expression;uniform vec2 u_handGrip;uniform float u_eyeYaw;uniform vec3 u_eyeCenters[2];uniform float u_skirt;uniform vec3 u_skirtPelvis;uniform vec4 u_skirtHips[2];uniform vec4 u_skirtKnees[2];
    out vec2 v_uv;${depthOnly ? '' : 'out vec3 v_normal;out vec3 v_world;out vec3 v_surface;'}
    mat4 skin(){ivec4 b=ivec4(a_bones+.5);return u_bones[b.x]*a_weights.x+u_bones[b.y]*a_weights.y+u_bones[b.z]*a_weights.z+u_bones[b.w]*a_weights.w;}
    void main(){mat4 S=skin();float grip=a_position.x<0.0?u_handGrip.x:u_handGrip.y;vec3 normal=normalize(a_normal+a_smileNormal*u_expression.x+a_mouthNormal*u_expression.y+a_blinkNormal*u_expression.z+a_browNormal*u_expression.w+a_gripNormal*grip);vec3 posed=a_position+a_smile*u_expression.x+a_mouth*u_expression.y+a_blink*u_expression.z+a_brow*u_expression.w+a_grip*grip;if(abs(u_eyeYaw)>.00001){float c=cos(u_eyeYaw),s=sin(u_eyeYaw);mat3 turn=mat3(c,0,-s,0,1,0,s,0,c);vec3 centre=u_eyeCenters[a_position.x<0.0?0:1];posed=centre+turn*(posed-centre);normal=turn*normal;}vec3 skinned=(S*vec4(posed,1.0)).xyz;
    // Preserve front-panel depth order before the radial safety correction can fold it.
    if(u_skirt>.5){
      vec3 right=normalize((u_skirtHips[1].xyz-u_skirtHips[0].xyz)*vec3(1,0,1)),forward=cross(right,vec3(0,1,0));
      vec3 direction=normalize(mix(forward,vec3(0,1,0),u_expression.x));
      float drape=max(u_expression.x,smoothstep(0.0,.3,u_expression.y)),front=smoothstep(-.01,.08,a_position.z)*drape,z=dot(skinned-u_skirtPelvis,direction),height=-1000.0;
      vec3 origin=skinned-direction*z;
      // Cover the panel beyond the thigh silhouette so it cannot straddle the field edge.
      for(int leg=0;leg<2;leg++){
        vec3 hip=u_skirtHips[leg].xyz,knee=u_skirtKnees[leg].xyz,axis=knee-hip,v=origin-hip;
        float length2=max(dot(axis,axis),.000001),radius=u_skirtHips[leg].w+.02;
        for(int cap=0;cap<2;cap++){
          vec3 offset=origin-(cap==0?hip:knee);float along=dot(offset,direction),disc=radius*radius-dot(offset,offset)+along*along;
          if(disc>=0.0){float exit=-along+sqrt(disc),t=dot(origin+direction*exit-hip,axis)/length2;if((cap==0&&t<=0.0)||(cap==1&&t>=1.0))height=max(height,exit);}
        }
        float va=dot(v,axis)/length2,da=dot(direction,axis)/length2;
        vec3 vp=v-axis*va,dp=direction-axis*da;float A=dot(dp,dp),B=dot(vp,dp),C=dot(vp,vp)-radius*radius,disc=B*B-A*C;
        if(A>.00001&&disc>=0.0){float exit=(-B+sqrt(disc))/A,t=va+da*exit;if(t>=0.0&&t<=1.0)height=max(height,exit);}
      }
      vec3 offset=origin-u_skirtPelvis,radii=vec3(.29,.32,.27),v=vec3(dot(offset,right),offset.y,dot(offset,forward))/radii,d=vec3(dot(direction,right),direction.y,dot(direction,forward))/radii;
      float A=dot(d,d),B=dot(v,d),C=dot(v,v)-1.0,disc=B*B-A*C;if(disc>=0.0)height=max(height,(-B+sqrt(disc))/A);
      if(height>-999.0){float gap=.05,cleared=z>=height?z+gap:height+gap*gap/(gap+height-z);skinned+=direction*((cleared-z)*front);}
    }
    // Overlapping bounds can push the garment back into a previously cleared bound.
    if(u_skirt>.5)for(int pass=0;pass<20;pass++){
      float correction=0.0;
      for(int leg=0;leg<2;leg++){vec4 hip=u_skirtHips[leg],knee=u_skirtKnees[leg];vec3 axis=knee.xyz-hip.xyz;float t=clamp(dot(skinned-hip.xyz,axis)/max(dot(axis,axis),.000001),0.0,1.0);vec3 centre=hip.xyz+axis*t,delta=skinned-centre;float distance=length(delta),radius=mix(hip.w,knee.w,t);correction=max(correction,radius-distance);if(distance<radius)skinned=centre+(distance>.00001?delta/distance:vec3(0,1,0))*radius;}
      vec3 right=normalize((u_skirtHips[1].xyz-u_skirtHips[0].xyz)*vec3(1,0,1)),forward=cross(right,vec3(0,1,0)),offset=skinned-u_skirtPelvis;
      vec3 local=vec3(dot(offset,right),offset.y,dot(offset,forward)),radii=vec3(.29,.32,local.z<0.0?.235:.27),delta=local/radii;float distance=length(delta);correction=max(correction,(1.0-distance)*.32);if(distance<1.0){local=(distance>.00001?delta/distance:vec3(0,0,1))*radii;skinned=u_skirtPelvis+right*local.x+vec3(0,local.y,0)+forward*local.z;}
      if(correction<.00001)break;
    }
    vec4 wp=u_model*vec4(skinned,1.0);
    v_uv=a_uv;${depthOnly ? '' : 'v_world=wp.xyz;v_surface=a_position;mat3 B=mat3(u_model)*mat3(S);vec3 c0=cross(B[1],B[2]),c1=cross(B[2],B[0]),c2=cross(B[0],B[1]);float determinant=dot(B[0],c0);vec3 corrected=mat3(c0,c1,c2)*normal;v_normal=normalize(abs(determinant)<.000001?B*normal:corrected*(determinant<0.0?-1.0:1.0));'}
    gl_Position=${depthOnly ? 'u_lightVP' : 'u_vp'}*wp;}`;
    }
    litFS() {
        return `#version 300 es
    precision highp float;in vec3 v_normal;in vec3 v_world;in vec3 v_surface;in vec2 v_uv;out vec4 outColor;
    ${LIGHT_UNIFORMS}
    ${LIGHT_BODY}
    void main(){
      float coverage=1.0;
      if(u_textured>.5&&u_alphaCutoff>0.0){
        float alpha=texture(u_albedo,v_uv).a;
        if(u_maskCoverage>.5){
          float width=max(fwidth(alpha),.0001);
          coverage=smoothstep(u_alphaCutoff-width,u_alphaCutoff+width,alpha);
          if(coverage<.001)discard;
        }else if(alpha<u_alphaCutoff)discard;
      }
      vec3 N=normalize(v_normal)*(gl_FrontFacing?1.0:-1.0);
      outColor=vec4(shade(N,v_world),u_alpha*coverage);
    }`;
    }
    // Opaque textured surfaces cannot be cut out; skip their texture fetch in both shadow passes.
    depthFS() {
        return `#version 300 es
    precision highp float;in vec2 v_uv;uniform sampler2D u_albedo;uniform float u_textured;uniform float u_alphaCutoff;void main(){if(u_textured>.5&&u_alphaCutoff>0.0&&texture(u_albedo,v_uv).a<u_alphaCutoff)discard;}`;
    }
    link(vsSrc, fsSrc) {
        const gl = this.gl;
        const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
            throw new Error((gl.getShaderInfoLog(s) || 'Shader compile failed') + '\n' + src); return s; };
        const p = gl.createProgram();
        gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSrc));
        gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSrc));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS))
            throw new Error(gl.getProgramInfoLog(p) || 'Shader link failed');
        return p;
    }
    upload(data) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.p), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.n), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { vao, count: data.p.length / 3 }; }
    boxGeometry() { const p = [], n = []; const faces = [[[1, 0, 0], [.5, -.5, -.5, .5, .5, -.5, .5, .5, .5, .5, -.5, -.5, .5, .5, .5, .5, -.5, .5]], [[-1, 0, 0], [-.5, -.5, .5, -.5, .5, .5, -.5, .5, -.5, -.5, -.5, .5, -.5, .5, -.5, -.5, -.5, -.5]], [[0, 1, 0], [-.5, .5, -.5, -.5, .5, .5, .5, .5, .5, -.5, .5, -.5, .5, .5, .5, .5, .5, -.5]], [[0, -1, 0], [-.5, -.5, .5, -.5, -.5, -.5, .5, -.5, -.5, -.5, -.5, .5, .5, -.5, -.5, .5, -.5, .5]], [[0, 0, 1], [-.5, -.5, .5, .5, -.5, .5, .5, .5, .5, -.5, -.5, .5, .5, .5, .5, -.5, .5, .5]], [[0, 0, -1], [.5, -.5, -.5, -.5, -.5, -.5, -.5, .5, -.5, .5, -.5, -.5, -.5, .5, -.5, .5, .5, -.5]]]; for (const [nn, pp] of faces) {
        p.push(...pp);
        for (let i = 0; i < 6; i++)
            n.push(...nn);
    } return { p, n }; }
    roundedBoxGeometry(seg, r) {
        const p = [], n = [];
        const inner = .5 - r;
        const faces = [
            { N: [1, 0, 0], U: [0, 1, 0], V: [0, 0, 1] }, { N: [-1, 0, 0], U: [0, 0, 1], V: [0, 1, 0] },
            { N: [0, 1, 0], U: [0, 0, 1], V: [1, 0, 0] }, { N: [0, -1, 0], U: [1, 0, 0], V: [0, 0, 1] },
            { N: [0, 0, 1], U: [1, 0, 0], V: [0, 1, 0] }, { N: [0, 0, -1], U: [0, 1, 0], V: [1, 0, 0] }
        ];
        const vert = (f, u, v) => { let x = f.N[0] * .5 + f.U[0] * u + f.V[0] * v, y = f.N[1] * .5 + f.U[1] * u + f.V[1] * v, z = f.N[2] * .5 + f.U[2] * u + f.V[2] * v; const ix = clamp(x, -inner, inner), iy = clamp(y, -inner, inner), iz = clamp(z, -inner, inner); let dx = x - ix, dy = y - iy, dz = z - iz; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; return { p: [ix + dx * r, iy + dy * r, iz + dz * r], n: [dx, dy, dz] }; };
        for (const f of faces) {
            for (let iy = 0; iy < seg; iy++) {
                for (let ix = 0; ix < seg; ix++) {
                    const u0 = -.5 + ix / seg, u1 = -.5 + (ix + 1) / seg, v0 = -.5 + iy / seg, v1 = -.5 + (iy + 1) / seg;
                    const q = [vert(f, u0, v0), vert(f, u1, v0), vert(f, u1, v1), vert(f, u0, v0), vert(f, u1, v1), vert(f, u0, v1)];
                    for (const qv of q) {
                        p.push(...qv.p);
                        n.push(...qv.n);
                    }
                }
            }
        }
        return { p, n };
    }
    sphereGeometry(lat, lon) { const p = [], n = []; const pt = (a, b) => { const y = Math.cos(a), rr = Math.sin(a); return [rr * Math.cos(b) * .5, y * .5, rr * Math.sin(b) * .5]; }; for (let i = 0; i < lat; i++) {
        const a0 = i * Math.PI / lat, a1 = (i + 1) * Math.PI / lat;
        for (let j = 0; j < lon; j++) {
            const b0 = j * 2 * Math.PI / lon, b1 = (j + 1) * 2 * Math.PI / lon;
            const q = [pt(a0, b0), pt(a1, b1), pt(a1, b0), pt(a0, b0), pt(a0, b1), pt(a1, b1)];
            for (const v of q) {
                p.push(...v);
                const l = Math.hypot(...v) || 1;
                n.push(v[0] / l, v[1] / l, v[2] / l);
            }
        }
    } return { p, n }; }
    cylinderGeometry(seg, topR, bottomR) { const p = [], n = []; for (let i = 0; i < seg; i++) {
        const a = i * 2 * Math.PI / seg, b = (i + 1) * 2 * Math.PI / seg;
        const aB = [Math.cos(a) * bottomR * .5, -.5, Math.sin(a) * bottomR * .5], bB = [Math.cos(b) * bottomR * .5, -.5, Math.sin(b) * bottomR * .5], aT = [Math.cos(a) * topR * .5, .5, Math.sin(a) * topR * .5], bT = [Math.cos(b) * topR * .5, .5, Math.sin(b) * topR * .5];
        for (const v of [aB, aT, bT, aB, bT, bB]) {
            p.push(...v);
            const l = Math.hypot(v[0], v[2]) || 1;
            n.push(v[0] / l, 0, v[2] / l);
        }
        for (const v of [[0, .5, 0], bT, aT]) {
            p.push(...v);
            n.push(0, 1, 0);
        }
        for (const v of [[0, -.5, 0], aB, bB]) {
            p.push(...v);
            n.push(0, -1, 0);
        }
    } return { p, n }; }
    torusGeometry(uSeg, vSeg, R, r) { const p = [], n = []; const pt = (u, v) => { const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v), rr = R + r * cv; return { p: [rr * cu, rr * su, r * sv], n: [cv * cu, cv * su, sv] }; }; for (let i = 0; i < uSeg; i++) {
        const u0 = i * 2 * Math.PI / uSeg, u1 = (i + 1) * 2 * Math.PI / uSeg;
        for (let j = 0; j < vSeg; j++) {
            const v0 = j * 2 * Math.PI / vSeg, v1 = (j + 1) * 2 * Math.PI / vSeg;
            const q = [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v0), pt(u1, v1), pt(u0, v1)];
            for (const a of q) {
                p.push(...a.p);
                n.push(...a.n);
            }
        }
    } return { p, n }; }
}
