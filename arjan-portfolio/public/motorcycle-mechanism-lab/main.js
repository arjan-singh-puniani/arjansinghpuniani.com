import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { assemblies, classifyAssembly, clamp, responseFor, responseWeight } from "./mechanics.js";
import { AssemblyDynamics, massFactors } from "./dynamics.js";

import { sceneObservations, handoffText } from "./handoff.js";

const embedded = new URLSearchParams(location.search).has("embed");
document.documentElement.dataset.embedded = String(embedded);
const $ = id => document.getElementById(id);
const host = $("scene");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const parts = new Map();
const actions = [];
const started = performance.now();
let renderer, scene, camera, orbit, bike, selected, drag, mode = "orbit", separation = 0;
let dirty = true, visible = true, previousFrame = 0, ready = false;
let activeContact = null, contactMarker, contactArrow, referenceBike, capture = null, revision = 0;
let comparing = false, contactTransition = null;
let reviewSentRevision = null;
let dynamics, gripLine, standSpecification;
let rigidRoots = new Map();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const worldBox = new THREE.Box3();
const vertex = new THREE.Vector3();
const own = part => part.meshes;

function announce(text) { $("interaction-status").textContent = text; }

function record(type, part, detail = {}) {
  actions.push({ elapsedMs: Math.round(performance.now() - started), type, assembly: part?.id ?? null, ...detail });
  if (actions.length > 100) actions.shift();
  $("record-count").textContent = String(actions.length);
  $("action-log").replaceChildren(...[...actions].reverse().map(action => {
    const li = document.createElement("li");
    li.textContent = `${(action.elapsedMs / 1000).toFixed(1)}s · ${action.type}${action.assembly ? ` · ${parts.get(action.assembly).name}` : ""}`;
    return li;
  }));
  $("export-record").disabled = false;
  revision++;
  updateHandoff();
}

function setMode(value) {
  if (drag) endDrag({ pointerId: drag.id },true);
  setComparison(false);
  mode = value;
  host.dataset.mode = value;
  orbit.enabled = value === "orbit";
  for (const button of document.querySelectorAll("button[data-mode]")) button.setAttribute("aria-pressed", String(button.dataset.mode === value));
  $("scene-mode").textContent = { orbit: "Inspect the motorcycle", pull: "Pull a connection", dent: "Deform a surface" }[value];
  if (value === "pull") $("assembly-tools").open = true;
  $("gesture-help").textContent = {
    orbit: "Drag to orbit. Pinch or scroll to inspect.",
    pull: "Grab a point and pull free. Hold to feel its inertia; let go to drop it.",
    dent: "Touch a surface and drag downward to bend or compress it. Orbit to inspect the result.",
  }[value];
  if (selected) updateInspector();
}

function updateInspector() {
  if (!selected) return;
  const part = selected;
  $("part-select").value = part.id;
  $("part-description").textContent = part.description;
  const state = part.id === "frame" ? "Anchored" : part.released ? "Released" : part.offset.length() > .005 ? "Pulled" : "Attached";
  $("connection-state").textContent = state;
  $("connection-state").dataset.released = String(part.released);
  $("edited-count").textContent = String([...parts.values()].reduce((sum,item) => sum + item.editedSurfaces,0));
  $("pull").disabled = part.released || part.id === "frame";
  $("detach").disabled = part.released || part.id === "frame";
  $("pull").value = String(part.pullAmount);
  $("pull-value").textContent = `${part.pullAmount}%`;
  const profile = responseFor(part.id);
  $("response-name").textContent = profile.name;
  $("response-description").textContent = { panel: "Opposite end held; the panel folds rather than forming a round dent.", beam: "Held region stays fixed. Connected parts follow the bend.", wheel: "Local wheel flattening; front contact also bends the connected fork.", local: "Local surface compression. Internal damage is not calculated.", rigid: "This assembly stays rigid. Internal failure is not represented." }[profile.kind];
  $("response-label").textContent = mode === "pull" ? "Motion" : "Shape response";
  if (mode === "pull") {
    const free = parts.get(rigidRoots.get(part.id))?.released;
    $("response-name").textContent = part.id === "frame" ? "Fixed on stand" : free ? "Compound rigid body" : "Connected assembly";
    $("response-description").textContent = part.id === "frame" ? "The inspection stand holds the chassis fixed." : free ? "Gravity, inertia and friction act on the connected assembly. Your grab acts at a point, not its centre." : "Pull from a surface point. Connected travel resists before the illustrative connection releases.";
  }
  $("dent").disabled = responseFor(part.id).kind === "rigid";
  $("dent").value = String(part.dentAmount);
  $("dent-value").textContent = `${part.dentAmount}%`;
  updateHandoff();
}

function selectPart(part) {
  setComparison(false);
  selected = part;
  for (const item of parts.values()) for (const mesh of own(item)) {
    mesh.material.emissive.copy(mesh.userData.emissive);
    mesh.material.emissiveIntensity = mesh.userData.emissiveIntensity;
    if (item === part) { mesh.material.emissive.set(0x47bda9); mesh.material.emissiveIntensity = .035; }
  }
  updateInspector();
  dirty = true;
}

function ancestorNames(object) {
  const names = [];
  for (let parent = object.parent; parent; parent = parent.parent) names.push(parent.name);
  return names.join("/");
}

function splitSurface(geometry, object) {
  const sourcePosition = object.geometry.attributes.position;
  const skinIndex = object.geometry.attributes.skinIndex;
  const skinWeight = object.geometry.attributes.skinWeight;
  const vertexParts = Array.from({ length: sourcePosition.count },(_,index) => {
    let ancestry = ancestorNames(object);
    if (object.isSkinnedMesh && skinIndex && skinWeight) {
      const weights = [skinWeight.getX(index),skinWeight.getY(index),skinWeight.getZ(index),skinWeight.getW(index)];
      const joint = weights.indexOf(Math.max(...weights));
      const boneIndex = [skinIndex.getX(index),skinIndex.getY(index),skinIndex.getZ(index),skinIndex.getW(index)][joint];
      const bone = object.skeleton.bones[boneIndex];
      if (bone) ancestry = `${ancestorNames(bone)}/${bone.name}`;
    }
    return classifyAssembly(object.name,ancestry,object.material.name);
  });
  const faces = new Map();
  const count = geometry.index?.count ?? sourcePosition.count;
  for (let index = 0; index < count; index += 3) {
    const triangle = [0,1,2].map(offset => geometry.index ? geometry.index.getX(index + offset) : index + offset);
    const ids = triangle.map(vertex => vertexParts[vertex]);
    const id = ids[1] === ids[2] ? ids[1] : ids[0];
    if (!faces.has(id)) faces.set(id,[]);
    faces.get(id).push(...triangle);
  }
  return [...faces].map(([id,indices]) => {
    const unique = [...new Set(indices)];
    const remap = new Map(unique.map((index,offset) => [index,offset]));
    const result = new THREE.BufferGeometry();
    const getters = ["getX","getY","getZ","getW"];
    for (const [name,attribute] of Object.entries(geometry.attributes)) {
      const array = new Float32Array(unique.length * attribute.itemSize);
      unique.forEach((index,offset) => { for (let component = 0; component < attribute.itemSize; component++) array[offset * attribute.itemSize + component] = attribute[getters[component]](index); });
      result.setAttribute(name,new THREE.BufferAttribute(array,attribute.itemSize));
    }
    result.setIndex(indices.map(index => remap.get(index)));
    result.computeBoundingBox(); result.computeBoundingSphere();
    return { id,geometry: result };
  });
}

