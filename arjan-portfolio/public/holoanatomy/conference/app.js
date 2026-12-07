import * as THREE from "three";
import { ShoulderScene } from "./scene.js";
import { CutStroke } from "./cut-stroke.js";
import { measureDevice, reviewReport } from './review.js';
import { bindInteraction, gripHit } from "./interaction.js";
import { MUSCLE_DEFINITIONS, ELASTIC_DEFINITIONS, deformationOwner, MECHANICS_NOTICE, anatomicalDefinition } from "./anatomy.js";
import {
  createState,
  DISSECTION, SURFACE_STAGES, dissectionIds, dissect,
  EXPOSURE_GOALS, exposureComplete, observeExposure,
  ATLAS_GROUPS,
  ATLAS_IDS,
  ATLAS_VIEWS,
  atlasViewFor,
  visibility,
  PRESETS,
  SITS,
  CURRICULUM,
  CUFF_COLORS,
  LESSON,
  learningIds, learningView, curriculumFor, lessonFor, studyFor, lessonTargets, observeLesson, lessonReady,
  SOURCES,
  FUNCTION_STUDIES,
  QUIZ_LENGTH,
  quizComplete,
  quizSummary, quizFeedback, quizReview, revealQuiz,
  stage,
  undoStage,
  reassemble,
  question,
  answer,
  nextQuestion,
  layoutLabels,
} from "./model.js";
const $ = (id) => document.getElementById(id),
  state = createState();
let scene, specimenInput;
const pins = new Set();
const viewsKey = "holoanatomy.shoulder.views.v1";
let savedViews = [];
let detailsOpen = false, soundEnabled = false, hapticsEnabled = false, audio;
let deviceCheck = null;
function tactile(kind) {
  if (hapticsEnabled && !matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.(kind === "hold" ? 12 : 6);
  if (!soundEnabled) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    void audio.resume();
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.type="sine";tone.frequency.setValueAtTime(kind === "grab" ? 210 : 145, audio.currentTime);
    gain.gain.setValueAtTime(.018,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.055);
    tone.connect(gain).connect(audio.destination);tone.start();tone.stop(audio.currentTime+.06);
  } catch { /* Sound is optional; visual contact feedback always remains available. */ }
}
function cancelGrab() { specimenInput?.cancel(); }
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const name = (id) => curriculumFor(id)?.name || scene?.parts.get(id)?.name || id;
function fail(message) {
  $("loading").hidden = true;
  $("error").hidden = false;
  $("error-message").textContent = message;
}
window.addEventListener("shoulder-error", (e) => fail(e.detail));

