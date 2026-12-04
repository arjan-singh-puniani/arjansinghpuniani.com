export const FIA_GUIDE = "https://www.fia.com/sites/default/files/medical_guidelines_for_drivers_2027.pdf";
export const APPENDIX_L = "https://www.fia.com/system/files/documents/appendix_l_2026_publie_le_24_juin_2026.pdf";
export const reviewDate = "3 December 2026";
export type ReviewStatus = "missing" | "supplied" | "question";
export const statusLabels: Record<ReviewStatus,string> = {missing:"Not supplied",supplied:"Evidence noted · demo",question:"Question for clinician"};
export type SceneEvidence = {capturedAt:string;observations:string[];stale:boolean};
export function readSceneEvidence(value:unknown):SceneEvidence|null {
  if (!value || typeof value!=="object") return null;
  const data=value as Record<string,unknown>;
  if (typeof data.capturedAt!=="string" || data.capturedAt.length!==24 || !Number.isFinite(Date.parse(data.capturedAt)) || new Date(data.capturedAt).toISOString()!==data.capturedAt) return null;
  if (!Array.isArray(data.observations) || !data.observations.length || data.observations.length>32 || !data.observations.every(item=>typeof item==="string"&&item.trim().length>0&&item.length<=400)) return null;
  return {capturedAt:data.capturedAt,observations:[...data.observations],stale:false};
}
export type EvidenceItem = {id:string;label:string;method:string;question:string;page:number};
export type ReviewFocus = {id:string;title:string;pages:string;page:number;reference:string;items:EvidenceItem[]};
// Short source summaries; the evidence questions and workflow are original design.
export const reviewFocuses:ReviewFocus[] = [
 {id:"head",title:"Head-injury review",pages:"17–18",page:17,
  reference:"The guide considers event history, early neurological state, investigations and recovery with ASN review. Its suggested intervals are not automatic return dates.",
  items:[
   {id:"history",label:"Event and symptom history",method:"Dated account from the rider, witnesses and clinical record; identify each source.",question:"Are the event time, memory gaps and any reported blackout distinguished from what was observed?",page:17},
   {id:"examination",label:"Clinical examination record",method:"Qualified clinician’s examination and documented initial neurological observations, including GCS where recorded.",question:"Who examined the driver, when, and which findings remain unavailable? A model capture cannot fill this field.",page:17},
   {id:"investigations",label:"Investigation and procedure records",method:"Reports of imaging or surgery already performed, where relevant to the clinician’s review.",question:"Is the original report available? This field does not request imaging or infer a result from vehicle damage.",page:17},
   {id:"followup",label:"Recovery and follow-up evidence",method:"Treating clinician’s follow-up documentation and any requested specialist opinion.",question:"Does the record describe change over time and the remaining clinical questions?",page:18},
   {id:"medical-review",label:"Examining-doctor / ASN review",method:"Document the responsible medical reviewer and the applicable licensing process.",question:"Which medical questions remain for the doctor or ASN? The demonstration does not issue their decision.",page:18}
  ]},
 {id:"cardiac",title:"Cardiovascular assessment",pages:"9–10",page:9,
  reference:"For applicants aged 59 or younger at the year’s start, the guide specifies an ECG within 36 months. The 60-plus pathway adds cardiology review, periodic investigations and intervening ECGs.",
  items:[
   {id:"context",label:"Application context and relevant history",method:"Licence-year age band, existing clinical records and the examiner’s account of applicability.",question:"Has the correct age-dependent reference been selected by the responsible examiner?",page:9},
   {id:"bp",label:"Blood-pressure evidence",method:"Clinical measurement record with date, method and interpretation by the examiner.",question:"Are source and measurement context documented rather than a single unexplained number?",page:9},
   {id:"ecg",label:"ECG record and interpretation",method:"A dated clinical ECG and the clinician’s report, using the relevant licensing context.",question:"Does the record include the actual tracing/report and the examiner’s interpretation? This page does not analyse ECGs.",page:9},
   {id:"specialist",label:"Additional reports when requested",method:"Relevant cardiology or investigation reports selected by the responsible clinician.",question:"Which requested evidence is present, and which is still awaited? This is not a universal test order.",page:9},
   {id:"medical-review",label:"Examining-doctor / ASN review",method:"Record ownership of unresolved cardiovascular and licensing questions.",question:"Who will interpret the evidence and address any exception or further assessment?",page:10}
  ]},
 {id:"vision",title:"Vision assessment",pages:"22",page:22,
  reference:"The guide gives acuity references of 6/9 for each eye and 6/6 binocularly, with or without correction. It describes a 120° bilateral field with the central 20° unaffected. Regulatory exceptions require separate review.",
  items:[
   {id:"acuity",label:"Visual-acuity report",method:"Qualified examiner’s recorded results, including test conditions and correction used.",question:"Are the two eyes and binocular result separately documented? This screen is not an acuity chart.",page:22},
   {id:"colour",label:"Colour-vision evidence",method:"Appropriate clinical colour-vision assessment and any specialist follow-up.",question:"Has the examiner recorded the method and interpretation? An uncalibrated browser display is not a clinical colour test.",page:22},
   {id:"fields",label:"Visual-field evidence where relevant",method:"Clinical field-test report and specialist interpretation when required for the individual review.",question:"Are source, method and the examiner’s questions explicit? The illustration does not measure a visual field.",page:22},
   {id:"procedures",label:"Relevant treatment or procedure records",method:"Clinical records of relevant eye procedures or correction, where applicable.",question:"Has applicability been established by the examiner instead of treating every field as a mandatory test?",page:22},
   {id:"medical-review",label:"Examining-doctor / ASN review",method:"Responsible examiner’s review of results and applicable regulatory provisions.",question:"Have exceptions and the correct Appendix L edition been checked? Baseline numbers alone cannot settle eligibility.",page:22}
  ]}
];
export const guideSections = [
 ["Cardiology",9],["Dermatology",10],["Gastrointestinal",11],["Genitourinary",11],["Haematology",13],["Infectious diseases",13],["Metabolic & endocrinology",14],["Mental health",14],["Musculoskeletal",17],["Neurology",17],["Obstetrics & gynaecology",19],["Oncology",19],["ENT",21],["Respiratory",21],["Vision",22]
] as const;
export function reviewBrief(focus:ReviewFocus,statuses:Record<string,ReviewStatus>,scene:SceneEvidence|null) {
 const rows=focus.items.map(item=>`${item.label}: ${statusLabels[statuses[focus.id+":"+item.id]||"missing"]}`);
 return ["MOTORSPORT MEDICAL EVIDENCE REVIEW · FICTIONAL DEMONSTRATION","Independent educational prototype by Arjan Singh Puniani. No patient record, medical certificate or fitness decision.","FOCUS: "+focus.title,
 "SOURCE CONTEXT: FIA Medical Guidelines for Drivers 2027, published 4 November 2026; nonbinding guidance. Appendix L 2026 is a separate regulation reference. Applicable 2027 licensing edition, ASN requirements and championship rules require confirmation.",
 scene?`SCENE SOURCE: visitor-edited 3D model, captured ${scene.capturedAt}. ${scene.stale?"STALE: later scene edits are not incorporated.":"Frozen source receipt, not a clinical finding."}
${scene.observations.join("\n")}`:"SCENE SOURCE: no model receipt supplied. Vehicle observations do not supply clinical findings.",
 "DEMONSTRATION EVIDENCE STATUSES:\n"+rows.join("\n"),
 "UNRESOLVED: actual history, examination, interpretation, individual incapacity risk, applicable licensing provisions, named medical reviewer and their decision. Marking evidence as noted does not resolve these questions.",
 "MEDICAL DECISION: not issued. Completion is evidence bookkeeping only; no F1 eligibility, return date or approval is calculated.",
 "REFERENCES:\n"+FIA_GUIDE+"#page="+focus.page+"\n"+APPENDIX_L+"#page=34\nhttps://www.fia.com/regulation/category/123",
 "Prototype reviewed "+reviewDate+". No real patient information is entered, stored or transmitted."
 ].join("\n\n");
}