function assembleModel(source) {
  source.updateMatrixWorld(true);
  source.traverse(object => { if (object.isSkinnedMesh) object.skeleton.update(); });
  const sourceBox = new THREE.Box3().setFromObject(source);
  const sourceCenter = sourceBox.getCenter(new THREE.Vector3());
  const meshes = [];
  let triangles = 0;
  source.traverse(object => {
    if (!object.isMesh) return;
    const geometry = object.geometry.clone();
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(object.matrixWorld);
    for (let index = 0; index < position.count; index++) {
      object.getVertexPosition(index,vertex).applyMatrix4(object.matrixWorld);
      position.setXYZ(index,vertex.x - sourceCenter.x,vertex.y - sourceBox.min.y,vertex.z - sourceCenter.z);
      if (normal) {
        vertex.fromBufferAttribute(normal,index).applyNormalMatrix(normalMatrix);
        normal.setXYZ(index,vertex.x,vertex.y,vertex.z);
      }
    }
    geometry.deleteAttribute("skinIndex");
    geometry.deleteAttribute("skinWeight");
    if (!normal) geometry.computeVertexNormals();
    geometry.deleteAttribute("tangent");
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    for (const piece of splitSurface(geometry,object)) {
      const material = object.material.clone();
      material.fog = false;
      // Display finishes for the artist mesh, not measured material properties.
      if (/^(Honda_Red|FENDERS|NUMBERPLATES|SHROUDS|FORKGUARD)$/.test(material.name)) material.roughness = .42;
      if (/^(METAL|RIMS|brakes|FORK)$/.test(material.name)) { material.metalness = .78; material.roughness = .38; }
      const mesh = new THREE.Mesh(piece.geometry,material);
      mesh.name = object.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const definition = assemblies.find(item => item.id === piece.id);
      if (!parts.has(piece.id)) parts.set(piece.id,{ ...definition, group: new THREE.Group(), meshes: [], home: new THREE.Vector3(), base: new THREE.Vector3(), offset: new THREE.Vector3(), released: false, moving: false, pullAmount: 0, dentAmount: 0, dentEdit: null, responseOffset: new THREE.Vector3(), editedSurfaces: 0 });
      const part = parts.get(piece.id);
      mesh.userData.assembly = piece.id;
      mesh.userData.emissive = material.emissive.clone();
      mesh.userData.emissiveIntensity = material.emissiveIntensity;
      part.meshes.push(mesh);
      meshes.push(mesh);
    }
    geometry.dispose();
    triangles += (geometry.index?.count ?? position.count) / 3;
  });
  bike = new THREE.Group();
  scene.add(bike);
  for (const part of parts.values()) {
    const box = new THREE.Box3();
    for (const mesh of own(part)) box.union(mesh.geometry.boundingBox);
    box.getCenter(part.home);
    part.bounds = box.clone().translate(part.home.clone().negate());
    part.group.name = part.id;
    for (const mesh of own(part)) {
      mesh.geometry.translate(-part.home.x,-part.home.y,-part.home.z);
      mesh.userData.original = new Float32Array(mesh.geometry.attributes.position.array);
      mesh.userData.originalNormals = new Float32Array(mesh.geometry.attributes.normal.array);
      part.group.add(mesh);
    }
  }
  for (const part of parts.values()) {
    const parent = parts.get(part.parent);
    (parent?.group ?? bike).add(part.group);
    part.base.copy(part.home).sub(parent?.home ?? new THREE.Vector3());
    part.group.position.copy(part.base);
  }
  bike.updateMatrixWorld(true);
  worldBox.setFromObject(bike);
  bike.position.y -= worldBox.min.y;
  bike.updateMatrixWorld(true);
  referenceBike = new THREE.Group();
  referenceBike.position.copy(bike.position);
  const references = new Map();
  for (const part of parts.values()) {
    const group = new THREE.Group();
    group.position.copy(part.base);
    for (const mesh of own(part)) {
      const reference = new THREE.Mesh(mesh.geometry.clone(),mesh.material.clone());
      reference.castShadow = reference.receiveShadow = true;
      group.add(reference);
    }
    references.set(part.id,group);
  }
  for (const part of parts.values()) (references.get(part.parent) ?? referenceBike).add(references.get(part.id));
  referenceBike.visible = false;
  scene.add(referenceBike);
  return { surfaces: meshes.length, triangles: Math.round(triangles) };
}

function setComparison(value) {
  if (!referenceBike) return;
  comparing = value;
  referenceBike.visible = value;
  bike.visible = !value;
  host.dataset.comparing = String(value);
  $("compare-original").setAttribute("aria-pressed",String(value));
  $("compare-original").textContent = value ? "Return to edited" : "Compare original";
  $("scene-caption").textContent = value ? "Original reconstruction · same camera" : activeContact ? "Edited geometry · illustrative only" : "Intact artist reconstruction";
  $("contact-label").hidden = value || !activeContact;
  contactMarker.visible = Boolean(activeContact) && !value;
  contactArrow.visible = contactMarker.visible;
  updateHandoff();
  dirty = true;
}

function stopContactTransition() {
  contactTransition = null;
  host.dataset.settled = "true";
  setComparison(false);
}

function placeAttached(part, snap = false) {
  if (part.released) return false;
  const target = part.base.clone().add(part.offset).add(part.responseOffset).addScaledVector(new THREE.Vector3(...part.spread),separation);
  const moving = part.group.position.distanceToSquared(target) > .0000001;
  if (moving) part.group.position.lerp(target,snap || reducedMotion.matches ? 1 : .2);
  return moving;
}

