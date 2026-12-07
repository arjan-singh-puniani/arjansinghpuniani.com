import * as THREE from "three";
import { Scalpel, Forceps } from "./scalpel.js";
import { TissueRuntime } from "./tissue-runtime.js";
import { ELASTIC_DEFINITIONS } from "./anatomy.js";
import { computeBoundsTree, acceleratedRaycast } from "./vendor/mesh-bvh.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { OBJLoader } from "./vendor/loaders/OBJLoader.js";
import {
  TISSUES,
  ATLAS_IDS,
  CUFF_COLORS,
  tissueFor,
  visibility,
  PRESETS,
  clamp,
  zoomDistance,
} from "./model.js";
export class ShoulderScene {
  constructor(canvas, state, onFrame) {
    this.canvas = canvas;
    this.state = state;
    this.onFrame = onFrame;
    this.meshes = new Map();
    this.fragments = new Map();
    this.parts = new Map();
    this.frameTimes = [];
    this.tissues = new Map();this.collisionTimes=[];
    this.solverTimes = [];
    this.inputSubmitTimes = [];
    this.simulationQuality="precision";
    this.simulationAuto=true;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        matchMedia("(pointer:coarse)").matches ? 1.5 : 2,
      ),
    );
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.scene = new THREE.Scene();
    this.scalpel = new Scalpel(this.scene);this.forceps=new Forceps(this.scene);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
    this.target = new THREE.Vector3(0, 0.12, 0);
    this.yaw = -2.85;
    this.pitch = 0.17;
    this.distance = 3.6;
    this.scene.add(new THREE.HemisphereLight(0xf2f3ee, 0x526476, 0.6));
    // A camera-relative studio rig keeps form readable on both sides of the specimen.
    this.lightRig = new THREE.Group();
    this.scene.add(this.lightRig);
    const key = new THREE.DirectionalLight(0xfff2e3, 2.8);
    key.position.set(-3, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      left: -3,
      right: 3,
      top: 3,
      bottom: -3,
      near: 0.1,
      far: 16,
    });
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.006;
    this.lightRig.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xdde9f7, 0.72);
    fill.position.set(4, 1, 2);
    this.lightRig.add(fill, fill.target);
    const rim = new THREE.DirectionalLight(0xd9e6f5, 1.3);
    rim.position.set(-1, 3, -4);
    this.lightRig.add(rim, rim.target);
    this.ray = new THREE.Raycaster();
    this.crop = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.95);
    this.sectionPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
      this.invalidate();
    });
    this.resizeObserver.observe(canvas);
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
      window.dispatchEvent(
        new CustomEvent("shoulder-error", {
          detail: "Graphics context was released. Reload to restore the model.",
        }),
      );
    });
    this.resize();
  }
  async load() {
    const start = performance.now();
    const response = await fetch("./assets/provenance.json");
    if (!response.ok) throw Error("Anatomy provenance is unavailable.");
    this.provenance = await response.json();
    for (const part of this.provenance.structures)
      this.parts.set(part.id, part);
    const params = new URLSearchParams(location.search);
    const requested = params.get("lod");
    this.lod = ["0", "1", "2"].includes(requested) ? Number(requested) : 0;
    let root;
    try {
      if (params.get("format") === "obj")
        throw Error("Requested OBJ compatibility path");
      const gltf = await new GLTFLoader().loadAsync(
        `./assets/shoulder-lod${this.lod}.glb`,
      );
      root = gltf.scene;
      this.transport = "glb";
    } catch (error) {
      this.fallbackReason = error.message;
      root = new THREE.Group();
      const loader = new OBJLoader();
      await Promise.all(
        this.provenance.structures.map(async (p) => {
          const obj = await loader.loadAsync(`../anatomy/${p.id}.obj`);
          obj.traverse((m) => {
            if (!m.isMesh) return;
            m.name = p.id;
            m.geometry.translate(130, 45, -1275);
            m.geometry.scale(0.01, 0.01, 0.01);
            m.geometry.rotateX(-Math.PI / 2);
          });
          root.add(obj);
        }),
      );
      this.transport = "obj";
    }
    try {
      const response = await fetch("./assets/atlas/provenance.json");
      if (!response.ok) throw Error("Atlas provenance unavailable");
      const atlas = await response.json();
      if (atlas.structures.length !== ATLAS_IDS.length || new Set(atlas.structures.map(p => p.id)).size !== ATLAS_IDS.length || atlas.structures.some(p => !ATLAS_IDS.includes(p.id)))
        throw Error("Atlas manifest does not match the configured structures");
      let assembly;
      try {
        if (params.get("format") === "obj") throw Error("Requested OBJ compatibility path");
        assembly = (await new GLTFLoader().loadAsync("./assets/atlas/shoulder-atlas.glb")).scene;
        this.atlasTransport = "glb";
      } catch {
        assembly = new THREE.Group();
        await Promise.all(atlas.structures.map(async p => {
          const object = await new OBJLoader().loadAsync(`./assets/atlas/${p.id}.obj`);
          object.traverse(m => { if (m.isMesh) m.name = p.id; });
          assembly.add(object);
        }));
        this.atlasTransport = "obj";
      }
      const found = new Set();
      assembly.traverse(o => { if (ATLAS_IDS.includes(o.userData.structureId || o.name)) found.add(o.userData.structureId || o.name); });
      if (found.size !== ATLAS_IDS.length) throw Error("Incomplete joint study asset");
      for (const part of atlas.structures) this.parts.set(part.id, part);
      root.add(assembly);
      this.atlasProvenance = atlas;
    } catch (error) {
      // Keep the original cuff usable when the supplemental asset cannot be fetched.
      this.atlasError = error.message;
    }
    this.root = root;
    this.scene.add(root);
    root.updateMatrixWorld(true);
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      let owner = mesh;
      while (owner && !this.parts.has(owner.userData.structureId || owner.name))
        owner = owner.parent;
      const id = owner?.userData.structureId || owner?.name;
      const part = this.parts.get(id);
      if (!part) return;
      mesh.userData.structureId = id;
      const tissue = TISSUES[tissueFor(part)];
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      mesh.material = materials.map((original) => {
        const material = new THREE.MeshPhysicalMaterial({
          color: CUFF_COLORS[id] || (part.group === "capsule" ? (id === "ZA_capsule" ? "#94aeb9" : "#b3a2b8") : tissue.baseColor),
          side: ATLAS_IDS.includes(id) ? THREE.DoubleSide : THREE.FrontSide,
          roughness: tissue.roughness,
          metalness: 0,
          specularIntensity: tissue.specular,
        });
        // glTF's loader owns color-space and UV-set handling. Preserve future texture channels.
        for (const key of [
          "map",
          "normalMap",
          "roughnessMap",
          "aoMap",
          "alphaMap",
        ])
          if (original[key]) material[key] = original[key];
        if (original.map) material.color.copy(original.color);
        material.normalScale.copy(
          original.normalScale || new THREE.Vector2(1, 1),
        );
        material.aoMapIntensity = original.aoMapIntensity ?? 1;
        material.emissive.set(0);
        material.clippingPlanes = [];
        material.userData.baseColor = material.color.clone();
        return material;
      });
      if (mesh.material.length === 1) mesh.material = mesh.material[0];
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingBox();
      computeBoundsTree.call(mesh.geometry);
      mesh.raycast = acceleratedRaycast;
      mesh.userData.home = mesh.position.clone();
      if (!this.meshes.has(id)) this.meshes.set(id, mesh);
      if (!this.fragments.has(id)) this.fragments.set(id, []);
      this.fragments.get(id).push(mesh);
    });
    if (this.meshes.size !== this.parts.size)
      throw Error(`Incomplete anatomy: ${this.meshes.size}/${this.parts.size} structures.`);
    this.loadMs = performance.now() - start;
    this.applyView(this.state.view, false);
    this.refresh();
    this.ready = true;
    this.invalidate();
  }
  allMeshes() {
    return [...this.fragments.values()].flat();
  }
  materials(mesh) {
    return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  }
  resize() {
    if (this.pull) this.onCancelGrab?.();
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    const previousAspect=this.camera.aspect;
    if(this.ready && this.state.dissection.active) this.distance *= Math.max(1,.9/(w/h))/Math.max(1,.9/previousAspect);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  applyView(id, animate = true) {
    const p = PRESETS[id];
    this.state.view = id;
    this.transition = null;
    const distance = p.distance * (id.startsWith('atlas_')?Math.max(1,.9/this.camera.aspect):this.camera.aspect < 1 ? 1.24 : 1);
    if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.transition = {
        start: performance.now(),
        from: {
          yaw: this.yaw,
          pitch: this.pitch,
          distance: this.distance,
          target: this.target.clone(),
        },
        to: {
          yaw: p.yaw,
          pitch: p.pitch,
          distance,
          target: new THREE.Vector3(...p.target),
        },
      };
    else {
      this.yaw = p.yaw;
      this.pitch = p.pitch;
      this.distance = distance;
      this.target.fromArray(p.target);
    }
    this.camera.fov = p.fov;
    this.camera.updateProjectionMatrix();
    this.refresh();
    this.invalidate();
  }
  orient(yaw, pitch) {
    if(this.pull)this.onCancelGrab?.();
    this.transition = null;
    this.yaw = yaw;
    this.pitch = clamp(pitch, -1.48, 1.48);
    this.invalidate();
  }
  orbit(dx, dy) {
    if(this.pull)this.onCancelGrab?.();
    this.transition = null;
    this.yaw -= dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.006, -1.48, 1.48);
    this.invalidate();
  }
  prepareTissue(id) {
    if(!ELASTIC_DEFINITIONS[id] || this.tissues.has(id))return;
    const began=performance.now(),tissue=new TissueRuntime(this,id);this.tissues.set(id,tissue);tissue.update();
    if(ELASTIC_DEFINITIONS[id].boundary){tissue.collisionSnapshot();tissue.refreshCollider();}
    tissue.solver.iterations=this.simulationQuality==="responsive"?3:5;
    this.lastPreparationMs=performance.now()-began;this.invalidate();
  }
  beginTissuePull(id, point, hit=null) {
    if (ELASTIC_DEFINITIONS[id]) {
      if(ELASTIC_DEFINITIONS[id].boundary)for(const other of Object.keys(ELASTIC_DEFINITIONS))if(ELASTIC_DEFINITIONS[other].boundary&&this.meshes.get(other)?.visible)this.prepareTissue(other);
      this.transition = null;
      const began = performance.now();
      this.prepareTissue(id);
      const runtime = this.tissues.get(id);
      const precise=ELASTIC_DEFINITIONS[id].boundary&&this.state.dissection.tool==='lift';
      if(precise&&!hit){const anchor=this.labelAnchor(id,64),r=this.canvas.getBoundingClientRect();hit=anchor&&this.hit(r.left+anchor.x,r.top+anchor.y);if(hit?.object.userData.structureId!==id)return false;}
      const contact = hit?.point || point || this.meshes.get(id).geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(this.meshes.get(id).matrixWorld);
      if (!runtime.grasp(contact.toArray(),precise?hit:null)) return false;
      // Lift toward the viewer before sliding sideways, so finger pulls fold above deeper layers.
      const liftNormal=ELASTIC_DEFINITIONS[id].boundary?new THREE.Vector3().fromArray(runtime.normals,runtime.solver.grabbed*3).normalize():null;
      if(liftNormal?.lengthSq()<.1)liftNormal.copy(this.camera.position).sub(contact).normalize();
      if(liftNormal?.dot(this.camera.position.clone().sub(contact))<0)liftNormal.negate();
      const anchor=runtime.solver.pointGrip?new THREE.Vector3().fromArray(runtime.solver.pointGrip.start):contact;
      this.pull = {id, runtime, elastic:true, liftNormal, precise, anchor:anchor.clone(), anchorNDC:anchor.clone().project(this.camera), depth: Math.max(.2, -anchor.clone().applyMatrix4(this.camera.matrixWorldInverse).z)};
      this.lastGraspSetupMs = performance.now() - began;
      this.hover(id); this.invalidate(); return true;
    }
    this.transition = null;
    for (const mesh of this.fragments.get(id)) delete mesh.userData.settle;
    this.pull = { id, starts: this.fragments.get(id).map(mesh => mesh.position.clone()) };
    this.hover(id);
    return true;
  }
  moveTissuePull(dx, dy) {
    if (!this.pull) return;
    const scale = 2 * (this.pull.depth || this.distance) * Math.tan(this.camera.fov * Math.PI / 360) / this.canvas.clientHeight;
    const limit = this.canvas.clientHeight * 0.32;
    const delta = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).multiplyScalar(clamp(dx, -limit, limit) * scale)
      .addScaledVector(new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1), -clamp(dy, -limit, limit) * scale);
    if(this.pull.precise){
      const r=this.canvas.getBoundingClientRect(),x=this.pull.anchorNDC.x+clamp(dx,-limit,limit)/r.width*2,y=this.pull.anchorNDC.y-clamp(dy,-limit,limit)/r.height*2;
      const depth=Math.max(.2,this.pull.depth-Math.min(.12,Math.hypot(dx,dy)*scale*.35)),height=depth*Math.tan(this.camera.fov*Math.PI/360);
      delta.set(x*height*this.camera.aspect,y*height,-depth).applyMatrix4(this.camera.matrixWorld).sub(this.pull.anchor);
    }else if(this.pull.liftNormal)delta.addScaledVector(this.pull.liftNormal,Math.min(.45,delta.length()*.65+.28*(1-Math.exp(-delta.length()/.08))));
    if (this.pull.elastic) {this.pendingInputAt=performance.now();this.pull.runtime.solver.pull(delta.toArray()); this.invalidate(); return;}
    this.fragments.get(this.pull.id).forEach((mesh,i) => {
      const inverse = mesh.parent.matrixWorld.clone().invert();
      const local = delta.clone().applyMatrix4(inverse).sub(new THREE.Vector3().applyMatrix4(inverse));
      mesh.position.copy(this.pull.starts[i]).add(local);
    });
    this.invalidate();
  }
  finishTissuePull(commit, cancel = false) {
    this.forceps.hide();
    this.pendingInputAt=null;
    if (!this.pull) return;
    const id = this.pull.id;
    if (this.pull.elastic) {
      if (cancel || !commit && matchMedia("(prefers-reduced-motion: reduce)").matches) this.pull.runtime.restore();
      else this.pull.runtime.solver.release(commit);
      this.pull = null; this.hover(null); this.invalidate(); return;
    }
    if (commit) this.state.dissection.offsets[id] = this.fragments.get(id).map(mesh => mesh.position.clone().sub(mesh.userData.home).toArray());
    this.pull = null;
    this.hover(null);
  }
  setSimulationQuality(quality, automatic=false) {
    this.simulationAuto=automatic || quality==="auto";
    this.simulationQuality=quality==="responsive"?"responsive":"precision";
    for(const tissue of this.tissues.values())tissue.solver.iterations=this.simulationQuality==="responsive"?3:5;
  }
  resetTissues() {
    this.pull = null;
    this.scalpel.hide();this.forceps.hide();
    for (const tissue of this.tissues.values()) tissue.resetIncision();
    this.invalidate();
  }
  previewPull(id, dx, dy) {
    const meshes = this.fragments.get(id);
    if (!meshes) return;
    const scale =
      (2 * this.distance * Math.tan((this.camera.fov * Math.PI) / 360)) /
      this.canvas.clientHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(
        this.camera.matrixWorld,
        0,
      ),
      up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    for (const mesh of meshes)
      mesh.position
        .copy(mesh.userData.home)
        .addScaledVector(right, clamp(dx * scale, -1, 1))
        .addScaledVector(up, clamp(-dy * scale, -0.7, 0.7));
    this.invalidate();
  }
  pan(dx, dy) {
    if(this.pull)this.onCancelGrab?.();
    this.transition = null;
    const scale =
      (2 * this.distance * Math.tan((this.camera.fov * Math.PI) / 360)) /
      this.canvas.clientHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(
        this.camera.matrixWorld,
        0,
      ),
      up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.target
      .addScaledVector(right, -dx * scale)
      .addScaledVector(up, dy * scale);
    this.invalidate();
  }
  zoom(delta, x, y) {
    if(this.pull)this.onCancelGrab?.();
    this.transition = null;
    const old = this.distance;
    this.distance = zoomDistance(old, delta);
    if (Number.isFinite(x)) {
      const r = this.canvas.getBoundingClientRect();
      const nx = x - r.left - r.width / 2,
        ny = y - r.top - r.height / 2;
      this.pan(
        -nx * (1 - this.distance / old),
        -ny * (1 - this.distance / old),
      );
    }
    this.invalidate();
  }
  focus(id) {
    const mesh = this.meshes.get(id);
    if (!mesh) return;
    const box = new THREE.Box3();
    for (const part of this.fragments.get(id))
      box.union(new THREE.Box3().setFromObject(part));
    box.getCenter(this.target);
    this.distance = clamp(
      box.getSize(new THREE.Vector3()).length() * 2.1,
      1.4,
      5,
    );
    this.transition = null;
    this.invalidate();
  }
  refresh() {
    if(this.state.mode!=="peel" || !this.state.dissection.active || this.state.dissection.tool!=="cut")this.scalpel.hide();
    for (const [id,tissue] of this.tissues) {
      if (!this.state.dissection.active || this.state.mode !== "peel") tissue.resetIncision();
      else if (tissue.solver.held && !this.state.dissection.removed.includes(id)) tissue.solver.release(false);
    }
    if (this.state.staged.length && !this.stagingOriginal) {
      this.stagingOriginal = this.distance;
      this.distance = Math.max(
        this.distance,
        5.8 / Math.min(this.camera.aspect, 1),
      );
      this.transition = null;
    } else if (!this.state.staged.length && this.stagingOriginal) {
      this.distance = this.stagingOriginal;
      this.stagingOriginal = null;
    }
    for (const mesh of this.allMeshes()) {
      const id = mesh.userData.structureId;
      const v = visibility(this.state, id);
      mesh.visible = v !== "hidden";
      for (const mat of this.materials(mesh)) {
        mat.transparent = v === "ghost";
        mat.forceSinglePass = v === "ghost";
        mat.opacity =
          v === "ghost" ? TISSUES[tissueFor(this.parts.get(id))].ghostAlpha : 1;
        mat.depthWrite = v !== "ghost";
        mat.color.copy(mat.userData.baseColor);
        mat.emissive.setHex(id === this.state.selected ? 0x24140b : 0);
        mat.emissiveIntensity = 0.22;
        mat.clippingPlanes = [
          ...(["FJ3368", "ZA_humerus", "ZA_humerus_cartilage"].includes(id) && this.state.view !== "vascular"
            ? [this.crop]
            : []),
          ...(this.state.section ? [this.sectionPlane] : []),
        ];
        mat.needsUpdate = true;
      }
      mesh.castShadow = v === "visible";
      const desired = mesh.userData.home.clone();
      const d = this.state.dissection;
      if (d.active && this.state.mode === "peel" && d.removed.includes(id) && !ELASTIC_DEFINITIONS[id]) {
        const index = this.fragments.get(id).indexOf(mesh);
        desired.add(new THREE.Vector3().fromArray(d.offsets[id]?.[index] || [0.65, 0.2, 0]));
      }
      if (id.startsWith("ZA_") && !mesh.position.equals(desired) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        mesh.userData.settle = {from: mesh.position.clone(), to: desired, start: performance.now()};
      } else { mesh.position.copy(desired); delete mesh.userData.settle; }
    }
    for(const tissue of this.tissues.values())tissue.refreshSkinShell();
    this.invalidate();
  }
  hit(x, y) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new THREE.Vector2(
        ((x - r.left) / r.width) * 2 - 1,
        (-(y - r.top) / r.height) * 2 + 1,
      ),
      this.camera,
    );
    const hits = this.ray
        .intersectObjects(
          [...this.allMeshes(),...[...this.tissues.values()].filter(t=>t.skinShell?.visible&&t.ranges[0].mesh.visible).map(t=>t.skinShell)].filter(
            (m) =>
              m.visible &&
              (visibility(this.state, m.userData.structureId) === "visible" || this.state.mode === "peel" && this.state.dissection.active && this.state.dissection.tool === "probe"),
          ),
          false,
        );
    // Transparent context must not steal a Probe tap from visible opaque anatomy behind it.
    const probe=this.state.mode==='peel'&&this.state.dissection.active&&this.state.dissection.tool==='probe';
    let context=null;
    for(const hit of hits){
      if(!this.materials(hit.object)[0].clippingPlanes.every(p=>p.distanceToPoint(hit.point)>=0))continue;
      if(!probe||visibility(this.state,hit.object.userData.structureId)==='visible')return hit;
      context ||= hit;
    }
    return context;
  }
  pick(x, y) { return this.hit(x,y)?.object.userData.structureId || null; }
  hover(id) {
    if (this.hoverId === id) return;
    this.hoverId = id;
    if (this.outline) {
      this.outline.parent.remove(this.outline);
      this.outline.material.dispose();
      this.outline = null;
    }
    const mesh = this.meshes.get(id);
    if (mesh && this.state.mode !== "quiz" && !this.state.dissection.active) {
      const outline = new THREE.Mesh(
        mesh.geometry,
        new THREE.MeshBasicMaterial({
          color: 0xd6b78d,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.65,
          clippingPlanes: this.materials(mesh)[0].clippingPlanes,
        }),
      );
      outline.scale.setScalar(1.012);
      mesh.add(outline);
      this.outline = outline;
    }
    this.invalidate();
  }
  project(id) {
    const mesh = this.meshes.get(id);
    if (!mesh?.visible) return null;
    const center = mesh.geometry.boundingBox
      .getCenter(new THREE.Vector3())
      .applyMatrix4(mesh.matrixWorld);
    const v = center.clone().project(this.camera);
    return {
      id,
      x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (-0.5 * v.y + 0.5) * this.canvas.clientHeight,
      visible: v.z > -1 && v.z < 1,
    };
  }
  labelAnchor(id, samples=12) {
    const mesh = this.meshes.get(id);
    if (!mesh?.visible || visibility(this.state, id) !== "visible") return null;
    const r = this.canvas.getBoundingClientRect(),
      c = this.project(id);
    if (c?.visible && c.x>=0 && c.x<=r.width && c.y>=0 && c.y<=r.height && this.pick(r.left + c.x, r.top + c.y) === id) return c;
    const positions = mesh.geometry.attributes.position;
    for (
      let i = 0;
      i < positions.count;
      i += Math.max(1, Math.floor(positions.count / samples))
    ) {
      const v = new THREE.Vector3()
        .fromBufferAttribute(positions, i)
        .applyMatrix4(mesh.matrixWorld)
        .project(this.camera);
      if (v.z < -1 || v.z > 1) continue;
      const x = (v.x * 0.5 + 0.5) * r.width,
        y = (-v.y * 0.5 + 0.5) * r.height;
      if(x<0||x>r.width||y<0||y>r.height)continue;
      if (this.pick(r.left + x, r.top + y) === id)
        return { id, x, y, visible: true };
    }
    return null;
  }
  invalidate() {
    if (this.pending || this.lost) return;
    this.pending = true;
    requestAnimationFrame((t) => this.render(t));
  }
  render(time) {
    this.pending = false;
    if (this.lost) return;
    if (this.transition) {
      const { from, to, start } = this.transition;
      const f = clamp((time - start) / 500, 0, 1),
        k = f * f * (3 - 2 * f);
      const angle =
        ((to.yaw - from.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.yaw = from.yaw + angle * k;
      this.pitch = from.pitch + (to.pitch - from.pitch) * k;
      this.distance = from.distance + (to.distance - from.distance) * k;
      this.target.lerpVectors(from.target, to.target, k);
      if (f === 1) this.transition = null;
    }
    this.camera.position
      .set(
        this.distance * Math.cos(this.pitch) * Math.sin(this.yaw),
        this.distance * Math.sin(this.pitch),
        this.distance * Math.cos(this.pitch) * Math.cos(this.yaw),
      )
      .add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    const cutting=Boolean(this.onBeforeRender?.(time));
    this.lightRig.position.copy(this.target);
    this.lightRig.quaternion.copy(this.camera.quaternion);
    if (this.state.staged.length) {
      const right = new THREE.Vector3().setFromMatrixColumn(
          this.camera.matrixWorld,
          0,
        ),
        up = new THREE.Vector3().setFromMatrixColumn(
          this.camera.matrixWorld,
          1,
        );
      const hh = this.distance * Math.tan((this.camera.fov * Math.PI) / 360),
        hw = hh * this.camera.aspect;
      this.state.staged.forEach((id, i) => {
        const fragments = this.fragments.get(id);
        for (const mesh of fragments) mesh.position.copy(mesh.userData.home);
        this.scene.updateMatrixWorld(true);
        const box = new THREE.Box3();
        for (const mesh of fragments)
          box.union(new THREE.Box3().setFromObject(mesh));
        const center = box.getCenter(new THREE.Vector3());
        const desired = this.target
          .clone()
          .addScaledVector(right, (i % 2 ? 1 : -1) * hw * 0.58)
          .addScaledVector(up, i < 2 ? hh * 0.26 : -hh * 0.38);
        const delta = desired.sub(center);
        for (const mesh of fragments) {
          const inverse = mesh.parent.matrixWorld.clone().invert();
          const origin = new THREE.Vector3().applyMatrix4(inverse),
            local = delta.clone().applyMatrix4(inverse).sub(origin);
          mesh.position.add(local);
        }
      });
    }
    let settling = false;
    for (const mesh of this.allMeshes()) {
      const motion = mesh.userData.settle;
      if (!motion || this.pull?.id === mesh.userData.structureId) continue;
      const t = clamp((time - motion.start) / 200, 0, 1);
      mesh.position.lerpVectors(motion.from, motion.to, 1 - Math.pow(1 - t, 3));
      if (t === 1) delete mesh.userData.settle; else settling = true;
    }
    const solverStart = performance.now();
    let simulating = false, updatedTissue = false;
    const elapsed = this.lastSimulationTime === undefined ? 1/60 : Math.max(0,(time-this.lastSimulationTime)/1000);
    this.lastSimulationTime = time;
    const sheets=[...this.tissues.values()].filter(t=>ELASTIC_DEFINITIONS[t.id]?.boundary&&this.meshes.get(t.id)?.visible);
    for(const sheet of sheets)sheet.collisionSnapshot();
    const changed=new Set();
    for (const tissue of this.tissues.values()) {
      const opening=tissue.advanceIncision(time);
      if(opening){changed.add(tissue);updatedTissue=true;simulating=true;}
      if (!tissue.solver.active) continue;
      if (tissue.solver.advance(elapsed)) {changed.add(tissue);updatedTissue=true;}
      simulating ||= tissue.solver.active;
    }
    const collisionStart=performance.now();
    if(sheets.some(t=>changed.has(t))){
      for(const sheet of sheets){if(changed.has(sheet))sheet.limitCollisionMotion();sheet.refreshCollider();}
      for(let pass=0;pass<2;pass++)for(const sheet of sheets)if(changed.has(sheet)){
        for(const other of sheets)sheet.collideWith(other);
        for(let relax=0;relax<3;relax++){sheet.solver.projectEdges(sheet.solver.edges,1/120,true);sheet.solver.enforceBounds();}
        sheet.refreshCollider();
      }
    }
    if(sheets.some(t=>changed.has(t))){this.collisionTimes.push(performance.now()-collisionStart);if(this.collisionTimes.length>300)this.collisionTimes.shift();}
    for(const tissue of changed)tissue.update();
    if (simulating) {this.solverTimes.push(performance.now()-solverStart);if(this.solverTimes.length>600)this.solverTimes.shift();
      if(this.simulationAuto && this.simulationQuality==="precision" && this.solverTimes.length>=24 && this.solverTimes.slice(-24).reduce((a,b)=>a+b,0)/24>8) {
        this.setSimulationQuality("responsive",true);this.qualityReason="Measured mean solver cost exceeded 8 ms over 24 active frames";
      }
    }
    const grip=this.pull?.elastic&&this.state.dissection.tool==='lift'?this.pull.runtime:null;
    if(grip){
      const solver=grip.solver,normal=new THREE.Vector3();
      if(solver.pointGrip)solver.pointGrip.vertices.forEach((v,j)=>normal.addScaledVector(new THREE.Vector3().fromArray(grip.normals,v*3),solver.pointGrip.weights[j]));
      else normal.fromArray(grip.normals,solver.grabbed*3);
      this.forceps.show(new THREE.Vector3().fromArray(solver.gripPosition()),normal,this.camera);
    }else this.forceps.hide();
    const forcepsMoving=this.forceps.advance(time);
    const bladeMoving=this.scalpel.advance(time);
    this.renderer.render(this.scene, this.camera);
    if(updatedTissue && this.pendingInputAt!=null){this.inputSubmitTimes.push(performance.now()-this.pendingInputAt);this.pendingInputAt=null;if(this.inputSubmitTimes.length>600)this.inputSubmitTimes.shift();}
    if (this.previousFrame && time - this.previousFrame < 150)
      this.frameTimes.push(time - this.previousFrame);
    this.previousFrame = time;
    if (this.frameTimes.length > 600) this.frameTimes.shift();
    this.onFrame?.();
    if (cutting || bladeMoving || forcepsMoving || simulating || settling || this.transition || this.profileUntil > time) this.invalidate();
  }
  metrics() {
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    return {
      scalpel:this.scalpel.diagnostics(),forceps:this.forceps.diagnostics(),
      collision:{scope:"Visible source skin/fascia; nonadjacent self-folds",clearance:.003,meanMs:this.collisionTimes.length?this.collisionTimes.reduce((a,b)=>a+b,0)/this.collisionTimes.length:0,p95Ms:[...this.collisionTimes].sort((a,b)=>a-b)[Math.floor(this.collisionTimes.length*.95)]||0},
      inputToSubmitP95Ms:[...this.inputSubmitTimes].sort((a,b)=>a-b)[Math.floor(this.inputSubmitTimes.length*.95)]||0,
      mechanics: {automatic:this.simulationAuto,qualityReason:this.qualityReason||null,quality:this.simulationQuality,model:'Illustrative XPBD source surface',fixedStep:1/120,setupMs:this.lastGraspSetupMs||0,preparationMs:this.lastPreparationMs||0,
        averageSolverMs:this.solverTimes.length?this.solverTimes.reduce((a,b)=>a+b,0)/this.solverTimes.length:0,
        p95SolverMs:[...this.solverTimes].sort((a,b)=>a-b)[Math.floor(this.solverTimes.length*.95)]||0,
        tissues:Object.fromEntries([...this.tissues].map(([id,t])=>[id,t.diagnostics()]))},
      transport: this.transport,
      lod: this.lod,
      loadMs: this.loadMs,
      atlasTransport: this.atlasTransport,
      atlasError: this.atlasError || null,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      derivedSkinShellVertices:[...this.tissues.values()].filter(t=>t.skinShell?.visible&&t.ranges[0].mesh.visible).reduce((sum,t)=>sum+t.skinShell.geometry.attributes.position.count,0),
      vertices: this.allMeshes()
        .filter((m) => m.visible)
        .reduce((s, m) => s + m.geometry.attributes.position.count, 0),
      textures: this.renderer.info.memory.textures,
      shadowMapTextureBytes: 1024 * 1024 * 4,
      shadowDepthAttachmentEstimatedBytes: 1024 * 1024 * 4,
      sourceTextureBytes: this.allMeshes()
        .flatMap((m) => this.materials(m))
        .flatMap((m) =>
          ["map", "normalMap", "roughnessMap", "aoMap"].map((k) => m[k]),
        )
        .filter(Boolean)
        .reduce(
          (s, t) =>
            s + ((t.image?.width || 0) * (t.image?.height || 0) * 4 * 4) / 3,
          0,
        ),
      dpr: this.renderer.getPixelRatio(),
      samples: sorted.length,
      meanFrameMs: sorted.length
        ? sorted.reduce((s, n) => s + n, 0) / sorted.length
        : null,
      p95FrameMs: sorted.length
        ? sorted[Math.floor(sorted.length * 0.95)]
        : null,
    };
  }
}
