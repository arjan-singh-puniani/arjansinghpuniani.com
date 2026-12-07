import { ATLAS_GROUPS, ATLAS_IDS } from "./atlas.js";
export { ATLAS_GROUPS, ATLAS_IDS };
/** Pure domain state. World +X=left, +Y=superior, +Z=anterior. */
export const SITS = ["FJ1506", "FJ1500", "FJ1508", "FJ1504"];
export const BONES = ["FJ3384", "FJ3362", "FJ3368"];
export const DELTOID = ["FJ1467", "FJ1468", "FJ1513"];
export const VESSELS = [
  "FJ3579",
  "FJ2268",
  "FJ2303",
  "FJ2298",
  "FJ2273",
  "FJ2269",
  "FJ2302",
  "FJ2299",
  "FJ2274",
];
export const LEGACY_IDS = [...BONES, ...SITS, ...DELTOID, "FJ1478", ...VESSELS];
export const ALL = [...LEGACY_IDS, ...ATLAS_IDS];
export const TISSUES = {
  SKIN: {baseColor:"#b68e78",cutColor:"#a36f63",roughness:.76,specular:.2,ghostAlpha:.09},
  FASCIA: {baseColor:"#c9c9ba",roughness:.8,specular:.19,ghostAlpha:.12},
  BONE: {
    baseColor: "#ded8c5",
    roughness: 0.76,
    specular: 0.22,
    ghostAlpha: 0.12,
  },
  SKELETAL_MUSCLE: {
    baseColor: "#974f44",
    roughness: 0.52,
    specular: 0.32,
    ghostAlpha: 0.09,
  },
  TENDON: {
    baseColor: "#d6cbb6",
    roughness: 0.78,
    specular: 0.2,
    ghostAlpha: 0.12,
  },
  CARTILAGE: {
    baseColor: "#9bb5b1",
    roughness: 0.54,
    specular: 0.3,
    ghostAlpha: 0.13,
  },
  ARTERY: {
    baseColor: "#b15c58",
    roughness: 0.64,
    specular: 0.24,
    ghostAlpha: 0.13,
  },
  VEIN: {
    baseColor: "#6e92ad",
    roughness: 0.7,
    specular: 0.22,
    ghostAlpha: 0.13,
  },
  NERVE: {
    baseColor: "#cbb681",
    roughness: 0.78,
    specular: 0.2,
    ghostAlpha: 0.15,
  },
  CONNECTIVE_TISSUE: {
    baseColor: "#c4b5a4",
    roughness: 0.82,
    specular: 0.18,
    ghostAlpha: 0.12,
  },
  GENERIC_SOFT_TISSUE: {
    baseColor: "#a18174",
    roughness: 0.75,
    specular: 0.2,
    ghostAlpha: 0.1,
  },
};
export const CUFF_COLORS = {
  ZA_infra: "#985e56",
  ZA_supra: "#a7815f",
  ZA_teres: "#a57770",
  ZA_subscap: "#b2664b",
  FJ1506: "#a7815f",
  FJ1500: "#985e56",
  FJ1508: "#a57770",
  FJ1504: "#b2664b",
};
export function tissueFor(part) {
  if (TISSUES[part.tissue]) return part.tissue;
  return (
    {
      skeleton: "BONE",
      muscles: "SKELETAL_MUSCLE",
      arteries: "ARTERY",
      veins: "VEIN",
      nerves: "NERVE",
    }[part.layer] || "GENERIC_SOFT_TISSUE"
  );
}
function preset(
  label,
  yaw,
  pitch,
  distance,
  visible,
  ghost,
  purpose,
  labels,
  target = [0, 0.12, 0],
) {
  return {
    label,
    yaw,
    pitch,
    distance,
    fov: 32,
    target,
    visible,
    ghost,
    hidden: ALL.filter((id) => !visible.includes(id) && !ghost.includes(id)),
    purpose,
    labels,
  };
}
export const PRESETS = {
  posterior: preset(
    "Posterior cuff",
    -2.85,
    0.17,
    3.9,
    [...BONES, ...SITS],
    [],
    "Compare the cuff behind the scapula.",
    SITS.slice(0, 3),
  ),
  anterior: preset(
    "Anterior cuff",
    -0.35,
    0.1,
    3.9,
    [...BONES, ...SITS],
    [],
    "Find subscapularis on the costal surface.",
    ["FJ1504", "FJ1506"],
  ),
  superior: preset(
    "Superior · supraspinatus",
    -0.8,
    1.18,
    3.25,
    [...BONES, "FJ1506"],
    ["FJ1500", "FJ1504", "FJ1508"],
    "Follow supraspinatus above the scapular spine.",
    ["FJ1506"],
  ),
  lateral: preset(
    "Lateral insertion",
    -Math.PI / 2,
    0.1,
    3.5,
    [...BONES, ...SITS],
    [],
    "Inspect the relationship to the proximal humerus; footprints are not segmented.",
    ["FJ1506", "FJ1500", "FJ1508"],
  ),
  joint: preset(
    "Glenohumeral context",
    -0.8,
    0.22,
    3.8,
    BONES,
    SITS,
    "Locate the humeral head and glenoid with ghosted cuff context.",
    [],
    [-0.18, 0.06, 0],
  ),
  vascular: preset(
    "Regional vessels",
    -0.55,
    0.15,
    5.3,
    [...BONES, ...VESSELS],
    SITS,
    "Inspect the supplied regional vessels. This is an incomplete vascular tree.",
    [],
    [-0.2, -0.4, 0],
  ),
};
export const ATLAS_VIEWS = {
  atlas_cuff: {title:"Rotator cuff",group:"cuff",text:"Explore the four source cuff muscles with their matching scapula, clavicle and proximal humerus. Only infraspinatus has a separately classified source tendon region."},
  atlas_layers: {title:"Surface relationships",group:"cuff",text:"Transparent source skin, fascia and deltoid context surround the cuff. This is an illustrative atlas view; use Peel to manipulate the supplied surfaces."},
  atlas_joint: { title: "Joint surfaces & ligaments", group: "joint", text: "Inspect the labrum, source-classified cartilage surfaces and shoulder ligaments. These structures use their matching Z-Anatomy bones." },
  atlas_capsule: { title: "Capsule & bursae", group: "capsule", text: "Explore the source-authored joint capsule and subacromial and subdeltoid bursae. Their thickness and distension are illustrative." },
  atlas_neurovascular: { title: "Nerves & vessels", group: "neurovascular", text: "Follow the supplied axillary, suprascapular and subscapular nerves alongside regional vessels. This is not a complete plexus or vascular tree." },
  atlas_attachments: { title: "Tendon & insertion regions", group: "attachments", text: "Inspect the infraspinatus tendon-classified region and four authored insertion regions. These are source annotations, not measured footprints or four complete tendons." },
};
for (const [id, view] of Object.entries(ATLAS_VIEWS)) {
  PRESETS[id] = preset(view.title, -0.8, 0.22, view.group === "neurovascular" ? 3.8 : 2.8,
    [...ATLAS_GROUPS[view.group]],
    [...ATLAS_GROUPS.bones, ...(view.group === "attachments" ? ATLAS_GROUPS.cuff : [])],
    view.title + " in their source context.",
    ATLAS_GROUPS[view.group].filter((id) => !id.endsWith("_vein")).slice(0, 3),
    [0, 0, 0]);
}
PRESETS.atlas_cuff=preset('Rotator cuff',-2.85,.17,3.75,[...ATLAS_GROUPS.cuff,...ATLAS_GROUPS.bones,'ZA_infra_tendon'],[],'Four source muscles. Rotate to reveal the anterior cuff.',ATLAS_GROUPS.cuff,[.18,-.4,-.25]);
PRESETS.atlas_layers=preset('Surface relationships',-2.85,.17,4.4,[...ATLAS_GROUPS.cuff,...ATLAS_GROUPS.bones,'ZA_infra_tendon'],[...ATLAS_GROUPS.skin,...ATLAS_GROUPS.fascia,...ATLAS_GROUPS.cover],'See the cuff in its source skin, fascia and muscle context.',ATLAS_GROUPS.cuff,[.15,-.25,.05]);
PRESETS.atlas_neurovascular=preset('Nerves & vessels',-.8,.22,4.7,[...ATLAS_GROUPS.neurovascular,...ATLAS_GROUPS.surface_vessels],ATLAS_GROUPS.bones,'Source nerve and vessel segments. Regional coverage is incomplete.',['ZA_axillary','ZA_ant_circumflex_artery','ZA_cephalic_vein'],[.1,-.4,0]);
// Teaching cameras use the same source assembly as Explore and Peel.
const SOURCE_IDS = {FJ1506:'ZA_supra',FJ1500:'ZA_infra',FJ1508:'ZA_teres',FJ1504:'ZA_subscap'};
const SOURCE_VIEWS = {posterior:'atlas_cuff',anterior:'atlas_anterior',superior:'atlas_superior',lateral:'atlas_lateral',joint:'atlas_bones'};
PRESETS.atlas_anterior=preset('Anterior cuff',-.35,.1,3.75,[...ATLAS_GROUPS.bones,...ATLAS_GROUPS.cuff],[],'Find subscapularis on the rib-facing scapular surface.',['ZA_subscap','ZA_supra'],[.18,-.4,-.25]);
PRESETS.atlas_superior=preset('Superior cuff',-.8,1.18,3.75,[...ATLAS_GROUPS.bones,'ZA_supra'],['ZA_infra','ZA_teres','ZA_subscap'],'Inspect supraspinatus relative to the acromion.',['ZA_supra'],[.18,-.4,-.25]);
PRESETS.atlas_lateral=preset('Lateral cuff',-Math.PI/2,.1,3.75,[...ATLAS_GROUPS.bones,...ATLAS_GROUPS.cuff],[],'Orbit to reconstruct the four cuff muscles.',ATLAS_GROUPS.cuff,[.18,-.4,-.25]);
PRESETS.atlas_bones=preset('Glenohumeral context',-.8,.22,3.75,ATLAS_GROUPS.bones,ATLAS_GROUPS.cuff,'Select the humerus and locate its head beside the glenoid.',[],[.18,-.4,-.25]);
export function learningIds(state) { return state.sourceStudy ? ATLAS_GROUPS.cuff : SITS; }
export function learningView(state,view) { return state.sourceStudy ? SOURCE_VIEWS[view] : view; }
export function curriculumFor(id) { return CURRICULUM[id] || CURRICULUM[SITS.find(key=>SOURCE_IDS[key]===id)]; }
export function lessonFor(state) {
  const step=LESSON[state.lesson];
  return {...step,view:learningView(state,step.view),id:state.sourceStudy?SOURCE_IDS[step.id]:step.id};
}
export function studyFor(state) {
  const study=FUNCTION_STUDIES[state.study];
  return study ? {...study,view:learningView(state,study.view),ids:state.sourceStudy?study.ids.map(id=>SOURCE_IDS[id]):study.ids} : null;
}
export function lessonTargets(state) {
  const step=lessonFor(state);
  if(step.quiz)return [];
  if(step.id)return [step.id];
  if(state.lesson===0)return [state.sourceStudy?'ZA_humerus':'FJ3368'];
  if(state.lesson===5)return [state.sourceStudy?'ZA_subscap':'FJ1504'];
  return learningIds(state);
}
export function observeLesson(state,id) {
  if(state.mode!=='learn'||state.study||!lessonTargets(state).includes(id))return false;
  const found=state.observations[state.lesson] ||= [];
  if(!found.includes(id))found.push(id);
  return true;
}
export function lessonReady(state) { return lessonTargets(state).every(id=>state.observations[state.lesson]?.includes(id)); }
export function atlasViewFor(id) {
  if([...ATLAS_GROUPS.skin,...ATLAS_GROUPS.fascia,...ATLAS_GROUPS.cover].includes(id))return 'atlas_layers';
  if(ATLAS_GROUPS.surface_vessels.includes(id))return 'atlas_neurovascular';
  if(ATLAS_GROUPS.bones.includes(id))return 'atlas_cuff';
  return Object.keys(ATLAS_VIEWS).find((view) => ATLAS_GROUPS[ATLAS_VIEWS[view].group].includes(id)) || "atlas_attachments";
}
// Study stations are teaching exposures, not a surgical approach or depth map.
export const DISSECTION = [
  {title: "Uncover the cuff", groups: ["bones", "cuff", "capsule"], target: "ZA_subacromial", task: "Probe the subacromial bursa, then lift it away to compare the underlying cuff surfaces."},
  {title: "Follow the attachment", groups: ["bones", "cuff", "attachments"], target: "ZA_infra_tendon", task: "Lift individual cuff muscles. Probe the supplied infraspinatus tendon region; compare it with the insertion annotations."},
  {title: "Open the capsule study", groups: ["bones", "capsule", "joint"], target: "ZA_capsule", task: "Find the joint capsule with the probe. Lift it away and inspect the structures revealed inside."},
  {title: "Explore the joint rim", groups: ["bones", "joint"], target: "ZA_labrum", task: "Probe the glenoid labrum. Lift individual ligaments or cartilage surfaces to compare the joint rim with its bony context."},
  {title: "Trace the nerve routes", groups: ["bones", "neurovascular"], target: "ZA_axillary", task: "Find the axillary nerve with the probe. Lift overlapping regional vessels to follow its supplied course."},
];
export const SURFACE_STAGES = [
  {title:'Skin',groups:['skin','fascia','cover','bones','cuff','capsule','surface_vessels'],task:'Grab a source skin patch and pull; release to recover. Switch to Scalpel for reversible surface splits, or Retractor to hold an opening. Fascia lies beneath these regional patches.'},
  {title:'Fascia',groups:['fascia','cover','bones','cuff','capsule','surface_vessels'],task:'Compare the deltoid fascia with the muscle beneath. Forceps deform the source sheet; Retractor holds your exposure. Fixed patch edges are illustrative constraints.'},
  {title:'Deltoid & chest',groups:['cover','bones','cuff','capsule','surface_vessels'],task:'Probe the three source deltoid parts. Use Retractor to move whole muscle parts aside and reveal the cuff. These whole-mesh exposures do not imply surgical separation planes.'},
  {title:'Rotator cuff',groups:['bones','cuff','capsule','surface_vessels'],task:'Compare the four cuff muscles. Grab, release and restore to learn the relationships beneath each source surface.'},
  {title:'Joint',groups:['bones','capsule','joint','attachments'],task:'Probe the supplied capsule, bursae, labrum, cartilage and ligaments. These source surfaces do not supply validated tissue depth.'},
  {title:'Nerves & vessels',groups:['bones','neurovascular','surface_vessels'],task:'Trace the source nerves and regional vessels. The vascular tree is incomplete; flow, vessel walls and bleeding are not simulated.'},
];
export const EXPOSURE_GOALS = [
  {title:'Find deltoid fascia',ids:['ZA_fascia_deltoid'],instruction:'Hold a skin opening with Retractor. Choose Probe and identify the fascia beneath it.',insight:'You located the source deltoid fascia. Compare its sheet with the deltoid muscle underneath.'},
  {title:'Find a deltoid part',ids:['ZA_deltoid_spinal','ZA_deltoid_acromial','ZA_deltoid_clavicular'],instruction:'Hold fascia aside. Choose Probe and identify one of the three supplied deltoid parts.',insight:'You located a deltoid part. These source muscle surfaces form context around the deeper cuff.'},
  {title:'Find infraspinatus',ids:['ZA_infra'],instruction:'Retract a deltoid part. Choose Probe and find the broad posterior cuff muscle.',insight:'You located infraspinatus. Compare its broad posterior surface with the smaller teres minor inferiorly.'},
  {title:'Find the subacromial bursa',ids:['ZA_subacromial'],instruction:'Orbit and retract overlapping cuff surfaces. Choose Probe to identify the supplied bursa.',insight:'You located the source subacromial bursa. Its authored shape is not a measurement of bursal thickness or distension.'},
  {title:'Find the glenoid labrum',ids:['ZA_labrum'],instruction:'Retract overlapping capsule or ligament surfaces. Choose Probe and identify the joint rim.',insight:'You located the source glenoid labrum. Restore the capsule to compare what it covers.'},
  {title:'Find the axillary nerve',ids:['ZA_axillary'],instruction:'Orbit or retract overlapping source vessels. Choose Probe and identify the axillary nerve.',insight:'You located a supplied axillary nerve segment. Its regional path is incomplete; no connecting branches have been invented.'},
];
export function exposureComplete(state,depth=state.dissection.depth) { return state.exposures.some(row=>row.depth===depth); }
export function observeExposure(state,id,visible) {
  const d=state.dissection,goal=EXPOSURE_GOALS[d.depth];
  if(state.mode!=='peel'||!d.active||d.tool!=='probe'||!Number.isInteger(d.depth)||!goal?.ids.includes(id)||!visible||exposureComplete(state))return false;
  state.exposures.push({depth:d.depth,id});return true;
}
export function dissectionIds(state) {
  const stage=Number.isInteger(state.dissection.depth)?SURFACE_STAGES[state.dissection.depth]:DISSECTION[state.dissection.step];
  const ids=stage.groups.flatMap(group => ATLAS_GROUPS[group]);
  if(ids.includes("ZA_infra"))ids.push("ZA_infra_tendon");
  return [...new Set(ids)];
}
export function dissect(state, id) {
  const d = state.dissection;
  if (!d.active || !dissectionIds(state).includes(id)) return false;
  if (d.tool === "probe") {
    state.selected = id;
    if (!Number.isInteger(d.depth) && id === DISSECTION[d.step].target && !d.found.includes(d.step)) d.found.push(d.step);
    return true;
  }
  if (ATLAS_GROUPS.bones.includes(id) || d.removed.includes(id)) return false;
  d.undo.push([...d.removed]);
  d.removed.push(id);
  state.selected = null;
  return true;
}
export const LESSON = [
  {
    title: "A mobile joint. A stabilizing cuff.",
    text: "Start with the scapula and humeral head. The cuff helps keep the head centered as the arm moves.",
    view: "joint",
  },
  {
    title: "Above the spine",
    text: "Find supraspinatus in the supraspinous fossa. Select the highlighted muscle to inspect its source.",
    view: "posterior",
    id: "FJ1506",
  },
  {
    title: "Look from above",
    text: "Rotate superiorly and see its relationship to the acromion. A separate tendon is not provided by this mesh.",
    view: "superior",
    id: "FJ1506",
  },
  {
    title: "The posterior cuff",
    text: "Infraspinatus spreads below the scapular spine. Follow its broad form toward the humerus.",
    view: "posterior",
    id: "FJ1500",
  },
  {
    title: "Similar direction, different scale",
    text: "Teres minor sits inferior to infraspinatus. Compare the slender teres minor with its broad neighbor.",
    view: "posterior",
    id: "FJ1508",
  },
  {
    title: "Turn to the front",
    text: "Move around the rib-facing surface of the scapula. The anterior cuff comes into view.",
    view: "anterior",
  },
  {
    title: "Subscapularis",
    text: "This broad anterior muscle inserts on the lesser tubercle. The muscle surface does not define a measured insertion footprint.",
    view: "anterior",
    id: "FJ1504",
  },
  {
    title: "Reconstruct the cuff",
    text: "Orbit around the four muscles. One superior, two posterior, one anterior: a spatial arrangement around the joint.",
    view: "lateral",
  },
  {
    title: "Now find them yourself",
    text: "Use the 3D model to identify the muscles. Labels are removed in Quiz. A first-attempt answer earns a point; retries are for learning.",
    view: "posterior",
    quiz: true,
  },
];
export const CURRICULUM = {
  FJ1506: {
    name: "Supraspinatus",
    origin: "Supraspinous fossa of the scapula.",
    insertion: "Superior facet of the greater tubercle of the humerus.",
    action: "Assists arm abduction and joint stabilization.",
    innervation: "Suprascapular nerve (C5–C6).",
    relationship: "Above the scapular spine; passes beneath the acromion.",
    clinical: "A frequent site of rotator-cuff tendon injury.",
  },
  FJ1500: {
    name: "Infraspinatus",
    origin: "Infraspinous fossa of the scapula.",
    insertion: "Middle facet of the greater tubercle of the humerus.",
    action: "External rotation; helps stabilize the humeral head.",
    innervation: "Suprascapular nerve (C5–C6).",
    relationship: "Broad posterior cuff, inferior to the scapular spine.",
    clinical:
      "External-rotation weakness can accompany posterior cuff dysfunction.",
  },
  FJ1508: {
    name: "Teres minor",
    origin: "Lateral border of the scapula.",
    insertion: "Inferior facet of the greater tubercle of the humerus.",
    action: "External rotation and joint stabilization.",
    innervation: "Axillary nerve (C5–C6).",
    relationship:
      "Inferior to infraspinatus, forming the lower posterior cuff.",
    clinical: "Axillary nerve injury may impair its function.",
  },
  FJ1504: {
    name: "Subscapularis",
    origin: "Subscapular fossa on the anterior scapula.",
    insertion: "Lesser tubercle of the humerus.",
    action: "Internal rotation and joint stabilization.",
    innervation: "Upper and lower subscapular nerves (primarily C5–C6).",
    relationship: "Between the scapula and thoracic wall.",
    clinical:
      "Subscapularis dysfunction may reduce internal-rotation strength.",
  },
};
// Functional groups are curriculum annotations on static source surfaces, not activation data.
export const FUNCTION_STUDIES = {
  elevation: {
    nerves: ['ZA_suprascapular'],
    title: "Help lift the arm",
    label: "Elevation",
    view: "superior",
    ids: ["FJ1506"],
    text: "Supraspinatus contributes to abduction. Look above the scapular spine, then follow the supplied surface toward the humerus.",
    task: "Orbit beneath the acromion. Which parts of the muscle become hidden?",
    boundary:
      "The model shows a muscle surface, not a separately segmented tendon or a moving subacromial space.",
  },
  external: {
    nerves: ['ZA_suprascapular','ZA_axillary'],
    title: "Two posterior rotators",
    label: "External rotation",
    view: "posterior",
    ids: ["FJ1500", "FJ1508"],
    text: "Infraspinatus and teres minor contribute to external rotation. Compare the broad posterior muscle with its smaller, inferior neighbor.",
    task: "Select each muscle. Compare their position and innervation in the structure notes.",
    boundary:
      "Highlighting identifies a functional group; brightness does not represent force or muscle activation.",
  },
  internal: {
    nerves: ['ZA_upper_subscapular','ZA_lower_subscapular'],
    title: "Find the anterior rotator",
    label: "Internal rotation",
    view: "anterior",
    ids: ["FJ1504"],
    text: "Subscapularis contributes to internal rotation. Turn toward the rib-facing surface to find the anterior member of the cuff.",
    task: "Orbit from anterior to posterior. Notice why one view cannot show the entire cuff.",
    boundary:
      "The lesser-tubercle insertion is described in the curriculum. Its footprint is not segmented on this surface.",
  },
  stability: {
    nerves: ['ZA_suprascapular','ZA_axillary','ZA_upper_subscapular','ZA_lower_subscapular'],
    title: "A cuff around a mobile joint",
    label: "Stability",
    view: "lateral",
    ids: [...SITS],
    text: "The four cuff muscles help stabilize the glenohumeral joint. Inspect how their surfaces are distributed around the proximal humerus.",
    task: "Compare anterior and posterior perspectives with the orientation cube. Locate all four muscles without separating them.",
    boundary:
      "This is a static anatomical study. Joint forces, tissue deformation and scapulohumeral rhythm are not simulated.",
  },
};
export const QUIZ_LENGTH = 12;
export function quizComplete(state) {
  return state.quiz.index >= QUIZ_LENGTH;
}
export function quizSummary(state) {
  return ["Identification", "Relationships", "Function"].map((level) => {
    const rows = state.quiz.history.filter((r) => r.level === level);
    return {
      level,
      correct: rows.filter((r) => r.firstAttempt).length,
      total: rows.length,
    };
  });
}
export const SOURCES = [
  {
    title: 'Bacle et al. · Infraspinatus and teres minor: fresh cadaver dissection study (2017)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/27286948/',
  },
  {
    title: "Anatomy, Rotator Cuff · StatPearls / NCBI",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK441844/",
  },
  {
    title: "Scapulohumeral Muscles · StatPearls / NCBI",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK546633/",
  },
  {
    title: "US anatomy of the shoulder · peer-reviewed pictorial essay",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3553044/",
  },
];
export function createState() {
  const order = [];
  for (let round = 0; round < 3; round++) {
    const remaining = [...SITS];
    while (remaining.length) {
      const candidates = remaining.filter((id) => id !== order.at(-1));
      const id = candidates[Math.floor(Math.random() * candidates.length)];
      order.push(id);
      remaining.splice(remaining.indexOf(id), 1);
    }
  }
  return {
    dissection: { active: false, depth: null, step: 0, tool: "probe", removed: [], offsets: {}, undo: [], found: [] },
    mode: "explore",
    presenting: false,
    study: null,
    view: "posterior",
    selected: null,
    isolated: false,
    atlas: true,
    peel: 2,
    staged: [],
    undo: [],
    lesson: 0,
    sourceStudy: false,
    studyNerves: false,
    observations: {},
    exposures: [],
    quiz: {
      order,
      index: 0,
      score: 0,
      answered: false,
      retried: false,
      revealed: false,
      attempts: [],
      previous: null,
      history: [],
    },
    section: false,
  };
}
export function visibility(state, id) {
  if (state.mode === "peel" && state.dissection.active) {
    if (!dissectionIds(state).includes(id)) return "hidden";
    return (ATLAS_GROUPS.bones.includes(id) || state.isolated && state.selected && state.selected !== id) && state.selected !== id ? "ghost" : "visible";
  }
  const p = PRESETS[state.view];
  if(state.sourceStudy && ['learn','quiz'].includes(state.mode)) {
    if(!ATLAS_IDS.includes(id))return 'hidden';
    const study=studyFor(state);
    let value=p.visible.includes(id)?'visible':p.ghost.includes(id)?'ghost':'hidden';
    if(study) {
      value=ATLAS_GROUPS.bones.includes(id)||study.ids.includes(id)?'visible':ATLAS_GROUPS.cuff.includes(id)?'ghost':'hidden';
      if(state.studyNerves)value=study.nerves.includes(id)?'visible':[...ATLAS_GROUPS.bones,...study.ids].includes(id)?'ghost':'hidden';
    }
    if(state.mode==='quiz'&&ATLAS_GROUPS.cuff.includes(id))value=state.quiz.revealed&&id!==question(state)?.id?'ghost':'visible';
    if(state.selected===id&&state.mode!=='quiz')value='visible';
    if(state.isolated&&state.selected&&state.selected!==id&&value==='visible')value='ghost';
    return value;
  }
  const atlasView = Boolean(ATLAS_VIEWS[state.view]);
  if (ATLAS_IDS.includes(id) && (!atlasView || state.mode !== "explore")) return "hidden";
  if (atlasView && state.mode === "explore" && !ATLAS_IDS.includes(id)) return "hidden";
  let value = p.visible.includes(id)
    ? "visible"
    : p.ghost.includes(id)
      ? "ghost"
      : "hidden";
  if (state.mode === "peel") {
    value = [...BONES, ...SITS].includes(id) ? "visible" : "hidden";
    if (DELTOID.includes(id))
      value =
        state.peel === 0 ? "visible" : state.peel === 1 ? "ghost" : "hidden";
    if (state.peel === 4 && SITS.includes(id) && id !== state.selected)
      value = "ghost";
  }
  if (state.mode === "learn" && FUNCTION_STUDIES[state.study]) {
    const group = FUNCTION_STUDIES[state.study].ids;
    value =
      BONES.includes(id) || group.includes(id)
        ? "visible"
        : SITS.includes(id)
          ? "ghost"
          : "hidden";
  }
  if (state.selected === id && state.mode !== "quiz") value = "visible";
  if (state.mode === "quiz" && SITS.includes(id)) value = state.quiz.revealed&&id!==question(state)?.id ? "ghost" : "visible";
  if (
    state.isolated &&
    state.selected &&
    id !== state.selected &&
    value === "visible"
  )
    value = "ghost";
  return value;
}
export function stage(state, id) {
  if (!SITS.includes(id) || state.staged.includes(id)) return;
  state.undo.push([...state.staged]);
  state.staged.push(id);
  state.peel = 3;
}
export function undoStage(state) {
  if (state.undo.length) state.staged = state.undo.pop();
}
export function reassemble(state) {
  if (state.staged.length) state.undo.push([...state.staged]);
  state.staged = [];
}
export function question(state) {
  if (quizComplete(state)) return null;
  const id = state.quiz.order[state.quiz.index],
    level = Math.floor(state.quiz.index / 4);
  const relation = {
    FJ1506: "Select the cuff muscle above the scapular spine.",
    FJ1504: "Select the anterior rotator-cuff muscle.",
    FJ1500: "Select the broad posterior muscle below the scapular spine.",
    FJ1508: "Which cuff muscle lies inferior to infraspinatus?",
  };
  return {
    id: state.sourceStudy?SOURCE_IDS[id]:id,
    prompt:
      level >= 2
        ? {
            FJ1506:
              "Which cuff muscle above the scapular spine contributes to arm abduction?",
            FJ1504:
              "Select the cuff muscle that contributes to internal rotation.",
            FJ1500:
              "Select the broad posterior external rotator supplied by the suprascapular nerve.",
            FJ1508:
              "Select the smaller posterior external rotator supplied by the axillary nerve.",
          }[id]
        : level
          ? relation[id]
          : `Identify ${CURRICULUM[id].name.toLowerCase()}.`,
    view: learningView(state,level === 0 ? (id === "FJ1504" ? "anterior" : "posterior") : "lateral"),
    studyView: learningView(state,id === "FJ1504" ? "anterior" : id === "FJ1506" ? "superior" : "posterior"),
    level: level >= 2 ? "Function" : level ? "Relationships" : "Identification",
  };
}
export function answer(state, id) {
  if (quizComplete(state) || state.quiz.answered) return "answered";
  state.quiz.attempts.push(id);
  const correct = id === question(state).id;
  if (correct) {
    state.quiz.answered = true;
    if (!state.quiz.retried) state.quiz.score++;
    state.quiz.history.push({
      id,
      level: question(state).level,
      firstAttempt: !state.quiz.retried,
      assisted: state.quiz.revealed,
      attempts: [...state.quiz.attempts],
    });
    return "correct";
  }
  state.quiz.retried = true;
  return "retry";
}
export function revealQuiz(state) {
  if(quizComplete(state)||state.quiz.answered||state.quiz.revealed)return false;
  state.quiz.revealed=true;state.quiz.retried=true;return true;
}
export function quizFeedback(state) {
  const q=question(state);if(!q)return null;
  const target=curriculumFor(q.id),picked=curriculumFor(state.quiz.attempts.at(-1));
  const fact=q.level==='Function'?target.action+' '+target.innervation:target.relationship;
  if(state.quiz.answered)return {kind:'correct',title:target.name,text:fact,credit:state.quiz.revealed?'Completed with 3D guidance · no point added':state.quiz.retried?'Completed after retry · no point added':'Correct on your first attempt · +1'};
  if(state.quiz.revealed)return {kind:'study',title:'Study '+target.name,text:target.relationship,credit:'The answer is labelled in 3D. Select it to finish; no point will be added.'};
  if(!state.quiz.attempts.length)return null;
  return {kind:'retry',title:picked?'You selected '+picked.name:'You selected supporting anatomy',text:(picked?picked.relationship+' ':'')+'Look for: '+fact,credit:'Retry for learning · no first-attempt point'};
}
export function quizReview(state) {
  return learningIds(state).map(id=>{const rows=state.quiz.history.filter(r=>r.id===id);return{id,total:rows.length,correct:rows.filter(r=>r.firstAttempt).length,assisted:rows.filter(r=>r.assisted).length};}).sort((a,b)=>a.correct-b.correct);
}
export function nextQuestion(state) {
  if (quizComplete(state) || !state.quiz.answered) return false;
  state.quiz.previous = question(state).id;
  state.quiz.index++;
  state.quiz.answered = false;
  state.quiz.retried = false;
  state.quiz.revealed = false;
  state.quiz.attempts = [];
  return true;
}
export function layoutLabels(items, width, height) {
  const gap = 44,
    margin = 18;
  const sides = [[], []];
  for (const item of items) sides[item.x < width / 2 ? 0 : 1].push(item);
  return sides.flatMap((side, i) => {
    side.sort((a, b) => a.y - b.y);
    const maxY = height - 70;
    let y = Math.min(220, Math.max(70, maxY - (side.length - 1) * gap));
    return side.map((item, index) => {
      y = Math.max(y, Math.min(item.y, maxY - (side.length - index - 1) * gap));
      const out = { ...item, labelX: i ? width - 180 : margin, labelY: y };
      y += gap;
      return out;
    });
  });
}
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export function zoomDistance(distance, delta) {
  return clamp(distance * Math.exp(delta), 1.4, 7.5);
}
export function isClick(start, end, multi) {
  return !multi && Math.hypot(end.x - start.x, end.y - start.y) < 6;
}