function fitView(view = "three-quarter") {
  bike.updateMatrixWorld(true);
  const inspected = view === "cockpit" ? parts.get("cockpit") : null;
  const visibleParts = inspected ? [inspected] : [...parts.values()];
  const box = new THREE.Box3();
  for (const part of visibleParts) for (const mesh of own(part)) box.expandByObject(mesh);
  const target = box.getCenter(new THREE.Vector3());
  const direction = inspected ? new THREE.Vector3(.08,.42,-1) : view === "side" ? new THREE.Vector3(1,.15,0) : view === "current" ? camera.position.clone().sub(orbit.target) : new THREE.Vector3(1,.2,.35);
  direction.normalize();
  camera.position.copy(target).add(direction);
  camera.lookAt(target);
  const inverseRotation = camera.quaternion.clone().invert();
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let distance = .5;
  for (const part of visibleParts) for (const mesh of own(part)) {
    const position = mesh.geometry.attributes.position;
    const step = Math.max(1,Math.floor(position.count / 300));
    for (let index = 0; index < position.count; index += step) {
      vertex.fromBufferAttribute(position,index).applyMatrix4(mesh.matrixWorld).sub(target).applyQuaternion(inverseRotation);
      distance = Math.max(distance,Math.abs(vertex.x) / (tangent * camera.aspect * .9) + vertex.z,Math.abs(vertex.y) / (tangent * .8) + vertex.z);
    }
  }
  camera.position.copy(target).addScaledVector(direction,distance);
  orbit.target.copy(target);
  orbit.update();
  dirty = true;
}

function revealScene() {
  if (embedded) parent.postMessage({ type: "motorcycle-scroll", top: 0 },location.origin);
  else host.scrollIntoView({ block: "start", behavior: "instant" });
}

function rebuildDynamics() {
  if (!dynamics) return;
  bike.updateMatrixWorld(true);
  const islands = new Map(), nextRoots = new Map();
  for (const part of parts.values()) {
    let root = part;
    while (!root.released && root.parent) root = parts.get(root.parent);
    nextRoots.set(part.id,root.id);
    if (!islands.has(root.id)) islands.set(root.id,[]);
    islands.get(root.id).push(part);
  }
  const specifications = [...islands].map(([id,members]) => {
    const root = parts.get(id), orientation = root.group.getWorldQuaternion(new THREE.Quaternion()), inverse = orientation.clone().invert();
    const origin = root.group.getWorldPosition(new THREE.Vector3());
    const center = new THREE.Vector3(); let mass = 0;
    const shapes = [];
    for (const part of members) {
      const box = new THREE.Box3();
      for (const mesh of own(part)) box.union(mesh.geometry.boundingBox);
      const partCenter = part.group.localToWorld(box.getCenter(new THREE.Vector3()));
      center.addScaledVector(partCenter,massFactors[part.id]); mass += massFactors[part.id];
      const boxes = part.id.includes("wheel") ? [box] : own(part).map(mesh => mesh.geometry.boundingBox);
      for (const bounds of boxes) {
        const size = bounds.getSize(new THREE.Vector3());
        if (size.lengthSq() < .000001) continue;
        const position = part.group.localToWorld(bounds.getCenter(new THREE.Vector3()));
        const rotation = part.group.getWorldQuaternion(new THREE.Quaternion());
        const wheel = part.id.includes("wheel");
        if (wheel) rotation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2));
        shapes.push({ kind:wheel ? "wheel" : "box", half:size.multiplyScalar(.5).max(new THREE.Vector3(.004,.004,.004)).toArray(), radius:Math.max(size.y,size.z), width:size.x * 2, position, rotation });
      }
    }
    center.divideScalar(mass);
    return { id,dynamic:root.released,mass,center:center.toArray(),quaternion:orientation.toArray(),originOffset:center.clone().sub(origin).applyQuaternion(inverse).toArray(),inherits:rigidRoots.get(id),shapes:shapes.map(shape => ({...shape,offset:shape.position.sub(center).applyQuaternion(inverse).toArray(),quaternion:inverse.clone().multiply(shape.rotation).toArray()})) };
  });
  if (standSpecification) specifications.push(standSpecification);
  dynamics.rebuild(specifications);
  rigidRoots = nextRoots;
}

function syncDynamics() {
  if (!dynamics) return;
  for (const part of parts.values()) if (part.released) {
    const pose = dynamics.pose(part.id);
    part.group.position.copy(bike.worldToLocal(new THREE.Vector3(...pose.position)));
    part.group.quaternion.fromArray(pose.quaternion).premultiply(bike.getWorldQuaternion(new THREE.Quaternion()).invert());
    part.moving = pose.moving;
  }
  bike.updateMatrixWorld(true);
}

function addInspectionStand() {
  const guard = parts.get("frame").meshes.find(mesh => /BASH/.test(mesh.name));
  if (!guard) return;
  const box = new THREE.Box3().setFromObject(guard), center = box.getCenter(new THREE.Vector3());
  const top = box.min.y, shapes = [];
  const steel = new THREE.MeshStandardMaterial({ color:0x687b81,metalness:.7,roughness:.5 });
  const rubber = new THREE.MeshStandardMaterial({ color:0x192b31,roughness:.95 });
  function block(size,position,material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),material);
    mesh.position.fromArray(position); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    shapes.push({ kind:"box",half:size.map(value=>value/2),offset:position,quaternion:[0,0,0,1] });
  }
  block([.25,.025,.34],[center.x,top-.0125,center.z],rubber);
  for (const x of [-.10,.10]) for (const z of [-.135,.135]) block([.018,top-.04,.018],[center.x+x,top/2,center.z+z],steel);
  for (const x of [-.11,.11]) block([.055,.02,.4],[center.x+x,.01,center.z],steel);
  standSpecification = { id:"inspection-stand",dynamic:false,mass:0,center:[0,0,0],quaternion:[0,0,0,1],originOffset:[0,0,0],shapes };
}

function releasePart(part, source = "button") {
  stopContactTransition();
  if (part.released || part.id === "frame") return;
  bike.attach(part.group);
  part.released = true;
  part.moving = true;
  rebuildDynamics();
  if (reducedMotion.matches && source !== "pointer travel") {
    dynamics.settle(); syncDynamics();
  }
  record("connection released",part,{ source });
  announce(`${part.name} released. Attached child assemblies travel with it.`);
  if (source === "button" || source === "range") revealScene();
  updateInspector();
  dirty = true;
}