function initialize() {
  $("view-select").innerHTML = Object.entries(PRESETS)
    .filter(([id])=>!id.startsWith('atlas_')||ATLAS_VIEWS[id])
    .map(([id, p]) => `<option value="${id}" ${ATLAS_VIEWS[id] && scene.atlasError ? "disabled" : ""}>${p.label}</option>`)
    .join("");
  $("view-select").onchange = (e) => {
    if (ATLAS_VIEWS[e.target.value]) { openAtlas(e.target.value); return; }
    if (state.dissection.active) setMode("explore");
    state.selected = null;
    state.isolated = false;
    reassemble(state);
    const view=state.sourceStudy&&['learn','quiz'].includes(state.mode)?learningView(state,e.target.value):e.target.value;
    if(!view){openAtlas('atlas_neurovascular');return;}
    scene.applyView(view);
    renderPanel();
  };
  document
    .querySelectorAll("#mode-controls [data-mode]")
    .forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  $("depth-select").innerHTML = SURFACE_STAGES.map((stage,i)=>`<option value="${i}">${i+1} · ${stage.title}</option>`).join('')+'<option value="study">Guided observations</option>';
  $("depth-select").onchange=()=>{
    cancelGrab();const d=state.dissection;
    d.depth=$("depth-select").value==='study'?null:Number($("depth-select").value);
    state.selected=null;state.isolated=false;
    $("feedback").textContent=Number.isInteger(d.depth)?SURFACE_STAGES[d.depth].task:DISSECTION[d.step].task;
    scene.refresh();renderPanel();
  };
  for (const [id, offset] of [["depth-prev", -1], ["depth-next", 1]]) {
    $(id).onclick = () => {
      $("depth-select").value = String((state.dissection.depth ?? -1) + offset);
      $("depth-select").onchange();
    };
  }
  $("exposure-guide").onclick=e=>{if(e.target.closest('[data-next-depth]'))nextDepth();};
  $("atlas-views").onclick=e=>{const button=e.target.closest('[data-atlas-view]');if(button)openAtlas(button.dataset.atlasView);};
  $("reset").onclick = reset;
  bindStudyViews();
  $("present").onclick = () => {
    state.presenting = !state.presenting;
    if (state.presenting) {
      state.lesson = 0;
      state.study = null;
      setMode("learn");
    } else sync();
    scene.resize();
  };
  $("atlas-toggle").onclick = () => {
    state.atlas = !state.atlas;
    sync();
  };
  $("structures-toggle").onclick = () => {
    setStructureBrowser($("structure-browser").hidden);
    if (!$("structure-browser").hidden) $("structure-search").focus();
  };
  $("structure-search").oninput = renderStructureResults;
  $("structure-browser").onkeydown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      setStructureBrowser(false);
      $("structures-toggle").focus();
    }
    if (e.key === "Enter" && e.target === $("structure-search")) {
      $("structure-list").querySelector("button")?.click();
    }
  };
  $("structure-list").onclick = (e) => {
    const b = e.target.closest("[data-select]");
    if (!b) return;
    setStructureBrowser(false);
    state.isolated = false;
    select(b.dataset.select);
    const heading = $("context").querySelector("h2");
    heading.tabIndex = -1;
    heading.focus();
  };
  $("context").onclick = contextClick;
  $("context").oninput = (e) => {
    if (e.target.id === "peel-range") {
      state.peel = Number(e.target.value);
      if (state.peel < 3) reassemble(state);
      scene.refresh();
      renderPanel();
    }
  };
  $("zoom-in").onclick = () => scene.zoom(-0.18);
  $("zoom-out").onclick = () => scene.zoom(0.18);
  $("fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $("feedback").textContent =
        "Full screen is unavailable here. Open the standalone viewer for more room.";
    }
  };
  $("information").onclick = openInformation;
  $("source-link").onclick = (e) => {
    e.preventDefault();
    openInformation();
  };
  $("close-info").onclick = () => $("info-dialog").close();
  let messageTimer;
  new MutationObserver(()=>{
    const note=$("tool-message");
    note.hidden=!(state.mode==="peel"&&state.dissection.active&&!detailsOpen) || !$("feedback").textContent;
    note.textContent=$("feedback").textContent;
    clearTimeout(messageTimer);messageTimer=setTimeout(()=>{note.hidden=true;},4500);
  }).observe($("feedback"),{childList:true,characterData:true,subtree:true});
  specimenInput = bindInteraction($("specimen"), scene, {
    canOrbit:()=>!(state.mode==="peel"&&state.dissection.active&&["lift","retract","cut"].includes(state.dissection.tool)),
    pull: {
      enabled: () => state.mode === "peel" && state.dissection.active && ["lift","retract","cut"].includes(state.dissection.tool),
      begin: (id, e) => {
        const d=state.dissection;
        if(state.mode!=="peel"||!d.active||!["lift","retract","cut"].includes(d.tool))return false;
        const hit=gripHit(scene,e.clientX,e.clientY,e.pointerType);id=hit?.object.userData.structureId||id;
        if(!hit || ATLAS_GROUPS.bones.includes(id) || d.removed.includes(deformationOwner(id)||id) || !dissectionIds(state).includes(id)) return false;
        const owner=deformationOwner(id)||id;
        if(d.tool==="cut") {
          if(owner!==id || !ELASTIC_DEFINITIONS[owner]){$("feedback").textContent="Choose a skin, fascia or cuff surface; vessel cutting is not simulated.";return false;}
          scene.prepareTissue(owner);const runtime=scene.tissues.get(owner);
          if((runtime.incision?.count||0)>=16){$("feedback").textContent="Sixteen cuts reached. Restore instantly gives you a fresh specimen.";return false;}
          const sample=runtime.sourceSample(hit);if(!sample)return false;
          scene.pull={id:owner,cut:true,runtime,samples:[sample],screenPoints:[[e.clientX,e.clientY]],pointer:{x:e.clientX,y:e.clientY},pointerType:e.pointerType,stroke:new CutStroke(e.clientX,e.clientY,performance.now()),trail:[[e.clientX,e.clientY]],lastHit:hit,lastValid:{x:e.clientX,y:e.clientY},lastAttempt:{x:e.clientX,y:e.clientY}};
          scene.scalpel.show(hit,scene.camera,true);
          document.body.dataset.grasp="true";$("active-name").textContent=name(owner);$("feedback").textContent="Drag the blade to split the surface. Restore instantly undoes every cut.";
          scene.invalidate();return true;
        }
        if(d.tool === "lift" && !ELASTIC_DEFINITIONS[owner]) {
          $("feedback").textContent="Use Probe here, or Retractor to expose this surface. Elastic pulling is available on skin, fascia and cuff surfaces.";
          return false;
        }
        if(!scene.beginTissuePull(owner,hit.point,hit))return false;
        scene.pull.pointer={x:e.clientX,y:e.clientY};
        scene.pull.pointerType=e.pointerType;
        $("specimen").style.cursor="grabbing";
        document.body.dataset.grasp="true";
        $("active-name").textContent=name(id);
        $("feedback").textContent=`${hit.gripAssisted?'Gripped cut edge of':'Holding'} ${name(id)}. ${d.tool === "retract" ? "Release to hold this exposure." : "Release to let the tissue recover."}`;
        $("hover").hidden=true;tactile("grab");return true;
      },
      move: (dx,dy) => {
        if(scene.pull?.cut) {
          const p=scene.pull,x=p.pointer.x+dx,y=p.pointer.y+dy;
          p.pointerDelta={x:dx,y:dy};p.stroke.add(x,y);
          scene.invalidate();return;
        }
        scene.moveTissuePull(dx,dy);
        if(!scene.pull)return;
        scene.pull.pointerDelta={x:dx,y:dy};
      },
      end: (moved) => {
        if(scene.pull?.cut) {
          const p=scene.pull;advanceCut(performance.now(),true);
          let result=p.runtime.incise(p.samples,{continuation:p.committed});
          if(result.error&&p.committed)result=p.runtime.incision;
          scene.pull=null;scene.scalpel.hide();
          document.body.dataset.grasp="false";for(const id of ["incision-guide","touch-grip","contact-point","hover","grip-load"])$(id).hidden=true;
          state.selected=p.id;scene.refresh();renderPanel();
          $("feedback").textContent=result.error || `Cut ${result.count} of 16. Pull away from the cut with Retractor to hold it open and inspect the next layer. Restore instantly undoes every cut.`;
          if(!result.error)tactile("hold");return;
        }
        const id=scene.pull?.id, hold=moved&&state.dissection.tool==="retract";
        scene.finishTissuePull(hold);
        document.body.dataset.grasp="false";$("touch-grip").hidden=true;$("contact-point").hidden=true;$("hover").hidden=true;$("grip-load").hidden=true;
        if(hold&&id) {
          dissect(state,id);$("feedback").textContent=`${name(id)} held aside. Probe the exposed anatomy; tap the held piece to restore.`;tactile("hold");
        } else if (id) {state.selected=id;$("feedback").textContent=`${name(id)} released. Its surface is recovering.`;tactile("release");}
        scene.refresh();renderPanel();
      },
      cancel: () => {
        $("touch-grip").hidden=true;$("contact-point").hidden=true;$("hover").hidden=true;$("grip-load").hidden=true;document.body.dataset.grasp="false";
        $("incision-guide").hidden=true;scene.scalpel.hide();
        const cutInterrupted=scene.pull?.cut;
        if(cutInterrupted){scene.pull=null;scene.invalidate();}else scene.finishTissuePull(false,true);
        scene.refresh();$("feedback").textContent=cutInterrupted?"Blade stopped. Restore immediately undoes committed cuts.":"Grab cancelled; original shape restored.";
      },
    },
    select,
    hover: (id, e) => {
      if(state.mode==="peel"&&state.dissection.active&&state.dissection.tool==="cut"&&ELASTIC_DEFINITIONS[id]){scene.scalpel.show(scene.hit(e.clientX,e.clientY),scene.camera);scene.invalidate();}
      else if(scene.scalpel.group.visible){scene.scalpel.hide();scene.invalidate();}
      const node = $("hover");
      node.hidden = !id || state.mode === "quiz";
      const contact=$("contact-point"),r=$("specimen").getBoundingClientRect();
      contact.hidden=!id || !state.dissection.active || state.mode!=="peel" || !deformationOwner(id);
      if(!contact.hidden){contact.style.left=(e.clientX-r.left)+"px";contact.style.top=(e.clientY-r.top)+"px";}
      if (!node.hidden) {
        const rect = $("specimen").getBoundingClientRect();
        node.textContent = name(id);
        node.style.left =
          Math.min(rect.width - 210, Math.max(8, e.clientX - rect.left + 14)) +
          "px";
        node.style.top =
          Math.min(rect.height - 45, e.clientY - rect.top + 16) + "px";
      }
    },
    stage: (id) => {
      stage(state, id);
      state.selected = id;
      scene.refresh();
      renderPanel();
    },
    canStage: () => state.mode === "peel" && !state.dissection.active && state.peel >= 2,
  });
  scene.onBeforeRender=time=>advanceCut(time);
  scene.onCancelGrab=cancelGrab;
  window.addEventListener("blur",cancelGrab);
  $("details-toggle").onclick=()=>{
    detailsOpen=!detailsOpen;
    const find=detailsOpen&&state.mode==="explore"&&!state.selected;
    setStructureBrowser(find);
    sync();
    scene.resize();
    if(find)$("structure-search").focus();
  };
  $("tool-dock").onclick=e=>{
    const tool=e.target.closest('[data-live-tool]');
    if(tool){cancelGrab();state.dissection.tool=tool.dataset.liveTool;renderPanel();return;}
    if(e.target.closest('[data-live-restore]')){cancelGrab();state.dissection.undo.push([...state.dissection.removed]);state.dissection.removed=[];scene.resetTissues();scene.refresh();renderPanel();}
  };
  bindInteraction($("orientation"), scene, { widget: true });
  setupCube();
  window.addEventListener("keydown", (e) => {
    if ($("info-dialog").open) return;
    if (
      ["INPUT", "SELECT", "TEXTAREA", "BUTTON", "A"].includes(
        document.activeElement?.tagName,
      ) &&
      e.key !== "Escape"
    )
      return;
    if (state.mode==="peel" && state.dissection.active && ["1","2","3","4"].includes(e.key)) {
      cancelGrab();state.dissection.tool={1:"probe",2:"lift",3:"retract",4:"cut"}[e.key];renderPanel();e.preventDefault();return;
    }
    if (state.presenting && e.key === "Escape") {
      state.presenting = false;
      sync();
      scene.resize();
    } else if (
      state.presenting &&
      state.mode === "learn" &&
      e.key === "PageDown"
    ) {
      advanceLesson();
    } else if (
      state.presenting &&
      state.mode === "learn" &&
      e.key === "PageUp"
    ) {
      lessonStep(state.lesson - 1);
    } else if (e.key === "ArrowLeft") scene.orbit(-12, 0);
    else if (e.key === "ArrowRight") scene.orbit(12, 0);
    else if (e.key === "ArrowUp") scene.orbit(0, 12);
    else if (e.key === "ArrowDown") scene.orbit(0, -12);
    else if (e.key === "+" || e.key === "=") scene.zoom(-0.12);
    else if (e.key === "-") scene.zoom(0.12);
    else if (e.key.toLowerCase() === "f" && state.selected)
      scene.focus(state.selected);
    else if (e.key.toLowerCase() === "r") reset();
    else if (e.key === "Escape") {
      detailsOpen=false;
      cancelGrab();
      state.selected = null;
      state.isolated = false;
      scene.hover(null);
      $("hover").hidden = true;
      renderPanel();
      scene.refresh();
    } else return;
    e.preventDefault();
  });
  if (!scene.atlasError && new URLSearchParams(location.search).get("specimen") !== "legacy") setMode(new URLSearchParams(location.search).get("specimen")==="cuff"?"peel":"explore");
  sync();
  renderPanel();
  // Read-only inspection surface plus explicit actions used by visual and interaction regression tests.
  window.shoulderStudio = {
    state,
    scene,
    select,
    setMode,
    reset,
    applyView: (id) => {
      scene.applyView(id, false);
      sync();
    },
    metrics: () => scene.metrics(),
    inputState: () => specimenInput.state,
    anatomicalDefinitions: () => [...scene.parts.values()].map(p=>anatomicalDefinition(p,CURRICULUM)),
    ready: true,
  };
  if (new URLSearchParams(location.search).get("demo") === "conference") openConferenceView();
  performance.mark("shoulder-interactive");
  if(!scene.atlasError) {
    const ids=Object.keys(ELASTIC_DEFINITIONS);
    const prepare=()=>{const id=ids.shift();if(!id)return;scene.prepareTissue(id);if(ids.length)setTimeout(prepare,20);};
    if(window.requestIdleCallback)requestIdleCallback(prepare,{timeout:1500});else setTimeout(prepare,100);
  }
}
function advanceCut(time,flush=false) {
  const p=scene?.pull;if(!p?.cut||!p.stroke)return false;
  const frame=p.stroke.advance(time,flush);
  for(const point of frame.samples){
    if(p.leftSurface)break;
    const hit=scene.hit(point.x,point.y);
    if(!hit||hit.object.userData.structureId!==p.id){
      if(!p.gap){
        const result=p.runtime.incise(p.samples,{continuation:p.committed});if(!result.error)p.committed=true;
        p.samples=[];p.screenPoints=[];p.gap=true;
      }
      if(Math.hypot(point.x-p.lastValid.x,point.y-p.lastValid.y)>32){p.leftSurface=true;scene.scalpel.hide();}
      else {
        const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(scene.scalpel.normal,p.lastHit.point),bridge=scene.ray.ray.intersectPlane(plane,new THREE.Vector3());
        if(bridge)scene.scalpel.show({...p.lastHit,point:bridge},scene.camera,true);
      }
      continue;
    }
    p.lastValid=point;p.lastHit=hit;p.gap=false;scene.scalpel.show(hit,scene.camera,true);
    const last=p.screenPoints.at(-1);
    if(last&&Math.hypot(point.x-last[0],point.y-last[1])<4)continue;
    const sample=p.runtime.sourceSample(hit);if(!sample)continue;
    p.samples.push(sample);p.screenPoints.push([point.x,point.y]);p.trail.push([point.x,point.y]);if(p.trail.length>256)p.trail.shift();
    const first=p.screenPoints[0];
    if(p.samples.length>=3&&Math.hypot(point.x-first[0],point.y-first[1])>=24&&Math.hypot(point.x-p.lastAttempt.x,point.y-p.lastAttempt.y)>=8){
      p.lastAttempt=point;
      const result=p.runtime.incise(p.samples,{continuation:p.committed});
      if(!result.error||result.code==='path'){
        if(!result.error)p.committed=true;
        const refreshed=scene.hit(point.x,point.y),next=refreshed?.object.userData.structureId===p.id?p.runtime.sourceSample(refreshed):null;
        p.samples=next?[next]:[];p.screenPoints=next?[[point.x,point.y]]:[];
      }
    }
    if(p.samples.length>=64){p.leftSurface=true;break;}
  }
  return frame.active&&!p.leftSurface;
}
function setMode(mode) {
  cancelGrab();
  scene.resetTissues();
  if (!["explore", "peel", "learn", "quiz"].includes(mode)) return;
  detailsOpen = false;
  setStructureBrowser(false);
  state.mode = mode;
  state.sourceStudy = !scene.atlasError && new URLSearchParams(location.search).get('specimen') !== 'legacy';
  state.dissection = createState().dissection;
  state.study = null;
  state.studyNerves = false;
  state.selected = null;
  state.isolated = false;
  reassemble(state);
  scene.hover(null);
  $("hover").hidden = true;
  $("feedback").textContent = "";
  if (mode === "learn") lessonStep(state.lesson);
  else if (mode === "quiz") {
    state.quiz = createState().quiz;
    scene.applyView(question(state).view);
  } else if (mode === "peel") {
    state.peel = 0;
    state.dissection.active = !scene.atlasError;
    scene.applyView(state.dissection.active ? "atlas_capsule" : "posterior", false);
    if(state.dissection.active){state.dissection.depth=new URLSearchParams(location.search).get("specimen")==="cuff"?null:0;state.dissection.tool="lift";scene.orient(-2.85,.17);scene.target.set(.24,-.28,-.28);scene.distance=3.5*Math.max(1,.9/scene.camera.aspect);if(state.dissection.depth===0){scene.target.set(.15,-.25,.05);scene.distance=4.8*Math.max(1,.95/scene.camera.aspect);}}
  } else scene.applyView(state.sourceStudy?"atlas_cuff":"posterior",false);
  scene.refresh();
  sync();
  scene.resize();
  renderPanel();
}
function reset() {
  detailsOpen=false;
  cancelGrab(); scene.resetTissues();
  const mode = state.mode;
  Object.assign(state, createState());
  state.mode = mode;
  state.sourceStudy = !scene.atlasError && new URLSearchParams(location.search).get('specimen') !== 'legacy';
  if (mode === "peel") { setMode("peel"); return; }
  if (mode === "learn") state.lesson = 0;
  scene.hover(null);
  if(mode==='learn'||mode==='quiz'){setMode(mode);return;}
  scene.applyView(state.sourceStudy?"atlas_cuff":"posterior");
  $("feedback").textContent = "View reset.";
  sync();
  renderPanel();
}
function openAtlas(view) {
  detailsOpen=false;
  cancelGrab(); scene.resetTissues();
  if (!ATLAS_VIEWS[view] || scene.atlasError) return;
  state.mode = "explore";
  state.dissection.active = false;
  state.presenting = false;
  state.study = null;
  state.selected = null;
  state.isolated = false;
  reassemble(state);
  scene.hover(null);
  scene.applyView(view);
  renderPanel();
  document.querySelector(".inspector").scrollTop = 0;
}
function atlasNavigation() {
  if (scene.atlasError) return '<p class="integrity" role="status">The additional joint study could not load. The cuff study remains available. Reload to retry.</p>';
  return `<nav class="atlas-studies" aria-label="Inside the shoulder"><p class="kicker">INSIDE THE SHOULDER</p>${Object.entries(ATLAS_VIEWS).map(([id,v]) => `<button data-atlas-view="${id}" aria-pressed="${state.view === id}">${v.title}</button>`).join("")}</nav>`;
}
function setStructureBrowser(open) {
  $("structure-browser").hidden = !open;
  $("structures-toggle").setAttribute("aria-expanded", String(open));
  if (open) renderStructureResults();
}
function renderStructureResults() {
  const terms = $("structure-search").value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const matches = [...scene.parts.values()].filter((part) => {
    const fields = `${part.name} ${part.id} ${part.fma || ""} ${part.sourceObject || ""}`.toLowerCase();
    return terms.every(term => fields.includes(term));
  }).sort((a, b) => a.name.localeCompare(b.name));
  const inView = matches.filter(part => visibility(state, part.id) !== "hidden");
  const elsewhere = matches.filter(part => visibility(state, part.id) === "hidden");
  const group = (title, parts) => parts.length ? `<div role="group" aria-label="${title}"><p class="structure-group-title">${title}</p>${parts.map(part =>
    `<button data-select="${part.id}"><span>${escape(part.name)}</span><small>${ATLAS_IDS.includes(part.id) ? "Z-Anatomy" : "BodyParts3D"} · ${escape(part.id)}</small></button>`
  ).join("")}</div>` : "";
  $("structure-count").textContent = matches.length
    ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}. Other structures may open a different view or specimen.`
    : "No matching source structures. Try a shorter name or a source ID.";
  $("structure-list").innerHTML = group("In this view", inView) + group("Other loaded anatomy", elsewhere);
}
function select(id, event) {
  if (id && state.mode === "peel" && state.dissection.active) {
    if(!dissectionIds(state).includes(id)) {
      if(ATLAS_IDS.includes(id))openAtlas(atlasViewFor(id));else setMode("explore");
      select(id);return;
    }
    const owner=deformationOwner(id)||id;
    if (["lift","retract","cut"].includes(state.dissection.tool) && state.dissection.removed.includes(owner)) {
      state.dissection.undo.push([...state.dissection.removed]);
      state.dissection.removed = state.dissection.removed.filter(part => part !== owner);
      state.selected = null;
      $("feedback").textContent = `${name(id)} returned to its original position.`;
      scene.refresh(); renderPanel(); return;
    }
    if (state.dissection.tool === "cut") {$("feedback").textContent="Draw across a skin, fascia or cuff surface to make a reversible surface incision.";return;}
    if (state.dissection.tool === "lift") {
      const owner=deformationOwner(id)||id, def=ELASTIC_DEFINITIONS[owner];
      if(def) {
        const mesh=scene.meshes.get(id),point=mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
        if(scene.beginTissuePull(owner,point)){scene.moveTissuePull(0,-90);scene.pull.runtime.solver.advance(1/30);scene.pull.runtime.update();scene.finishTissuePull(false);state.selected=id;$("feedback").textContent=`${name(id)}: illustrative elastic pull, then recovery.`;scene.invalidate();}
      } else {state.selected=id;$("feedback").textContent="Probe this structure; elastic attachments are unavailable.";}
      renderPanel();return;
    }
    if(state.dissection.tool==="retract" && ELASTIC_DEFINITIONS[id]) {
      const mesh=scene.meshes.get(id),point=mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      if(scene.beginTissuePull(id,point)){scene.moveTissuePull(0,-110);scene.pull.runtime.solver.advance(1/30);scene.pull.runtime.update();scene.finishTissuePull(true);}
    }
    const changed = dissect(state, id);
    if(dissectLayerObservation(id,event)) {scene.refresh();renderPanel();return;}
    $("feedback").textContent = changed
      ? state.dissection.tool === "lift" ? `${name(id)} retracted beside the specimen.`
        : id === DISSECTION[state.dissection.step].target ? `Found it: ${name(id)}. Observation recorded.` : `${name(id)}. Keep exploring the target relationship.`
      : "This structure stays as bone context. Lift a soft-tissue structure instead.";
    scene.refresh(); renderPanel(); return;
  }
  if (!id) {
    state.selected = null;
    state.isolated = false;
    scene.refresh();
    renderPanel();
    return;
  }
  if (state.mode === "quiz") {
    const result = answer(state, id);
    if (result === "answered") return;
    const feedback=quizFeedback(state);
    $("feedback").textContent = `${feedback.title}. ${feedback.text} ${feedback.credit}`;
    state.selected = id;
    scene.refresh();
    renderPanel();
    return;
  }
  if(state.mode==='learn'&&state.sourceStudy&&ATLAS_IDS.includes(id)) {
    state.selected=id;
    if(observeLesson(state,id))$("feedback").textContent=lessonReady(state)?'Observation complete. Continue when ready.':'Found. Compare the remaining cuff muscles.';
    scene.refresh();renderPanel();return;
  }
  if(state.mode==='learn')observeLesson(state,id);
  if (ATLAS_IDS.includes(id)) {
    if (scene.atlasError) return;
    const preset = PRESETS[state.view];
    if (state.mode !== "explore" || !ATLAS_VIEWS[state.view] || ![...preset.visible, ...preset.ghost].includes(id))
      openAtlas(atlasViewFor(id));
  } else if (ATLAS_VIEWS[state.view]) scene.applyView(id === "FJ1504" ? "anterior" : "posterior");
  state.selected = id;
  if(state.mode==="explore"&&ATLAS_VIEWS[state.view])detailsOpen=Boolean(id);
  scene.refresh();
  renderPanel();
}
function dissectLayerObservation(id,event) {
  const d=state.dissection,goal=EXPOSURE_GOALS[d.depth];
  if(d.tool!=='probe'||!Number.isInteger(d.depth)||!goal?.ids.includes(id))return false;
  const r=scene.canvas.getBoundingClientRect();
  const visible=event?event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom&&scene.pick(event.clientX,event.clientY)===id:Boolean(scene.labelAnchor(id,64));
  if(observeExposure(state,id,visible))tactile('hold');
  $("feedback").textContent=visible?goal.insight:`Selected, but currently covered. Retract the overlapping surface or orbit until you can see it. ${exposureComplete(state)?'Your earlier observation is preserved.':'No observation recorded yet.'}`;
  return true;
}
function nextDepth() {
  const d=state.dissection;
  if(state.mode!=='peel'||!d.active||!exposureComplete(state))return;
  if(d.depth===SURFACE_STAGES.length-1){setMode('explore');return;}
  cancelGrab();d.depth++;state.selected=null;scene.refresh();renderPanel();
  $("feedback").textContent='Viewing the next source group. Held exposures and cuts are preserved; this is a layer view change.';
  $("specimen").focus({preventScroll:true});
}
function bindStudyViews() {
  try {
    const stored = JSON.parse(localStorage.getItem(viewsKey));
    if (Array.isArray(stored)) savedViews = stored.filter(validStudyView).slice(0, 12);
  } catch { /* Storage may be unavailable in an embedded viewer. */ }

  $("views-toggle").disabled = false;
  $("views-toggle").onclick = () => {
    cancelGrab();
    $("views-status").textContent = "";
    renderStudyViews();
    $("views-dialog").showModal();
  };
  $("conference-view").onclick = openConferenceView;
  $("view-pins").onclick = (event) => {
    const button = event.target.closest("[data-pin]");
    if (!button) return;
    togglePin(button.dataset.pin);
    $("view-pins").querySelector("button")?.focus();
  };
  $("save-view").onsubmit = (event) => {
    event.preventDefault();
    const input = $("view-name");
    const title = input.value.trim();
    if (!title) { input.focus(); return; }
    if (savedViews.length === 12) {
      $("views-status").textContent = "Remove a saved view to make room for another.";
      return;
    }
    const { yaw, pitch, distance, target } = scene;
    const view = {
      title, mode: state.mode, preset: state.view, depth: state.dissection.depth,
      station: state.dissection.step, peel: state.peel,
      yaw, pitch, distance, target: target.toArray(), pins: [...pins],
      section: state.section, labels: state.atlas,
    };
    if (!validStudyView(view)) return;
    if (writeStudyViews([...savedViews, view], "View saved.")) input.value = "";
  };
  $("saved-views").onclick = (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (!savedViews[index]) return;
    if (button.dataset.command === "open") openStudyView(savedViews[index]);
    else if (writeStudyViews(savedViews.filter((_, i) => i !== index), "View removed.")) {
      ($("saved-views").querySelector("button") || $("view-name")).focus();
    }
  };
}

function validStudyView(view) {
  return view && typeof view.title === "string" && view.title.length <= 50 &&
    ["explore", "peel"].includes(view.mode) && Object.hasOwn(PRESETS, view.preset) &&
    (view.depth === null || Number.isInteger(view.depth) && view.depth >= 0 && view.depth < SURFACE_STAGES.length) &&
    Number.isInteger(view.station) && view.station >= 0 && view.station < DISSECTION.length &&
    Number.isInteger(view.peel) && view.peel >= 0 && view.peel <= 4 &&
    [view.yaw, view.pitch, view.distance].every(Number.isFinite) &&
    view.distance > 0 && view.distance <= 30 &&
    Array.isArray(view.target) && view.target.length === 3 && view.target.every(n => Number.isFinite(n) && Math.abs(n) <= 100) &&
    Array.isArray(view.pins) && view.pins.length <= 4 && view.pins.every(id => typeof id === "string") &&
    typeof view.section === "boolean" && typeof view.labels === "boolean";
}

function writeStudyViews(next, message) {
  try {
    localStorage.setItem(viewsKey, JSON.stringify(next));
  } catch {
    $("views-status").textContent = "This browser could not write saved views.";
    return false;
  }
  savedViews = next;
  renderStudyViews();
  $("views-status").textContent = message;
  return true;
}

function renderStudyViews() {
  const studying = ["explore", "peel"].includes(state.mode);
  $("save-view").hidden = !studying;
  $("view-pins").innerHTML = [...pins].map(id =>
    `<div class="view-row"><span>${escape(name(id))}<small>${visibility(state,id) === "hidden" ? "Outside this layer or specimen" : "In this layer"}</small></span><button data-pin="${escape(id)}" aria-label="Unpin ${escape(name(id))}">Unpin</button></div>`
  ).join("") || "<p>No structures pinned.</p>";
  if (studying && state.selected && !pins.has(state.selected) && pins.size < 4) {
    $("view-pins").insertAdjacentHTML("beforeend", `<button data-pin="${escape(state.selected)}">Pin ${escape(name(state.selected))}</button>`);
  }
  $("saved-views").innerHTML = savedViews.map((view, index) => {
    const layer = view.mode === "peel" ? (SURFACE_STAGES[view.depth]?.title || "Guided observations") : PRESETS[view.preset].label;
    return `<div class="view-row"><span>${escape(view.title)}<small>${escape(layer)}</small></span><button data-command="open" data-index="${index}" aria-label="Open ${escape(view.title)}">Open</button><button data-command="remove" data-index="${index}" aria-label="Remove ${escape(view.title)}">Remove</button></div>`;
  }).join("") || "<p>No saved views yet.</p>";
}

function togglePin(id) {
  if (pins.has(id)) pins.delete(id);
  else if (pins.size < 4 && scene.parts.has(id)) pins.add(id);
  renderPanel();
  if ($("views-dialog").open) renderStudyViews();
}

function openStudyView(view) {
  const requiresAtlas = view.preset.startsWith("atlas_");
  if (requiresAtlas && scene.atlasError) {
    $("views-status").textContent = "This view requires the shoulder atlas. Reload and try again.";
    return;
  }
  if ($("views-dialog").open) $("views-dialog").close();
  state.presenting = false;
  setMode(view.mode);
  state.dissection.depth = view.depth;
  state.dissection.step = view.station;
  state.peel = view.peel;
  state.section = view.section;
  state.atlas = view.labels;
  pins.clear();
  for (const id of view.pins) if (scene.parts.has(id)) pins.add(id);
  scene.applyView(view.preset, false);
  scene.orient(view.yaw, view.pitch);
  scene.distance = view.distance;
  scene.target.fromArray(view.target);
  renderPanel();
}

function openConferenceView() {
  const atlas = !scene.atlasError;
  if ($("views-dialog").open) $("views-dialog").close();
  state.presenting = false;
  setMode("explore");
  state.section = false;
  state.atlas = true;
  pins.clear();
  scene.applyView(atlas ? "atlas_cuff" : "posterior", false);
  for (const id of atlas ? ["ZA_infra", "ZA_teres"] : [SITS[1], SITS[2]]) {
    if (scene.parts.has(id)) pins.add(id);
  }
  renderPanel();
}

function sync() {
  const overview=state.mode==='explore'&&Boolean(ATLAS_VIEWS[state.view]);
  document.body.dataset.overview=String(overview);
  $("atlas-views").hidden=!overview;
  for(const button of $("atlas-views").querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.atlasView===state.view));
  const depthActive=state.mode==='peel'&&state.dissection.active;
  $("depth-control").hidden=!depthActive;
  $("depth-select").value=Number.isInteger(state.dissection.depth)?String(state.dissection.depth):'study';
  $("depth-prev").disabled=state.dissection.depth===null||state.dissection.depth===0;
  $("depth-next").disabled=state.dissection.depth===SURFACE_STAGES.length-1;
  document.body.dataset.layered=String(depthActive&&Number.isInteger(state.dissection.depth));
  const goal=EXPOSURE_GOALS[state.dissection.depth],complete=exposureComplete(state);
  $("exposure-guide").hidden=!depthActive||!Number.isInteger(state.dissection.depth)||detailsOpen||state.dissection.tool==='cut';
  if(goal)$("exposure-guide").innerHTML=`<span class="edition">LAYER ${state.dissection.depth+1} / ${SURFACE_STAGES.length} · ${state.exposures.length} LOCATED</span><h2>${complete?'✓ Located':goal.title}</h2><p>${complete?goal.insight:goal.instruction}</p>${complete?`<button data-next-depth>${state.dissection.depth===SURFACE_STAGES.length-1?'Return to cuff':'View '+SURFACE_STAGES[state.dissection.depth+1].title+' →'}</button>`:''}`;
  const discovery=state.mode==="peel"&&state.dissection.active;
  document.body.dataset.discovery=String(discovery);
  document.body.dataset.tool=state.dissection.tool;
  if(discovery && state.dissection.tool==="cut" && !scene.pull && !scene.scalpel.group.visible) {
    const id=Object.keys(ELASTIC_DEFINITIONS).find(id=>scene.meshes.get(id)?.visible),anchor=id&&scene.labelAnchor(id),rect=scene.canvas.getBoundingClientRect();
    if(anchor)scene.scalpel.show(scene.hit(rect.left+anchor.x,rect.top+anchor.y),scene.camera);
    scene.invalidate();
  }
  document.body.dataset.details=String(detailsOpen);
  $("details-toggle").hidden=!discovery&&!overview;
  const find=overview&&!detailsOpen&&!state.selected;
  $("finder-icon").toggleAttribute("hidden",!find);
  $("details-icon").hidden=find;
  $("details-toggle").querySelector("span").textContent=find?"Find anatomy":"Details";
  $("details-toggle").setAttribute("aria-label",find?"Find anatomy":"Anatomy details");
  $("details-toggle").setAttribute("aria-expanded",String(detailsOpen));
  $("tool-dock").hidden=!discovery;
  if(!discovery || detailsOpen)$("tool-message").hidden=true;
  for(const button of $("tool-dock").querySelectorAll('[data-live-tool]'))button.setAttribute('aria-pressed',String(button.dataset.liveTool===state.dissection.tool));
  $("active-name").textContent=state.selected?name(state.selected):"Touch a muscle to explore";
  $("touch-help").textContent=state.dissection.tool==="cut" ? "Drag the blade · slice the surface\nRestore instantly undoes cuts" : state.dissection.tool==="probe" ? "Tap to identify · drag to orbit" : `${state.dissection.tool==="retract" ? "Drag tissue · release to hold" : "Drag tissue · release to recover"}\nTwo fingers to pan & pinch`;
  document.body.dataset.mode = state.mode;
  document.body.dataset.presenting = String(state.presenting);
  $("present").setAttribute("aria-pressed", String(state.presenting));
  $("present").setAttribute(
    "aria-label",
    state.presenting ? "Exit presentation" : "Start guided presentation",
  );
  $("present").innerHTML = state.presenting
    ? "× <span>Exit presentation</span>"
    : "▶ <span>Present</span>";
  document
    .querySelectorAll("#mode-controls [data-mode]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(state.mode === b.dataset.mode)),
    );
  $("view-select").value = ATLAS_VIEWS[state.view]||!state.view.startsWith('atlas_')?state.view:['anterior','superior','lateral','joint'].find(view=>learningView(state,view)===state.view)||'atlas_cuff';
  document.querySelector(".view-caption h1").textContent = ATLAS_VIEWS[state.view] ? ATLAS_VIEWS[state.view].title+"." : "Rotator cuff.";
  document.querySelector(".inspector-top .lede").textContent = ATLAS_VIEWS[state.view] ? "Explore the deeper shoulder." : "Understand the cuff from every side.";
  $("source-summary").textContent = state.view.startsWith('atlas_') ? "Z-Anatomy · source-aligned shoulder study" : "BodyParts3D · Release 4.0";
  $("view-purpose").textContent = state.mode === "peel" && state.dissection.active ? `${state.dissection.tool === "probe" ? "◎ Probe" : "↗ Forceps"} · ${(Number.isInteger(state.dissection.depth)?SURFACE_STAGES[state.dissection.depth]:DISSECTION[state.dissection.step]).title}` :
    state.mode === "learn" && state.study
      ? FUNCTION_STUDIES[state.study].title
      : PRESETS[state.view].purpose;
  $("crop-note").textContent =
    state.view.startsWith('atlas_')
      ? "Z-Anatomy / BodyParts3D · CC BY-SA 4.0"
      : state.view === "vascular"
      ? "Regional vessels · incomplete source coverage"
      : "Proximal view · distal shaft cropped";
  $("atlas-toggle").setAttribute("aria-pressed", String(state.atlas));
  $("atlas-toggle").disabled = state.mode === "quiz";
  document.querySelector(".gesture-help").textContent = state.presenting
    ? "Page Up / Down · Tour chapters    Esc · Exit presentation"
    : "Drag to orbit · Two-finger scroll to pan · Pinch to zoom";
  $("structures-toggle").hidden = state.mode !== "explore";
  if (state.mode !== "explore") setStructureBrowser(false);
  else if (!$("structure-browser").hidden) renderStructureResults();
  scene.invalidate();
}
function detail(id) {
  const c = CURRICULUM[MUSCLE_DEFINITIONS[id]?.curriculum || id],
    p = scene.parts.get(id);
  if (!p) return "";
  return `<p class="kicker">SELECTED STRUCTURE · ${p.id}</p><h2>${escape(name(id))}</h2><p class="integrity">SOURCE GEOMETRY · ${escape(p.fma || p.sourceObject)}<br>${p.triangleCount.toLocaleString()} triangles · ${escape(p.source)}</p><div class="action-row"><button data-action="focus">Focus <small>F</small></button><button data-action="isolate" aria-pressed="${state.isolated}">Isolate</button><button data-action="clear">Clear</button>${["explore","peel"].includes(state.mode) ? `<button data-action="pin" aria-pressed="${pins.has(id)}" ${pins.size >= 4 && !pins.has(id) ? 'disabled title="Unpin a structure in Views first"' : ""}>Pin</button>` : ""}</div>${
    c
      ? `<p class="kicker">CURRICULUM TEXT</p><dl>${[
          ["Origin", c.origin],
          ["Insertion", c.insertion],
          ["Action", c.action],
          ["Innervation", c.innervation],
          ["Relationship", c.relationship],
          ["Clinical connection", c.clinical],
        ]
          .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
          .join(
            "",
          )}</dl><p class="integrity">The muscle surface is sourced. ${MUSCLE_DEFINITIONS[id] ? "Insertion annotations are source-authored regions, not measured footprints. Only infraspinatus has a source-classified tendon region." : "Separate tendon and insertion-footprint geometry are not provided."} No fiber-direction data is available.</p><button data-action="sources">Curriculum sources ↗</button>`
      : p.note ? `<p>${escape(p.note)}</p><p class="integrity">${escape(p.reviewStatus)}</p><a href="./assets/atlas/provenance.json" target="_blank" rel="noreferrer">Source identity and processing ↗</a>` : `<p>${p.layer === "arteries" || p.layer === "veins" ? "A supplied segment of an incomplete regional vascular tree. No connecting vessels have been invented." : "Inspect this source structure in its anatomical context."}</p>`
  }`;
}
function renderPanel() {
  const discovery=state.mode==="peel"&&state.dissection.active;
  const openDisclosures=discovery?[...$("context").querySelectorAll('details[open]')].map(node=>node.querySelector('summary')?.textContent.split(' ·')[0]):[];
  const focusedControl=(discovery||['learn','quiz'].includes(state.mode)) && $("context").contains(document.activeElement)?document.activeElement:null;
  const focusedKey=focusedControl?["select","restore","tool","station"].find(key=>focusedControl.dataset[key]!==undefined):null;
  const focusedValue=focusedKey?focusedControl.dataset[focusedKey]:null;
  const quizAnswersOpen=state.mode==='quiz'&&Boolean($("context").querySelector('details[open]'));
  const focusedAction = $("context").contains(document.activeElement)
    ? document.activeElement?.dataset.action
    : null;
  sync();
  let html = "";
  if (state.mode === "explore")
    html = state.selected
      ? detail(state.selected)
      : `<span class="number">04</span><h2>Muscles that hold<br>the joint together.</h2><p>Turn the specimen. Follow a muscle from the scapula toward the humerus. Select one to look closer.</p><ul class="muscle-list">${SITS.map((id, i) => `<li><button data-select="${id}"><span class="dot" style="--swatch:${CUFF_COLORS[id]}"></span>${name(id)}<span class="index">0${i + 1}</span></button></li>`).join("")}</ul><p class="integrity">The original BodyParts3D specimen is available separately as fallback. Explore the source-matched shoulder studies below.</p>`;
  if (state.mode === "explore") {
    if (ATLAS_VIEWS[state.view] && !state.selected) {
      const view = ATLAS_VIEWS[state.view];
      html = `<p class="kicker">SOURCE ANATOMY · Z-ANATOMY</p><h2>${view.title}</h2><p>${view.text}</p><ul class="muscle-list">${ATLAS_GROUPS[view.group].map(id => `<li><button data-select="${id}">${escape(name(id))}</button></li>`).join("")}</ul><p class="integrity">These structures retain their matching source bones and positions. Ghosted context helps expose deeper surfaces. No cross-specimen fitting or anatomical deformation was applied.</p>`;
    }
    html += atlasNavigation();
  }
  if (state.mode === "peel") {
    const titles = [
      "Surface context",
      "Through the deltoid",
      "The exposed cuff",
      "Separate and compare",
      "Bone relationship",
    ];
    html = `<p class="kicker">PEEL · STAGE ${state.peel + 1} OF 5</p><h2>${titles[state.peel]}</h2><label class="field-label" for="peel-range">EXPOSURE DEPTH</label><input id="peel-range" aria-label="Anatomy exposure stage" type="range" min="0" max="4" step="1" value="${state.peel}"><p class="peel-stages">${state.peel < 2 ? "Move the slider to ghost, then remove the three supplied deltoid parts." : state.peel === 4 ? "Context is ghosted around your selected cuff muscle. The model does not map a separate tendon footprint." : "Select a cuff muscle and use Separate, or drag it deliberately to the staging area. Its source shape stays unchanged."}</p><select id="peel-muscle" aria-label="Cuff muscle to separate">${SITS.map((id) => `<option value="${id}" ${id === state.selected ? "selected" : ""}>${name(id)}</option>`).join("")}</select><div class="action-row"><button data-action="separate" ${state.peel < 2 ? "disabled" : ""}>Separate</button><button data-action="undo" ${!state.undo.length ? "disabled" : ""}>Undo</button></div><button data-action="reassemble" ${!state.staged.length ? "disabled" : ""}>Reassemble all</button><div class="stage-list">${state.staged.map((id) => `<button data-return="${id}">↶ Return ${name(id)}</button>`).join("")}</div><p class="integrity">Staging moves whole source meshes for study. It does not simulate cutting, tissue deformation, or surgical planes.</p>`;
  }
  if (state.mode === "peel" && state.dissection.active) html = dissectionPanel();
  else if (state.mode === "peel" && !scene.atlasError) html = '<button data-action="deep-lab">Open deep dissection lab →</button>' + html;
  if (state.mode === "learn") {
    const step = lessonFor(state),
      study = studyFor(state);
    const tabs = `<div class="study-tabs" role="group" aria-label="Learning pathway"><button data-study="tour" aria-pressed="${!study}">Spatial tour</button>${Object.entries(
      FUNCTION_STUDIES,
    )
      .map(
        ([id, f]) =>
          `<button data-study="${id}" aria-pressed="${id === state.study}">${f.label}</button>`,
      )
      .join("")}</div>`;
    html =
      tabs +
      (study
        ? `<p class="kicker">FUNCTION STUDY · CURRICULUM</p><h2>${study.title}</h2><p>${study.text}</p><div class="observation"><span class="edition">TRY IT IN 3D</span><p>${study.task}</p></div><ul class="muscle-list">${study.ids.map((id) => `<li><button data-select="${id}"><span class="dot" style="--swatch:${CUFF_COLORS[id]}"></span>${name(id)}</button></li>`).join("")}</ul>${state.sourceStudy ? `<button data-action="study-nerves" aria-pressed="${state.studyNerves}">${state.studyNerves?"Return to muscle surfaces":"Trace nerve supply"}</button>${state.studyNerves?`<p>Supplied nerve segments are opaque; their related muscles and bones are ghosted. The paths are incomplete and do not show every motor branch or prove a visible muscle entry point.</p><div class="action-row">${study.nerves.map(id=>`<button data-select="${id}">${name(id)}</button>`).join("")}</div>`:""}` : ""}<p class="integrity">${study.boundary}</p><button data-action="sources">Read curriculum sources ↗</button>`
        : `<p class="kicker">SPATIAL TOUR · ${state.lesson + 1} / ${LESSON.length}</p><h2>${step.title}</h2><p>${step.text}</p><div class="observation"><span class="edition">TRY IT IN 3D</span><p>${step.quiz ? "You have reconstructed the cuff. Test it without labels." : state.lesson === 0 ? "Select the humerus. Find its head beside the glenoid." : "Select " + lessonTargets(state).map(id=>name(id)).join(" and ") + " on the specimen."}</p>${!step.quiz ? `<p>${(state.observations[state.lesson]||[]).length} / ${lessonTargets(state).length} located${lessonReady(state)?" · Ready to continue":""}</p><div class="action-row">${lessonTargets(state).map(id=>`<button data-select="${id}">${name(id)}${state.observations[state.lesson]?.includes(id)?" ✓":""}</button>`).join("")}</div>` : ""}</div><div class="steps"><span style="width:${((state.lesson + 1) / LESSON.length) * 100}%"></span></div><div class="lesson-nav"><button data-action="previous" ${state.lesson === 0 ? "disabled" : ""}>← Back</button><button class="primary" data-action="next" ${!lessonReady(state)?"disabled":""}>${step.quiz ? "Start quiz" : "Continue →"}</button></div><nav class="chapter-list" aria-label="Lesson chapters">${LESSON.map((chapter, i) => `<button data-chapter="${i}" ${i === state.lesson ? 'aria-current="step"' : ""}><span>${String(i + 1).padStart(2, "0")}</span>${chapter.title}</button>`).join("")}</nav>`);
    html += state.selected
      ? `<details><summary>Structure notes · ${name(state.selected)}</summary>${detail(state.selected)}</details>`
      : "";
  }
  if (state.mode === "quiz") {
    if (quizComplete(state)) {
      html = `<p class="kicker">SESSION REVIEW · 12 QUESTIONS</p><h2>What can you find now?</h2><p><span class="quiz-score">${state.quiz.score}</span> / ${QUIZ_LENGTH} correct on the first attempt</p><div class="score-breakdown">${quizSummary(
        state,
      )
        .map(
          (r) =>
            `<p><span>${r.level}</span><strong>${r.correct} / ${r.total}</strong></p>`,
        )
        .join(
          "",
        )}</div><h3>Revisit the anatomy</h3><p>Review your least secure structures first. Choose one to revisit its position and function.</p><ul class="muscle-list">${quizReview(state).map(row => `<li><button data-review="${row.id}">${name(row.id)}<small>${row.correct}/${row.total} first try${row.assisted?` · ${row.assisted} guided`:""}</small></button></li>`).join("")}</ul><button class="primary" data-action="quiz-restart">Practice again</button><p class="integrity">A practice-session result, not a validated measure of clinical competence. Results stay in this tab and reset when you reload.</p>`;
    } else {
      const q = question(state),feedback=quizFeedback(state);
      html = `<p class="kicker">${q.level} · ${state.quiz.index+1} / ${QUIZ_LENGTH} <span class="quiz-running-score">${state.quiz.score} first try</span></p><h2>${q.prompt}</h2>${feedback?`<section class="quiz-feedback" data-result="${feedback.kind}" aria-label="Answer explanation"><strong>${escape(feedback.title)}</strong><p>${escape(feedback.text)}</p><small>${escape(feedback.credit)}</small></section>`:'<p class="quiz-instruction">Select a muscle. Drag to inspect another side.</p>'}<div class="quiz-actions"><button data-action="quiz-reveal" ${state.quiz.answered||state.quiz.revealed?'disabled':''}>Explain in 3D</button><button class="primary" data-action="quiz-next" ${!state.quiz.answered?'disabled':''}>${state.quiz.index===QUIZ_LENGTH-1?'Review →':'Next →'}</button></div><details><summary>Keyboard answer controls</summary><p>Choose the structure you would select in the model.</p>${learningIds(state).map(id=>`<button data-select="${id}">${name(id)}</button>`).join('')}</details><p class="integrity">Only an unassisted first answer earns a point. Guidance and retries are recorded separately.</p>`;
    }
  }
  if(state.mode==="peel"&&state.dissection.active&&state.selected) html += `<details class="structure-inquiry"><summary>Structure details · ${escape(name(state.selected))}</summary>${detail(state.selected)}</details>`;
  $("context").innerHTML = html;
  if(quizAnswersOpen)$("context").querySelector('details')?.setAttribute('open','');
  if(discovery)for(const node of $("context").querySelectorAll('details'))if(openDisclosures.includes(node.querySelector('summary')?.textContent.split(' ·')[0]))node.open=true;
  if(focusedKey) {
    const next=$("context").querySelector(`[data-${focusedKey}="${CSS.escape(focusedValue)}"]`);
    if(next)next.focus({preventScroll:true});
    else {const heading=$("context").querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
  }
  if (focusedAction) {
    const next = $("context").querySelector(
      `[data-action="${focusedAction}"]:not(:disabled)`,
    );
    if (next) next.focus({ preventScroll: true });
    else {
      const heading = $("context").querySelector("h2");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
}
function dissectionPanel() {
  const d = state.dissection, station = Number.isInteger(d.depth)?SURFACE_STAGES[d.depth]:DISSECTION[d.step];
  const layered=Number.isInteger(d.depth),count=layered?state.exposures.length:d.found.length,total=layered?SURFACE_STAGES.length:DISSECTION.length;
  const available = dissectionIds(state).filter(id => !d.removed.includes(id));
  const hasCuts=[...scene.tissues.values()].some(t=>t.incision);
  return `<p class="kicker">${layered?'LAYER STUDY':'DISSECTION LAB'} · ${count} / ${total} OBSERVATIONS</p>
    <h2>${station.title}</h2><p>${station.task}</p>
    <div class="steps" role="progressbar" aria-label="${layered?'Layer':'Dissection'} observations" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${count}"><span style="width:${count / total * 100}%"></span></div>
    ${count === total ? '<p class="observation">All targets located. Reassemble and compare the source relationships. These are study observations, not surgical competencies.</p>' : ''}
    ${layered?`<div class="observation"><strong>${EXPOSURE_GOALS[d.depth].title}</strong><p>${exposureComplete(state)?EXPOSURE_GOALS[d.depth].insight:EXPOSURE_GOALS[d.depth].instruction}</p><p>Locate the target on the visible model. Keyboard selection is recorded only when a source surface point is visibly exposed.</p>${exposureComplete(state)?`<button data-action="next-depth">${d.depth===SURFACE_STAGES.length-1?'Return to cuff':'View next layer →'}</button>`:''}</div>`:`<nav class="study-tabs" aria-label="Dissection stations">${DISSECTION.map((step,i) => `<button data-station="${i}" aria-current="${i === d.step ? 'step' : 'false'}">${d.found.includes(i) ? '✓' : i+1} · ${step.title}</button>`).join('')}</nav>`}
    <div class="study-tabs" role="group" aria-label="Dissection tools"><button data-tool="probe" aria-pressed="${d.tool === 'probe'}">◎ Probe · identify</button><button data-tool="lift" aria-pressed="${d.tool === 'lift'}">⌁ Forceps · elastic pull</button><button data-tool="cut" aria-pressed="${d.tool === 'cut'}">╱ Scalpel · surface incision</button><button data-tool="retract" aria-pressed="${d.tool === 'retract'}">↗ Retractor · hold exposure</button></div>
    <p class="integrity"> ${d.tool === 'cut' ? 'Draw across an unpinned skin, fascia or cuff surface. Each stroke splits the source surface as you move. Restore immediately undoes every cut.' : d.tool === 'probe' ? 'Click to identify. Drag to orbit.' : d.tool === 'lift' ? 'Grab skin, fascia or a cuff muscle and pull. Release for elastic recovery. Drag empty space to orbit.' : 'Pull to hold an exposure. Tap a held piece to restore. Drag empty space to orbit.'} Bones remain as ghosted context.</p>
    ${d.removed.some(id => dissectionIds(state).includes(id)) ? `<div class="observation"><span class="edition">WHAT DID YOU UNCOVER?</span><p>${layered?EXPOSURE_GOALS[d.depth].instruction:[
      "Compare the exposed cuff surfaces with the lifted bursa. Return the piece, then pull it away again to see what it obscures.",
      "Switch to Probe and find the infraspinatus tendon region. Compare its location with the separate insertion annotations.",
      "Orbit through the opening you created. Use Probe to distinguish the labrum, cartilage surfaces and ligament structures; restore the capsule to compare.",
      "Inspect the joint rim from a second angle. Return one lifted structure at a time and observe which surfaces it covers.",
      "Switch to Probe and trace the supplied axillary nerve. Return the vessels one at a time to compare their spatial relationships."
    ][d.step]}</p><button data-tool="probe">Probe what is exposed →</button></div>` : ''}
    <div class="action-row"><button data-action="lab-undo" ${!d.undo.length ? 'disabled' : ''}>Undo lift</button><button data-action="lab-restore" ${!d.removed.length && !hasCuts ? 'disabled' : ''}>Restore all</button></div>
    ${state.selected ? `<div class="observation"><strong>${escape(name(state.selected))}</strong><button data-action="focus">Focus structure</button><button data-action="sources">Source & provenance</button></div>` : ''}
    ${d.tool === 'cut' ? `<details><summary>Keyboard incision demonstrations</summary><p>Short source-edge splits, not prescribed surgical locations. Restore all immediately undoes them.</p><div class="stage-list">${Object.keys(ELASTIC_DEFINITIONS).filter(id=>available.includes(id)).map(id=>`<button data-incision-demo="${id}" ${scene.tissues.get(id)?.incision?.count>=16?'disabled':''}>Demonstrate surface split · ${escape(name(id))}</button>`).join('')}</div></details>` : ''}
    <details><summary>Accessible structure controls · ${available.length}</summary><div class="stage-list">${available.map(id => `<button data-select="${id}">${escape(name(id))}</button>`).join('')}</div></details>
    <details ${d.removed.length ? 'open' : ''}><summary>Retracted tissue · ${d.removed.length}</summary><p>Pieces remain visible beside the specimen. Return any piece to its original position.</p><div class="stage-list">${d.removed.map(id => `<button data-restore="${id}">↶ ${escape(name(id))}</button>`).join('')}</div></details>
    <p class="integrity">${layered?'Six source viewing groups; changing depth hides upper groups while preserving cuts and held exposures.':'Five teaching exposures in one source-matched specimen.'} Skin, fascia and cuff muscles use illustrative elastic surfaces; remaining soft structures use whole-mesh exposures. Neither represents a validated surgical approach. Insertion regions are source annotations.</p>
    <button data-action="surface-lab">Switch to deltoid & cuff specimen</button>`;
}
function advanceLesson() {
  if(!lessonReady(state)){ $("feedback").textContent="Locate the requested structures before continuing. Keyboard structure controls are available in the lesson."; return; }
  if(lessonFor(state).quiz)setMode("quiz");
  else lessonStep(state.lesson+1);
}
function lessonStep(n) {
  state.study = null;
  state.studyNerves = false;
  state.lesson = Math.max(0, Math.min(LESSON.length - 1, n));
  const s = lessonFor(state);
  state.selected = s.id || null;
  state.isolated = false;
  $("feedback").textContent="";
  scene.applyView(s.view);
  scene.refresh();
  renderPanel();
}
function contextClick(e) {
  if(e.target.closest("button"))cancelGrab();
  const demonstration=e.target.closest("[data-incision-demo]");
  if(demonstration){
    const id=demonstration.dataset.incisionDemo;scene.prepareTissue(id);const result=scene.tissues.get(id).demonstrateIncision();
    state.selected=id;scene.refresh();renderPanel();$("feedback").textContent=result.error||"Source surface split demonstrated. Restore all immediately returns the original geometry.";
    $("context").querySelector('[data-action="lab-restore"]')?.focus({preventScroll:true});return;
  }
  const station = e.target.closest("[data-station]"), tool = e.target.closest("button[data-tool]"), restore = e.target.closest("[data-restore]");
  const labAction = e.target.closest("[data-action]")?.dataset.action;
  if (station || tool || restore || ["lab-undo", "lab-restore", "surface-lab", "deep-lab"].includes(labAction)) {
    const d = state.dissection;
    if (station) { d.depth=null;d.step = Number(station.dataset.station); state.selected = null; scene.applyView(d.step === 4 ? "atlas_neurovascular" : "atlas_capsule"); }
    if (tool) d.tool = tool.dataset.tool;
    if (restore || labAction === "lab-restore") { d.undo.push([...d.removed]); d.removed = restore ? d.removed.filter(id => id !== restore.dataset.restore) : []; }
    if (labAction === "lab-restore") scene.resetTissues();
    if (labAction === "lab-undo" && d.undo.length) { d.removed = d.undo.pop(); state.selected = null; }
    if (labAction === "deep-lab") { setMode("peel"); return; }
    if (labAction === "surface-lab") { scene.resetTissues(); d.active = false; state.selected = null; state.peel = 0; scene.applyView("posterior"); }
    scene.refresh(); renderPanel();
    if (station) $("context").querySelector(`[data-station="${d.step}"]`)?.focus({preventScroll:true});
    if (tool) $("context").querySelector(`[data-tool="${d.tool}"]`)?.focus({preventScroll:true});
    return;
  }
  const atlasButton = e.target.closest("[data-atlas-view]");
  if (atlasButton) {
    openAtlas(atlasButton.dataset.atlasView);
    $("context").querySelector(`[data-atlas-view="${state.view}"]`)?.focus({preventScroll:true});
    return;
  }
  const studyButton = e.target.closest("[data-study]");
  if (studyButton) {
    const id = studyButton.dataset.study;
    if (id === "tour") lessonStep(state.lesson);
    else if (FUNCTION_STUDIES[id]) {
      state.study = id;
      state.studyNerves = false;
      state.selected = null;
      state.isolated = false;
      scene.applyView(studyFor(state).view);
      scene.refresh();
      renderPanel();
    }
    $("context")
      .querySelector(`[data-study="${id}"]`)
      ?.focus({ preventScroll: true });
    return;
  }
  const chapter = e.target.closest("[data-chapter]");
  if (chapter) {
    lessonStep(Number(chapter.dataset.chapter));
    $("context")
      .querySelector(`[data-chapter="${state.lesson}"]`)
      ?.focus({ preventScroll: true });
    return;
  }
  const review = e.target.closest("[data-review]");
  if (review) {
    setMode("explore");
    if (['FJ1504','ZA_subscap'].includes(review.dataset.review)) scene.applyView(review.dataset.review==='ZA_subscap'?'atlas_anterior':'anterior');
    select(review.dataset.review);
    return;
  }

  const selectButton = e.target.closest("[data-select]");
  if (selectButton) {
    const id = selectButton.dataset.select;
    if (state.mode !== "quiz" && id === "FJ1504") scene.applyView("anterior");
    select(id);
    return;
  }
  const ret = e.target.closest("[data-return]");
  if (ret) {
    state.undo.push([...state.staged]);
    state.staged = state.staged.filter((id) => id !== ret.dataset.return);
    scene.refresh();
    renderPanel();
    return;
  }
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "pin") {
    togglePin(state.selected);
    const details = $("context").querySelector(".structure-inquiry");
    if (details) details.open = true;
    $("context").querySelector('[data-action="pin"]')?.focus({preventScroll:true});
  }
  if (action === "focus") scene.focus(state.selected);
  if (action === "isolate") {
    state.isolated = !state.isolated;
    scene.refresh();
    renderPanel();
  }
  if (action === "clear") select(null);
  if (action === "separate") {
    const id = $("peel-muscle").value;
    stage(state, id);
    state.selected = id;
    scene.refresh();
    renderPanel();
  }
  if (action === "undo") {
    undoStage(state);
    scene.refresh();
    renderPanel();
  }
  if (action === "reassemble") {
    reassemble(state);
    scene.refresh();
    renderPanel();
  }
  if (action === "previous") lessonStep(state.lesson - 1);
  if (action === "next-depth") nextDepth();
  if (action === "next") {
    advanceLesson();
  }
  if(action==='quiz-reveal'&&revealQuiz(state)){
    const q=question(state);state.selected=q.id;scene.applyView(q.studyView,false);scene.focus(q.id);scene.refresh();
    const feedback=quizFeedback(state);$("feedback").textContent=`${feedback.title}. ${feedback.text} ${feedback.credit}`;renderPanel();
  }
  if (action === "quiz-next" && nextQuestion(state)) {
    state.selected = null;
    if (!quizComplete(state)) scene.applyView(question(state).view);
    $("feedback").textContent = "";
    renderPanel();
  }
  if (action === "quiz-restart") setMode("quiz");
  if (action === "study-nerves") {state.studyNerves=!state.studyNerves;state.selected=null;scene.refresh();renderPanel();}
  if (action === "sources") openInformation();
}
let labelSignature = "";
function updateOverlays() {
  if (!scene?.ready) return;
  updateCube();
  if(scene.pull) {
    const p=scene.pull,rect=scene.canvas.getBoundingClientRect(),touch=p.pointerType==="touch",load=p.cut?(p.gap?0:p.stroke.load):p.runtime?.solver.load||0;
    const x=(p.pointer?.x||0)+(p.pointerDelta?.x||0)-rect.left,y=(p.pointer?.y||0)+(p.pointerDelta?.y||0)-rect.top;
    let contactX=x,contactY=y;
    if(p.elastic) {
      const s=p.runtime.solver,point=new THREE.Vector3().fromArray(s.gripPosition()).project(scene.camera),contact=$("contact-point");
      contactX=(point.x*.5+.5)*rect.width;contactY=(-point.y*.5+.5)*rect.height;
      contact.hidden=Boolean(p.precise);contact.style.left=contactX+"px";contact.style.top=contactY+"px";
    }
    const badge=$("hover"),text=`${name(p.id)} · ${p.cut ? "Cutting surface · Restore to undo" : load>.88 ? "Pull limit" : state.dissection.tool === "retract" ? "Release to hold" : "Release to recover"}`;
    badge.hidden=false;
    if(badge.textContent!==text)badge.textContent=text;
    badge.style.left=(touch?18:30)+"px";
    badge.style.top=(rect.height<400?82:touch?108:142)+"px";
    $("grip-load").style.setProperty("--load",Math.min(1,load));$("grip-load").hidden=false;
    const guide=$("incision-guide");guide.hidden=!p.cut;
    if(p.cut)guide.querySelector("polyline").setAttribute("points",(p.trail||p.screenPoints).map(([px,py])=>`${px-rect.left},${py-rect.top}`).join(" "));
    const grip=$("touch-grip");grip.hidden=!touch;
    if(touch) {
      const line=grip.querySelector("line"),circle=grip.querySelector("circle");
      for(const [key,value] of Object.entries({x1:contactX,y1:contactY,x2:x,y2:y}))line.setAttribute(key,value);
      circle.setAttribute("cx",x);circle.setAttribute("cy",y);circle.style.display=p.precise?"none":"";line.style.opacity=p.precise?".3":".7";
      circle.style.strokeDasharray=`${Math.max(.08,load)*157} 157`;
    }
  }
  const defaultIds =
    state.mode==='quiz'&&state.quiz.revealed&&!quizComplete(state) ? [question(state).id] :
    state.atlas && state.mode !== "quiz"
      ? state.staged.length
        ? state.staged
        : state.selected
          ? [state.selected]
          : state.mode === "learn" && state.study
            ? (state.studyNerves?studyFor(state).nerves:studyFor(state).ids)
            : state.dissection.active && state.mode === "peel" ? [] : PRESETS[state.view].labels
      : [];
  const pinIds = ["explore","peel"].includes(state.mode)
    ? [...pins].filter(id => visibility(state, id) !== "hidden")
    : [];
  const ids = [...new Set([...pinIds, ...defaultIds])];
  const signature = ids.join() + ":" + state.selected + ":" + pinIds.join();
  if (signature !== labelSignature) {
    labelSignature = signature;
    $("atlas").innerHTML = ids
      .map(
        (id, i) =>
          `<button class="atlas-label ${state.selected === id ? "selected" : ""}" data-label="${id}" ${pinIds.includes(id) ? `aria-label="Pinned: ${escape(name(id))}"` : ""} style="--swatch:${CUFF_COLORS[id] || "#8b8168"}"><span class="index">${pinIds.includes(id) ? "◆" : "0" + (i + 1)}</span>${escape(name(id).replace(/^Right /i," ").trim().replace(/ muscle$/i,""))}</button>`,
      )
      .join("");
    $("atlas")
      .querySelectorAll("button")
      .forEach((b) => (b.onclick = () => {
        if (state.mode === "peel") scene.focus(b.dataset.label);
        else select(b.dataset.label);
      }));
  }
  const w = $("specimen").clientWidth,
    h = $("specimen").clientHeight;
  const points = ids
    .map((id) => scene.labelAnchor(id))
    .filter(
      (p) => p?.visible && p.x > 0 && p.x < w && p.y > 70 && p.y < h - 60,
    );
  const layout = layoutLabels(points, w, h);
  let lines = "";
  for (const b of $("atlas").children) b.hidden = true;
  for (const item of layout) {
    const b = $("atlas").querySelector(`[data-label="${item.id}"]`);
    if (!b) continue;
    b.hidden = false;
    const left = item.labelX < w / 2;
    const labelWidth = w < 450 ? 118 : w < 730 ? 135 : 158;
    const x = left ? 12 : w - labelWidth - 12;
    b.style.transform = `translate(${x}px,${item.labelY - 22}px)`;
    lines += `<line x1="${left ? x + labelWidth : x}" y1="${item.labelY}" x2="${item.x}" y2="${item.y}"/><circle cx="${item.x}" cy="${item.y}" r="2"/>`;
  }
  $("leaders").innerHTML = lines;
}
const cubeFaces = [
  { letter: "A", name: "Anterior", normal: [0, 0, 1], yaw: 0, pitch: 0 },
  {
    letter: "P",
    name: "Posterior",
    normal: [0, 0, -1],
    yaw: Math.PI,
    pitch: 0,
  },
  { letter: "S", name: "Superior", normal: [0, 1, 0], yaw: 0, pitch: 1.48 },
  { letter: "I", name: "Inferior", normal: [0, -1, 0], yaw: 0, pitch: -1.48 },
  { letter: "L", name: "Left", normal: [1, 0, 0], yaw: Math.PI / 2, pitch: 0 },
  {
    letter: "R",
    name: "Right",
    normal: [-1, 0, 0],
    yaw: -Math.PI / 2,
    pitch: 0,
  },
];
let cubeStart = null;
function setupCube() {
  const holder = $("cube-faces");
  holder.innerHTML =
    cubeFaces
      .map(
        (f, i) =>
          `<button data-face="${i}" aria-label="${f.name} anatomical view">${f.letter}</button>`,
      )
      .join("") +
    Array.from(
      { length: 8 },
      (_, i) =>
        `<button class="corner" data-corner="${i}" aria-label="Oblique view ${i + 1}"></button>`,
    ).join("");
  $("orientation").addEventListener(
    "pointerdown",
    (e) => (cubeStart = [e.clientX, e.clientY]),
  );
  $("orientation").addEventListener("click", (e) => {
    if (
      e.detail > 0 &&
      cubeStart &&
      Math.hypot(e.clientX - cubeStart[0], e.clientY - cubeStart[1]) > 6
    )
      return;
    const b =
      e.target.closest("button") ||
      document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("#cube-faces button");
    if (!b) return;
    let yaw, pitch;
    if (b.dataset.face !== undefined) {
      ({ yaw, pitch } = cubeFaces[Number(b.dataset.face)]);
    } else {
      const i = Number(b.dataset.corner),
        x = i & 1 ? 1 : -1,
        z = i & 4 ? 1 : -1;
      yaw = Math.atan2(x, z);
      pitch = i & 2 ? 0.62 : -0.62;
    }
    const from = {
        yaw: scene.yaw,
        pitch: scene.pitch,
        distance: scene.distance,
        target: scene.target.clone(),
      },
      to = {
        yaw,
        pitch,
        distance: scene.distance,
        target: scene.target.clone(),
      };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      scene.orient(yaw, pitch);
    else {
      scene.transition = { from, to, start: performance.now() };
      scene.invalidate();
    }
  });
}
let cubeSignature = "";
function updateCube() {
  const signature=scene.camera.quaternion.toArray().map(n=>n.toFixed(5)).join();
  if(signature===cubeSignature)return;
  cubeSignature=signature;
  if (!$("cube-faces").children.length) return;
  const inv = scene.camera.quaternion.clone().invert();
  const project = (v) => {
    const p = new THREE.Vector3(...v).applyQuaternion(inv);
    return { x: 70 + p.x * 31, y: 68 - p.y * 31, z: p.z };
  };
  let polygons = [];
  cubeFaces.forEach((f, i) => {
    const n = f.normal,
      center = project(n),
      b = $("cube-faces").querySelector(`[data-face="${i}"]`);
    b.hidden = center.z < -0.05;
    b.style.left = center.x + "px";
    b.style.top = center.y + "px";
    const axis = n.findIndex((v) => v !== 0),
      others = [0, 1, 2].filter((a) => a !== axis);
    const pts = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map((pair) => {
      const v = [...n];
      v[others[0]] = pair[0];
      v[others[1]] = pair[1];
      return project(v);
    });
    if (center.z >= -0.05)
      polygons.push({
        z: center.z,
        svg: `<polygon points="${pts.map((p) => `${p.x},${p.y}`).join(" ")}" fill="${center.z > 0.65 ? "#405362" : "#273843"}" stroke="#78909e" stroke-width=".8"/>`,
      });
  });
  for (let i = 0; i < 8; i++) {
    const p = project([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
    const b = $("cube-faces").querySelector(`[data-corner="${i}"]`);
    b.hidden = p.z < 0;
    b.style.left = p.x + "px";
    b.style.top = p.y + "px";
  }
  $("cube").innerHTML = polygons
    .sort((a, b) => a.z - b.z)
    .map((p) => p.svg)
    .join("");
}
function openInformation() {
  const metrics = scene.metrics();
  $("information-body").innerHTML =
    `<p>The original fallback specimen contains twenty source structures. BodyParts3D, © The Database Center for Life Science licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC Attribution 4.0 International</a>.</p><p>The additional joint study contains ${scene.atlasProvenance?.structures.length || 0} source-derived parts from Z-Anatomy, under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Attribution: BodyParts3D — The Database Center for Life Science — CC BY-SA 2.1 Japan; Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0. <a href="./assets/atlas/LICENSE.txt" target="_blank">Full attribution and derivative license</a>.</p><h3>What you are seeing</h3><p>Source polygon surfaces, transformed into an upright coordinate system. Illustrative tissue colors and a camera-relative studio light rig help distinguish forms. The original cuff GLB uses Blender-derived cuff shading normals shared across coincident source positions; every triangle and vertex position is preserved. They are illustrative rendering choices, not measured tissue reflectance or muscle-fiber direction.</p><p>The distal humeral shaft is visually clipped in cuff views to concentrate on the proximal joint. The full source humerus remains available in Regional vessels. Legacy staging separates intact meshes. The atlas cuff additionally supports illustrative elastic surface deformation.</p><h3>Illustrative mechanics</h3><p>${MECHANICS_NOTICE}</p><p>Fixed-step XPBD uses source surface edges, opposite-edge bending distances, closed-surface volume correction and local bone-facing contact planes. Bone contact guards are local approximations. Visible skin/fascia additionally use swept vertex/triangle contacts against each other and nonadjacent regions of the same sheet. Existing source coincidences are not inflated. Forceps on skin/fascia uses a source-contact point with bounded camera-relative lift. Retractor uses a broad held exposure. The original forceps illustration follows that contact; jaw closure is visual feedback, not measured clamping force or pressure. Skin mechanics remain an illustrative source-surface model. Backing and cut-rim colors are illustrative contrast, not histological tissue data. This is illustrative tuning of source sheets, not measured skin thickness, subcutaneous fat or calibrated tissue stiffness. Cut topology stays open. Numerical clearance is not tissue thickness; edge/edge contacts, volumetric contact, calibrated friction and surgical planes are not simulated. Source-classified infraspinatus tendon and muscle share seam particles. The derived longitudinal axis is not a fiber map. Source-classified tendon edges use 0.15× muscle compliance as an illustrative distinction, not measured tendon stiffness.</p><p><a href="https://mmacklin.com/xpbd.pdf" target="_blank" rel="noreferrer">XPBD · Macklin, Müller & Chentanez (2016)</a></p><div class="action-row"><button id="sound-toggle" aria-pressed="${soundEnabled}">Sound ${soundEnabled?'on':'off'}</button><button id="haptics-toggle" aria-pressed="${hapticsEnabled}">Vibration ${hapticsEnabled?'on':'off'}</button></div><p>Sound and vibration are optional and off initially; device support varies. Visual feedback works without either.</p><h3>Scalpel motion</h3><p>A bounded virtual blade coupling follows the pointer with up to six screen pixels of visual lag and a 28 ms response. Blade rotation eases separately. This suggests controlled drag on glass; it is not physical force feedback or calibrated tissue resistance. New cut edges part over 90 ms. Surface contact is mapped back to the picked source triangle so the knife does not jump between opposing lips. Short existing openings are traversed visually without automatically cutting the tissue underneath.</p><h3>Scalpel surface study</h3><p>The scalpel separates existing source triangles along a short edge-snapped path through an unpinned skin, fascia or cuff surface, up to sixteen strokes per surface. Edge-length-bounded illustrative seam openings make the split visible. An original scalpel illustration engages the surface over 140 ms; its motion is a visual cue, not measured penetration depth. No internal tissue, surgical plane, bleeding, injury physics or measured cutting resistance is generated. Fixed supports are protected, source triangle count is preserved, and open cuts disable the closed-surface volume constraint. Forceps can separate the cut edges; Restore returns the exact original geometry and constraints immediately. This is a reversible surface-topology study, not a surgical skills trainer.</p><h3>Superficial layers</h3><p>Four source skin patches, three fascia surfaces, three deltoid parts, chest/back muscle context and additional source vessel/nerve segments share the same atlas pose. Skin assets preserve the source outer surface. During Peel, an inward backing and cut rims reconstruct the author’s unmeasured Solidify display shell (3 mm in source settings). It follows surface deformation, has no histological detail and is not a fat layer. Backing contacts map to the corresponding original source triangle; cuts rebuild both the backing and rims. Display rims block picking through them, but have no independent cutting topology. Contact constraints still act on the original source sheets, not the render shell; local shell intersections can remain. Regional crop edges and fixed patch boundaries are illustrative. Linear tessellation adds cutting resolution, not anatomical detail. Skin/fascia use a broader grab and bounded lift-then-slide motion to open source surface flaps; neither is calibrated tissue resistance. Depth views preserve held exposures and cuts until Restore. Skin and fascia have no measured depth, internal layers, fat or perfusion. Their sheet deformation is illustrative. Vessels are visible source paths; vessel cutting and bleeding are not simulated.</p><h3>Additional anatomy and remaining limits</h3><p>The joint study adds source-authored labrum, capsule, bursae, ligaments, shoulder nerve and vessel segments, cartilage-classified surfaces, four insertion-region overlays and an infraspinatus tendon-classified region. These use their matching Z-Anatomy bones throughout Explore, Peel, Learn and Quiz. The original cuff specimen remains a separate fallback. Four complete cuff tendons, measured footprints, volumetric cartilage thickness and fine fiber detail are still not supplied. Regional nerve and vessel trees remain incomplete. Source-authored shapes are not independently clinically validated.</p><h3>Curriculum and sources</h3><p>Origin, insertion, action, innervation and clinical notes are curriculum text, not observations extracted from the meshes. This educational reconstruction has not had an independent clinician review.</p><ul>${SOURCES.map((s) => `<li><a href="${s.url}" target="_blank" rel="noreferrer">${s.title}</a></li>`).join("")}</ul><h3>Controls</h3><p>Drag to orbit. Click to select; double-click or F to focus. Two-finger scrolling pans. Pinch zooms. Line-mode mouse wheel or Shift+wheel zooms toward the pointer. Shift/right drag pans. On touch screens, two fingers pan and pinch. Arrow keys orbit; +/− zoom; R resets; Escape clears selection. The orientation cube can be dragged independently of the anatomy. In the dissection lab, 1/2/3/4 choose Probe/Forceps/Retractor/Scalpel while the canvas is focused. Details offers structure buttons for equivalent keyboard actions. Responsive mechanics reduces solver iterations while preserving pins, contact guards and the same tools. Automatic mode selects it when measured solver work exceeds its 8 ms budget; manual quality selection overrides this choice.</p><h3>Canonical orientation</h3><div class="action-row">${cubeFaces.map((f, i) => `<button data-info-face="${i}">${f.letter} · ${f.name}</button>`).join("")}</div><h3>Secondary tools</h3><div class="action-row"><button id="mechanics-quality">Mechanics: ${scene.simulationQuality}${scene.simulationAuto?" · auto":""}</button><button id="mechanics-auto">Use automatic mechanics</button><button id="section-toggle" aria-pressed="${state.section}">Sagittal section</button><button id="quality-toggle">${scene.renderer.getPixelRatio() > 1 ? "Use 1× DPR" : "Use device DPR"}</button></div><p>Sectioning is an uncapped viewing cut, not a segmented internal anatomical surface. Optional LOD1/LOD2 reduce only scapular context; all cuff topology is preserved. LOD0 is the default.</p><h3>Geometry provenance</h3><a href="./assets/provenance.json" target="_blank">Complete machine-readable provenance ↗</a><p><a href="./assets/atlas/provenance.json" target="_blank">Additional joint study provenance ↗</a></p><details><summary>All ${scene.parts.size} loaded structures</summary>${[...scene.parts.values()].map((p) => `<div class="provenance-row"><strong>${escape(p.name)}</strong><br>${p.id} · ${escape(p.fma || p.sourceObject)} · ${p.vertexCount.toLocaleString()} vertices · ${p.faceCount.toLocaleString()} faces<br>${escape(p.source)} · ${escape(p.license)}<br>Asset UV: ${p.hasUV ? "yes" : "no"} · Asset normals: ${p.hasNormals ? "yes" : "no"} · Textures: ${p.textures.length}<br>${escape(p.reviewStatus)}${p.runtimeShading ? `<br>LOD0 shading: ${escape(p.runtimeShading.lod0)}` : ""}</div>`).join("")}</details><details><summary>Renderer diagnostics</summary><pre>${escape(JSON.stringify(metrics, null, 2))}</pre></details>`;
  $("information-body").insertAdjacentHTML('afterbegin',`<h3>Demo evidence</h3><p>Learn and Quiz use the source-aligned shoulder when available. Lesson observations and first-attempt practice results stay in this tab. They do not establish educational effectiveness.</p><div class="action-row"><button id="device-check" ${state.mode!=='explore'?'disabled':''}>Check this device · 4 seconds</button><button id="export-review">Download review report</button></div><p>Run from Explore. Touch or press any key to cancel. Reduced motion uses a stationary render check. Timing includes long frames; this does not measure finger latency, haptics or surgical realism. Reports download locally; nothing is sent.</p><p id="device-result">${deviceCheck?.summary?`${deviceCheck.summary.meanFPS.toFixed(1)} mean frames/s · ${deviceCheck.summary.p95Ms.toFixed(1)} ms p95 · ${deviceCheck.summary.longFrames} frames over 50 ms`:'No completed device check in this tab.'}</p>`);
  $("device-check").onclick=()=>{
    cancelGrab();$("info-dialog").close();$("feedback").textContent='Device check running. Touch or press any key to cancel.';
    measureDevice(scene,result=>{deviceCheck=result;$("feedback").textContent=result.status==='cancelled'?'Device check cancelled.':result.summary?`Device check: ${result.summary.meanFPS.toFixed(1)} mean frames/s; ${result.summary.p95Ms.toFixed(1)} ms p95. Report available in About.`:'Too few rendered frames for a useful result. Try again in About.';});
  };
  $("export-review").onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(reviewReport(state,deviceCheck,scene.metrics()),null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='holoanatomy-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  $("information-body")
    .querySelectorAll("[data-info-face]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          const f = cubeFaces[Number(b.dataset.infoFace)];
          scene.orient(f.yaw, f.pitch);
          $("info-dialog").close();
        }),
    );
  $("mechanics-auto").onclick=()=>{cancelGrab();scene.setSimulationQuality("auto");openInformation();};
  $("mechanics-quality").onclick=()=>{cancelGrab();scene.setSimulationQuality(scene.simulationQuality==="precision"?"responsive":"precision");openInformation();};
  $("sound-toggle").onclick=()=>{soundEnabled=!soundEnabled;tactile("grab");openInformation();};
  $("haptics-toggle").disabled=typeof navigator.vibrate!=="function";
  if($("haptics-toggle").disabled)$("haptics-toggle").textContent="Vibration unavailable";
  $("haptics-toggle").onclick=()=>{hapticsEnabled=!hapticsEnabled;tactile("grab");openInformation();};
  $("section-toggle").onclick = (e) => {
    state.section = !state.section;
    e.target.setAttribute("aria-pressed", String(state.section));
    scene.refresh();
  };
  $("quality-toggle").onclick = () => {
    scene.renderer.setPixelRatio(
      scene.renderer.getPixelRatio() > 1 ? 1 : Math.min(devicePixelRatio, 2),
    );
    scene.resize();
    scene.invalidate();
    openInformation();
  };
  if (!$("info-dialog").open) $("info-dialog").showModal();
}

try {
  scene = new ShoulderScene($("specimen"), state, updateOverlays);
  await scene.load();
  $("loading").hidden = true;
  initialize();
} catch (e) {
  console.error(e);
  fail(
    "The source anatomy or WebGL renderer is unavailable. Check your connection, then reload. " +
      e.message,
  );
}