function clearDeformation() {
  for (const item of parts.values()) {
    const changed = item.editedSurfaces > 0;
    item.responseOffset.set(0,0,0); item.dentEdit = null; item.dentAmount = 0; item.editedSurfaces = 0;
    if (changed) for (const mesh of own(item)) { mesh.geometry.attributes.position.array.set(mesh.userData.original); refreshGeometry(mesh,true); }
    placeAttached(item,true);
  }
  activeContact = null;
  if (contactMarker) { contactMarker.visible = false; contactArrow.visible = false; }
  $("contact-label").hidden = true;
  for (const button of document.querySelectorAll("[data-contact]")) button.setAttribute("aria-pressed","false");
  $("scene-caption").textContent = "Intact artist reconstruction";
}

function restorePart(part) {
  if (activeContact === part) clearDeformation();
  const parent = parts.get(part.parent);
  (parent?.group ?? bike).add(part.group);
  part.group.position.copy(part.base);
  part.group.quaternion.identity();
  part.offset.set(0,0,0);
  part.released = false;
  part.moving = false;
  part.pullAmount = part.dentAmount = part.editedSurfaces = 0;
  part.dentEdit = null;
  for (const mesh of own(part)) {
    mesh.geometry.attributes.position.array.set(mesh.userData.original);
    refreshGeometry(mesh,true);
  }
  placeAttached(part,true);
}

function restoreTree(part) {
  restorePart(part);
  for (const child of parts.values()) if (child.parent === part.id) restoreTree(child);
}

function refreshGeometry(mesh, restoreNormals = false) {
  mesh.geometry.attributes.position.needsUpdate = true;
  if (restoreNormals) {
    mesh.geometry.attributes.normal.array.set(mesh.userData.originalNormals);
    mesh.geometry.attributes.normal.needsUpdate = true;
  } else mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
}

function deformationEdit(part, worldPoint, worldNormal) {
  part.group.updateWorldMatrix(true,false);
  const inverse = part.group.matrixWorld.clone().invert();
  const profile = responseFor(part.id);
  const center = worldPoint.clone().applyMatrix4(inverse);
  const normal = worldNormal.clone().transformDirection(inverse);
  const size = part.bounds.getSize(new THREE.Vector3()).toArray();
  const axis = profile.kind === "beam" && part.id === "fork" ? 1 : size.indexOf(Math.max(...size));
  const low = part.bounds.min.toArray()[axis], high = part.bounds.max.toArray()[axis];
  const anchor = profile.kind === "beam" ? high : Math.abs(center.toArray()[axis] - low) > Math.abs(center.toArray()[axis] - high) ? low : high;
  if (profile.kind === "beam") { normal.setComponent(axis,0); if (normal.lengthSq() < .01) normal.set(0,0,1); normal.normalize(); }
  return { center, normal, profile, axis, anchor, span: high - low, worldPoint: worldPoint.clone(), worldNormal: worldNormal.clone() };
}

function beginDent(part, worldPoint, worldNormal) {
  clearDeformation();
  part.dentEdit = deformationEdit(part,worldPoint,worldNormal);
  activeContact = part;
  contactMarker.position.copy(worldPoint); contactMarker.visible = true;
  $("contact-label").hidden = false;
  $("contact-part").textContent = part.name;
  $("scene-caption").textContent = "Edited geometry · illustrative only";
  if (part.id === "front-wheel" && !part.released && !parts.get("fork").released) parts.get("fork").dentEdit = deformationEdit(parts.get("fork"),worldPoint,worldNormal);
}

function centeredDent(part) {
  clearDeformation();
  part.group.updateWorldMatrix(true,true);
  const center = new THREE.Box3().setFromObject(part.group).getCenter(new THREE.Vector3());
  let best, bestDistance = Infinity;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const mesh of own(part)) {
    const geometry = mesh.geometry, position = geometry.attributes.position;
    const count = geometry.index?.count ?? position.count;
    const step = Math.max(3,Math.floor(count / 900) * 3);
    for (let index = 0; index < count; index += step) {
      const indices = [0,1,2].map(offset => geometry.index ? geometry.index.getX(index + offset) : index + offset);
      a.fromBufferAttribute(position,indices[0]).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position,indices[1]).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position,indices[2]).applyMatrix4(mesh.matrixWorld);
      const point = a.clone().add(b).add(c).multiplyScalar(1/3);
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (normal.dot(camera.position.clone().sub(point)) <= 0) continue;
      const distance = point.distanceToSquared(center);
      if (distance < bestDistance) { bestDistance = distance; best = { point,normal }; }
    }
  }
  if (!best) return false;
  beginDent(part,best.point,best.normal);
  return true;
}

function applyShape(part, amount, depthScale = 1) {
  const edit = part.dentEdit;
  const center = edit.center.toArray();
  let changed = 0;
  for (const mesh of own(part)) {
    const position = mesh.geometry.attributes.position;
    const original = mesh.userData.original;
    let affected = false;
    for (let index = 0; index < position.count; index++) {
      vertex.fromArray(original,index * 3);
      const weight = responseWeight(vertex.toArray(),center,edit.profile,edit.axis,edit.anchor,edit.span);
      const tireScale = edit.profile.kind === "wheel" && !/TIRE/i.test(mesh.name) ? .55 : 1;
      vertex.addScaledVector(edit.normal,-edit.profile.depth * depthScale * amount / 100 * weight * tireScale);
      position.setXYZ(index,vertex.x,vertex.y,vertex.z);
      if (weight * amount * edit.profile.depth > .00001) affected = true;
    }
    if (affected) changed++;
    refreshGeometry(mesh,amount === 0);
  }
  if (edit.profile.kind === "beam") for (const child of parts.values()) if (child.parent === part.id && !child.released) {
    const weight = responseWeight(child.base.toArray(),edit.center.toArray(),edit.profile,edit.axis,edit.anchor,edit.span);
    child.responseOffset.copy(edit.normal).multiplyScalar(-edit.profile.depth * depthScale * amount / 100 * weight);
    placeAttached(child,true);
  }
  part.dentAmount = amount;
  part.editedSurfaces = changed;
}

function deform(part, amount) {
  setComparison(false);
  if ((activeContact !== part || !part.dentEdit) && !centeredDent(part)) return;
  if (responseFor(part.id).kind === "rigid") { announce(`${part.name} is a rigid reference. Its contact can be recorded; no internal failure is modelled.`); return; }
  applyShape(part,amount);
  if (part.id === "front-wheel" && parts.get("fork").dentEdit) applyShape(parts.get("fork"),amount,.65);
  revision++;
  updateContactMarker();
  updateInspector();
  dirty = true;
}

function updateContactMarker() {
  if (!activeContact?.dentEdit || comparing) return;
  const part = activeContact, edit = part.dentEdit;
  const center = edit.center.toArray();
  const weight = responseWeight(center,center,edit.profile,edit.axis,edit.anchor,edit.span);
  part.group.updateWorldMatrix(true,false);
  contactMarker.position.copy(edit.center).addScaledVector(edit.normal,-edit.profile.depth * part.dentAmount / 100 * weight).applyMatrix4(part.group.matrixWorld);
  const normal = edit.normal.clone().transformDirection(part.group.matrixWorld);
  contactArrow.position.copy(contactMarker.position).addScaledVector(normal,.14);
  contactArrow.setDirection(normal.negate());
  contactArrow.visible = true;
}

function updateHandoff() {
  if (!$("live-observations")) return;
  $("scene-caption").textContent = comparing ? "Original reconstruction · same camera" : activeContact ? "Edited geometry · illustrative only" : [...parts.values()].some(part => part.released) ? "Released assembly · frame fixed on stand" : "Frame fixed on inspection stand";
  const observations = sceneObservations([...parts.values()].map(part => ({ name: part.name, released: part.released, deformed: part.editedSurfaces > 0, contacted: activeContact === part && responseFor(part.id).kind === "rigid", response: responseFor(part.id).description })));
  $("live-observations").textContent = observations.join(" ");
  const hasCapture = Boolean(capture);
  const stale = hasCapture && capture.revision !== revision;
  const busy = Boolean(contactTransition || drag || [...parts.values()].some(part => part.moving));
  $("capture-scene").disabled = $("capture-quick").disabled = !ready || busy || comparing;
  $("compare-original").disabled = !ready || busy;
  $("capture-state").textContent = stale ? "Scene changed since capture — capture again to update the handoff." : hasCapture ? "Scene captured. Source and capture time are preserved." : "Edit the machine, then capture the scene for the handoff.";
  $("capture-state").dataset.stale = String(stale);
  if (stale) $("handoff-status").textContent = "Scene changed after this capture. Capture again before copying or printing the handoff.";
  $("copy-handoff").disabled = !hasCapture || stale;
  $("print-handoff").disabled = !hasCapture || stale;
  $("review-medical").disabled = !hasCapture || stale;
  if (embedded && reviewSentRevision !== null && revision !== reviewSentRevision) {
    parent.postMessage({type:"motorcycle-medical-review-stale"},location.origin);
    reviewSentRevision = null;
  }
  const report = $("rider-report").checked;
  $("live-rider").textContent = report ? "Fictional rider reports headache and dizziness. No examination result supplied." : "No report supplied. Damage does not fill this field.";
  $("rider-observation").textContent = report ? "Fictional rider reports headache and dizziness at first contact. No examination result supplied." : "Not supplied. Symptoms, head contact and loss of consciousness remain unknown.";
  if (hasCapture) $("handoff-text").textContent = handoffText(capture,report);
}

function captureScene() {
  if (!ready || comparing || contactTransition || drag || [...parts.values()].some(part => part.moving)) return;
  updateContactMarker();
  renderer.render(scene,camera);
  capture = { revision, clock: "elapsed milliseconds since study module initialization", capturedAt: new Date().toISOString(), elapsedMs: Math.round(performance.now() - started), observations: sceneObservations([...parts.values()].map(part => ({ name: part.name, released: part.released, deformed: part.editedSurfaces > 0, contacted: activeContact === part && responseFor(part.id).kind === "rigid", response: responseFor(part.id).description }))), contact: activeContact?.dentEdit ? { assembly: activeContact.id, point: activeContact.dentEdit.worldPoint.toArray(), normal: activeContact.dentEdit.worldNormal.toArray(), pointPhase: "start of current contact study, before deformation", capturedMaterialPoint: contactMarker.position.toArray(), frame: "scene world; uncalibrated model units" } : null };
  capture.presentation = { explodedDisplayPercent: Math.round(separation * 100), camera: camera.position.toArray(), target: orbit.target.toArray() };
  capture.motionModel = { engine:"cannon-es 0.20.0",basis:"authored relative masses and simplified collision proxies; no measured Honda weights or calibrated crash mechanics",frameSupport:"fixed inspection stand",releasedAssemblies:[...parts.values()].filter(part=>part.released).map(part=>({id:part.id,position:part.group.getWorldPosition(new THREE.Vector3()).toArray(),quaternion:part.group.getWorldQuaternion(new THREE.Quaternion()).toArray()})) };
  if (separation > 0) capture.observations.push(`Exploded inspection display at ${Math.round(separation * 100)}%; this separation is not a damage observation.`);
  $("capture-image").src = renderer.domElement.toDataURL("image/jpeg",.8);
  $("capture-image").hidden = false;
  $("capture-time").textContent = `3D scene · captured ${new Date(capture.capturedAt).toLocaleString(undefined,{timeZoneName:"short"})} · study +${(capture.elapsedMs / 1000).toFixed(1)} s. Not an incident clock.`;
  $("captured-observations").textContent = capture.observations.join(" ");
  $("capture-provenance").textContent = JSON.stringify(capture,null,2);
  $("handoff-status").textContent = "Scene captured. Add a separate fictional rider report if useful, then copy or print the demonstration.";
  updateHandoff();
  $("handoff-paper").focus({ preventScroll: true });
  if (embedded) parent.postMessage({ type: "motorcycle-scroll", top: $("handoff-paper").offsetTop },location.origin);
  else $("handoff-paper").scrollIntoView({ block: "start", behavior: "instant" });
}

function hitAt(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,-(event.clientY - rect.top) / rect.height * 2 + 1);
  raycaster.setFromCamera(pointer,camera);
  bike.updateMatrixWorld(true);
  return raycaster.intersectObject(bike,true).find(hit => hit.object.userData.assembly);
}

function restContact(hit) {
  const mesh = hit.object, indices = [hit.face.a,hit.face.b,hit.face.c];
  const current = indices.map(index => new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,index));
  const localPoint = mesh.worldToLocal(hit.point.clone());
  const weights = new THREE.Triangle(...current).getBarycoord(localPoint,new THREE.Vector3());
  if (!weights) return { point: hit.point.clone(), normal: hit.face.normal.clone().transformDirection(mesh.matrixWorld) };
  const original = indices.map(index => new THREE.Vector3().fromArray(mesh.userData.original,index * 3));
  const point = original[0].clone().multiplyScalar(weights.x).addScaledVector(original[1],weights.y).addScaledVector(original[2],weights.z).applyMatrix4(mesh.matrixWorld);
  const normal = new THREE.Triangle(...original).getNormal(new THREE.Vector3()).transformDirection(mesh.matrixWorld);
  return { point,normal };
}

function pointerDown(event) {
  if (!ready || comparing || mode === "orbit" || !event.isPrimary || event.button !== 0) return;
  stopContactTransition();
  const hit = hitAt(event);
  if (!hit) return;
  const part = parts.get(hit.object.userData.assembly);
  selectPart(part);
  if (mode === "pull" && part.id === "frame") { announce("The inspection stand holds the frame. Choose another assembly to pull."); return; }
  const normal = camera.getWorldDirection(new THREE.Vector3());
  drag = { id: event.pointerId, pointerType: event.pointerType, part, point: hit.point.clone(), normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld), startY: event.clientY, time: performance.now(), plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal,hit.point), worldStart: part.group.getWorldPosition(new THREE.Vector3()), end: hit.point.clone(), offset: part.offset.clone() };
  if (mode === "pull" && parts.get(rigidRoots.get(part.id))?.released) dynamics.startGrab(rigidRoots.get(part.id),hit.point.toArray());
  if (mode === "pull") record("assembly grabbed",part,{ source:"pointer",pointerType:event.pointerType,contactPoint:hit.point.toArray(),pointFrame:"scene world" });
  if (mode === "dent") {
    const contact = restContact(hit);
    const localPoint = part.group.worldToLocal(contact.point.clone());
    const localNormal = contact.normal.clone().transformDirection(part.group.matrixWorld.clone().invert());
    clearDeformation(); part.group.updateWorldMatrix(true,false);
    const point = part.group.localToWorld(localPoint);
    const normal = localNormal.transformDirection(part.group.matrixWorld);
    drag.point.copy(point); drag.normal.copy(normal); beginDent(part,point,normal);
    revision++;
    updateHandoff();
  }
  renderer.domElement.setPointerCapture(event.pointerId);
  updateHandoff();
}

function pointerMove(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const part = drag.part;
  if (mode === "dent") {
    deform(part,Math.round(clamp((event.clientY - drag.startY) / 1.4,0,100)));
    return;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,-(event.clientY - rect.top) / rect.height * 2 + 1);
  raycaster.setFromCamera(pointer,camera);
  const point = raycaster.ray.intersectPlane(drag.plane,new THREE.Vector3());
  if (!point) return;
  drag.end.copy(point);
  const delta = point.clone().sub(drag.point).clampLength(0,1.5);
  if (!parts.get(rigidRoots.get(part.id))?.released && delta.length() > .18) {
    releasePart(part,"pointer travel");
    dynamics.startGrab(part.id,drag.point.toArray());
  }
  if (parts.get(rigidRoots.get(part.id))?.released) {
    dynamics.moveGrab(point.toArray());
  } else {
    const distance = Math.min(delta.length(),.045);
    part.offset.copy(drag.offset).add(delta.transformDirection(part.group.parent.matrixWorld.clone().invert()).multiplyScalar(distance));
    placeAttached(part);
  }
  part.pullAmount = Math.round(clamp(point.distanceTo(drag.point) / .18 * 100,0,100));
  updateInspector();
  dirty = true;
}

function endDrag(event, cancelled = false) {
  if (!drag || event.pointerId !== drag.id) return;
  const gesture = drag;
  drag = null;
  const part = gesture.part;
  if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
  if (mode === "dent") {
    record(part.dentAmount > 0 ? "local deformation" : "surface contact",part,{ source: "pointer", pointerType: gesture.pointerType, amountPercent: part.dentAmount, point: gesture.point.toArray(), normal: gesture.normal.toArray(), pointFrame: "scene world", cancelled });
    announce(`${part.name}: local deformation ${part.dentAmount}%.`);
  } else if (parts.get(rigidRoots.get(part.id))?.released) {
    const delta = gesture.end.clone().sub(gesture.point);
    dynamics.drop();
    if (reducedMotion.matches) { dynamics.settle(); syncDynamics(); }
    record("released assembly moved",part,{ source: "pointer", pointerType: gesture.pointerType, modelTravel: delta.length(), contactPoint: gesture.point.toArray(), pointFrame: "scene world", cancelled });
  } else {
    record("assembly pulled",part,{ source: "pointer", pointerType: gesture.pointerType, modelTravel: part.offset.length(), contactPoint: gesture.point.toArray(), pointFrame: "scene world", cancelled });
    part.offset.set(0,0,0);
    part.pullAmount = 0;
    announce(`${part.name} returned to its visual connection.`);
  }
  rebuildDynamics();
  if (reducedMotion.matches) { dynamics.settle(); syncDynamics(); }
  if (mode === "pull") fitView("current");
  updateInspector();
  dirty = true;
}

function bindControls() {
  for (const button of document.querySelectorAll("button[data-mode]")) button.addEventListener("click",() => setMode(button.dataset.mode));
  for (const button of document.querySelectorAll("[data-view]")) button.addEventListener("click",() => fitView(button.dataset.view));
  $("fit-view").addEventListener("click",() => fitView("current"));
  $("compare-original").addEventListener("click",() => setComparison(!comparing));
  $("part-select").addEventListener("change",event => { stopContactTransition(); selectPart(parts.get(event.target.value)); announce(`${selected.name} selected.`); });
  $("explode").addEventListener("input",event => {
    stopContactTransition();
    separation = clamp(Number(event.target.value) / 100,0,1);
    $("explode-value").textContent = `${Math.round(separation * 100)}%`;
    for (const part of parts.values()) placeAttached(part,true);
    revision++; updateHandoff();
    rebuildDynamics(); fitView("current");
  });
  $("explode").addEventListener("change",() => { record("assembly separation",null,{ amountPercent: Math.round(separation * 100), source: "range" }); announce(`Assembly separation: ${Math.round(separation * 100)}%.`); });
  $("pull").addEventListener("input",event => {
    stopContactTransition();
    if (!selected || selected.released || selected.id === "frame") return;
    const amount = clamp(Number(event.target.value),0,100);
    selected.pullAmount = amount;
    selected.offset.fromArray(selected.spread).normalize().multiplyScalar(amount / 100 * .5);
    placeAttached(selected,true);
    if (amount === 100) releasePart(selected,"range");
    updateInspector();
    revision++; updateHandoff();
    dirty = true;
  });
  $("pull").addEventListener("change",() => { record("assembly pulled",selected,{ source: "range", amountPercent: selected.pullAmount }); if (!selected.released) announce(`${selected.name}: pull travel ${selected.pullAmount}%.`); });
  $("dent").addEventListener("input",event => { stopContactTransition(); deform(selected,clamp(Number(event.target.value),0,100)); });
  $("dent").addEventListener("change",() => {
    record("local deformation",selected,{ source: "range", amountPercent: selected.dentAmount, modelPoint: selected.dentEdit?.center.toArray(), pointFrame: "selected assembly local" });
    announce(`${selected.name}: local deformation ${selected.dentAmount}%.`);
    rebuildDynamics(); revealScene();
  });
  $("detach").addEventListener("click",() => releasePart(selected));
  $("repair").addEventListener("click",() => { stopContactTransition(); restoreTree(selected); rebuildDynamics(); record("assembly restored",selected); announce(`${selected.name} and its child assemblies restored.`); updateInspector(); dirty = true; });
  $("reset").addEventListener("click",() => {
    stopContactTransition();
    separation = 0;
    $("explode").value = "0";
    $("explode-value").textContent = "0%";
    restoreTree(parts.get("frame"));
    rebuildDynamics();
    setMode("orbit");
    selectPart(parts.get("front-fender") ?? parts.get("fork"));
    fitView();
    record("all assemblies reset",null);
    announce("The motorcycle is reassembled. All surface edits have been cleared.");
  });
  for (const button of document.querySelectorAll("[data-contact]")) button.addEventListener("click",() => {
    stopContactTransition();
    const part = parts.get(button.dataset.contact);
    separation = 0; $("explode").value = "0"; $("explode-value").textContent = "0%";
    restoreTree(parts.get("frame"));
    clearDeformation();
    rebuildDynamics();
    selectPart(part);
    part.group.updateWorldMatrix(true,false);
    if (part.id.includes("wheel")) {
      const direction = part.id === "front-wheel" ? 1 : -1;
      const point = new THREE.Vector3(0,0,direction > 0 ? part.bounds.max.z : part.bounds.min.z).applyMatrix4(part.group.matrixWorld);
      const normal = new THREE.Vector3(0,0,direction).transformDirection(part.group.matrixWorld);
      beginDent(part,point,normal);
    } else centeredDent(part);
    setMode("dent"); fitView(part.id === "shrouds" ? "three-quarter" : "side");
    for (const study of document.querySelectorAll("[data-contact]")) study.setAttribute("aria-pressed",String(study === button));
    record("contact study",part,{ source: "preset", amountPercent: 80, point: part.dentEdit.worldPoint.toArray(), normal: part.dentEdit.worldNormal.toArray(), pointFrame: "scene world" });
    if (reducedMotion.matches) deform(part,80);
    else { contactTransition = { part, started: performance.now() }; host.dataset.settled = "false"; updateHandoff(); }
    announce(`${part.name} contact illustrated. Compare the original or capture the changed scene for the handoff.`);
    revealScene();
  });
  $("capture-scene").addEventListener("click",captureScene);
  $("capture-quick").addEventListener("click",captureScene);
  $("rider-report").addEventListener("change",updateHandoff);
  $("review-medical").textContent = embedded ? "Use scene in medical review" : "Open FIA review · scene stays here";
  $("review-medical").addEventListener("click",() => {
    if (!capture || capture.revision !== revision) return;
    if (!embedded) { location.assign("/work/motorsport-neurotrauma-toolkit#fia-review"); return; }
    reviewSentRevision = capture.revision;
    parent.postMessage({type:"motorcycle-medical-review",capturedAt:capture.capturedAt,observations:capture.observations},location.origin);
  });
  $("return-to-scene").addEventListener("click",() => { renderer.domElement.focus({ preventScroll: true }); revealScene(); });
  $("print-handoff").addEventListener("click",() => window.print());
  $("copy-handoff").addEventListener("click",async () => {
    try { await navigator.clipboard.writeText(handoffText(capture,$("rider-report").checked)); $("handoff-status").textContent = "Fictional handoff copied with provenance and limitations."; }
    catch { $("handoff-text").hidden = false; $("handoff-status").textContent = "Copy is unavailable. Select the complete record below."; }
  });
  $("export-record").addEventListener("click",() => {
    bike.updateMatrixWorld(true);
    const data = { schemaVersion: 1, project: "Motorcycle Mechanism Lab", recordedAt: new Date().toISOString(), clock: "elapsed milliseconds since study module initialization", historyScope: "latest 100 actions in this tab", coordinateFrame: { name: "scene world", handedness: "right", up: "+Y", units: "source model units, not a measured distance" }, asset: { title: "(FREE) Honda CRF 450", author: "Jacobdesigns", source: "https://sketchfab.com/3d-models/free-honda-crf-450-c80f0e732e844580af412958c9d67315", license: "CC BY 4.0" }, scope: "Illustrative mesh and assembly edits in model coordinates. Not measured forces, material failure, a crash reconstruction or a clinical record.", handoffCapture: capture, assemblySeparation: separation, actions, assemblies: [...parts.values()].map(part => ({ id: part.id, released: part.released, modelPosition: part.group.getWorldPosition(new THREE.Vector3()).toArray(), deformationSettingPercent: part.dentAmount })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{ type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = "motorcycle-scene-record.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown",pointerDown);
  canvas.addEventListener("pointermove",pointerMove);
  canvas.addEventListener("pointerup",event => endDrag(event));
  canvas.addEventListener("pointercancel",event => endDrag(event,true));
  canvas.addEventListener("lostpointercapture",event => endDrag(event,true));
  canvas.addEventListener("keydown",event => {
    if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","-","="].includes(event.key)) return;
    event.preventDefault();
    const offset = camera.position.clone().sub(orbit.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    if (event.key === "ArrowLeft") spherical.theta -= .1;
    if (event.key === "ArrowRight") spherical.theta += .1;
    if (event.key === "ArrowUp") spherical.phi = clamp(spherical.phi - .1,.1,Math.PI - .1);
    if (event.key === "ArrowDown") spherical.phi = clamp(spherical.phi + .1,.1,Math.PI - .1);
    if (event.key === "+" || event.key === "=") spherical.radius = Math.max(.2,spherical.radius * .9);
    if (event.key === "-") spherical.radius = Math.min(12,spherical.radius * 1.1);
    camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(spherical));
    orbit.update(); dirty = true;
  });
}

function tick(time) {
  const dt = Math.min((time - previousFrame) / 1000 || .016,1/30);
  previousFrame = time;
  if (!visible || document.hidden || !ready) return;
  let moving = false;
  if (contactTransition) {
    const { part,started } = contactTransition;
    const progress = clamp((time - started) / 650,0,1);
    deform(part,Math.round(80 * (1 - (1 - progress) ** 4)));
    if (progress === 1) { contactTransition = null; host.dataset.settled = "true"; updateHandoff(); }
  }
  const wasMoving = [...parts.values()].some(part => part.moving);
  moving = dynamics.step(dt); syncDynamics();
  if (wasMoving !== [...parts.values()].some(part => part.moving)) updateHandoff();
  for (const part of parts.values()) if (placeAttached(part)) moving = true;
  const grip = dynamics.grabPoints();
  gripLine.visible = Boolean(grip) && !comparing;
  if (grip) { gripLine.geometry.attributes.position.array.set([...grip.anchor,...grip.target]); gripLine.geometry.attributes.position.needsUpdate = true; }
  if (orbit.update()) dirty = true;
  if (dirty || moving) { updateContactMarker(); renderer.render(scene,camera); dirty = false; }
}

async function initialize() {
  $("load-status").hidden = false;
  $("asset-stat").textContent = "Loading local model…";
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-label","Editable Honda CRF450 assembly. Arrow keys orbit; plus and minus zoom. Use the assembly controls below for keyboard editing.");
  host.prepend(canvas);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08131b);
  scene.fog = new THREE.Fog(0x08131b,5,13);
  camera = new THREE.PerspectiveCamera(34,1,.025,50);
  orbit = new OrbitControls(camera,canvas);
  orbit.enableDamping = !reducedMotion.matches;
  orbit.minDistance = .2;
  orbit.maxDistance = 12;
  orbit.maxPolarAngle = Math.PI * .9;
  orbit.addEventListener("change",() => { dirty = true; });
  reducedMotion.addEventListener("change",() => {
    orbit.enableDamping = !reducedMotion.matches;
    if (reducedMotion.matches && contactTransition) {
      const part = contactTransition.part; stopContactTransition(); deform(part,80);
    }
    if (reducedMotion.matches && dynamics && !drag) { dynamics.settle(); syncDynamics(); updateHandoff(); }
    dirty = true;
  });
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment,.04).texture;
  scene.environmentIntensity = .7;
  environment.dispose(); pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xd9edf4,0x18313b,.85));
  const key = new THREE.DirectionalLight(0xfff0de,2.6);
  key.position.set(-3,5,3); key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -4;
  key.shadow.camera.right = key.shadow.camera.top = 4;
  key.shadow.normalBias = .02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc3e5f0,1.8);
  rim.position.set(3,2,-3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.ShadowMaterial({ color: 0x000000, opacity: .35 }));
  floor.rotation.x = -Math.PI/2; floor.position.y = -.008; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(24,80,0x317f84,0x173a44);
  grid.position.y = -.004; grid.material.transparent = true; grid.material.opacity = .27; scene.add(grid);
  contactMarker = new THREE.Mesh(new THREE.SphereGeometry(.014,16,12),new THREE.MeshBasicMaterial({ color: 0xffb081, depthTest: false }));
  contactMarker.renderOrder = 5; contactMarker.visible = false; scene.add(contactMarker);
  contactArrow = new THREE.ArrowHelper(new THREE.Vector3(0,0,-1),new THREE.Vector3(),.12,0xffb081,.035,.022);
  for (const child of contactArrow.children) { child.material.depthTest = false; child.renderOrder = 5; }
  contactArrow.visible = false; scene.add(contactArrow);
  gripLine = new THREE.Line(new THREE.BufferGeometry().setAttribute("position",new THREE.BufferAttribute(new Float32Array(6),3)),new THREE.LineBasicMaterial({ color:0xa4dfd0,depthTest:false }));
  gripLine.frustumCulled = false; gripLine.renderOrder = 6; gripLine.visible = false; scene.add(gripLine);
  const source = await new GLTFLoader().loadAsync("./model/scene.gltf");
  const stats = assembleModel(source.scene);
  addInspectionStand();
  dynamics = new AssemblyDynamics(); rebuildDynamics();
  $("asset-stat").textContent = `${parts.size} assemblies / ${stats.surfaces} surfaces`;
  $("part-select").replaceChildren(...assemblies.filter(part => parts.has(part.id)).map(part => { const option = document.createElement("option"); option.value = part.id; option.textContent = part.name; return option; }));
  for (const control of document.querySelectorAll("button:disabled,input:disabled,select:disabled")) control.disabled = false;
  $("export-record").disabled = true;
  bindControls();
  setMode("orbit");
  selectPart(parts.get("front-fender") ?? parts.get("fork"));
  new ResizeObserver(() => {
    renderer.setSize(host.clientWidth,host.clientHeight);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    fitView(); dirty = true;
  }).observe(host);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) dirty = true; }).observe(host);
  canvas.addEventListener("webglcontextlost",event => { event.preventDefault(); host.dataset.ready = "false"; $("asset-stat").textContent = "3D paused"; $("load-status").hidden = false; $("load-status").textContent = "3D paused. Reload this page to restore the scene; source and methods remain available below."; ready = false; for (const control of document.querySelectorAll("button,input,select")) control.disabled = true; });
  ready = true;
  host.dataset.settled = "true";
  host.dataset.ready = "true";
  $("load-status").hidden = true;
  announce("Rotate to inspect, or choose Deform and drag on a surface. Capture an observation when ready.");
  renderer.setSize(host.clientWidth,host.clientHeight);
  camera.aspect = host.clientWidth / host.clientHeight; camera.updateProjectionMatrix();
  fitView();
  renderer.setAnimationLoop(tick);
  updateHandoff();
  // Expose scene state for real-renderer browser checks.
  window.motorcycleLab = { parts, camera, orbit, renderer, stats, actions, dynamics, get rigidRoots() { return rigidRoots; }, get selected() { return selected; }, contactMarker, get comparing() { return comparing; }, get referenceBike() { return referenceBike; }, get capture() { return capture; } };
}

initialize().catch(error => {
  console.error("Motorcycle model could not load:",error);
  renderer?.dispose();
  renderer?.domElement.remove();
  host.dataset.ready = "false";
  $("asset-stat").textContent = "Static model preview";
  for (const control of document.querySelectorAll("button,input,select")) control.disabled = true;
  $("load-status").textContent = "Interactive 3D is unavailable. The model preview, sources and methods remain available. Reload to try again.";
  announce("3D is unavailable on this device. No model edits have been applied.");
});

if (embedded) {
  let resizePending = false;
  new ResizeObserver(() => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => { resizePending = false; parent.postMessage({ type: "motorcycle-height", height: document.body.scrollHeight },location.origin); });
  }).observe(document.body);
}
