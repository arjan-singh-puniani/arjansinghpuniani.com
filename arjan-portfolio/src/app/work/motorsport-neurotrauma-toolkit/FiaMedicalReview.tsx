"use client";

import {useState} from "react";
import {APPENDIX_L,FIA_GUIDE,guideSections,reviewBrief,reviewDate,reviewFocuses,statusLabels,type ReviewStatus,type SceneEvidence} from "@/content/fia-medical-review";
import styles from "./fia-review.module.css";

type Props={scene:SceneEvidence|null;onClearScene:()=>void};
export function FiaMedicalReview({scene,onClearScene}:Props) {
 const [focusId,setFocusId]=useState("head");
 const [statuses,setStatuses]=useState<Record<string,ReviewStatus>>({});
 const [message,setMessage]=useState("");
 const [showText,setShowText]=useState(false);
 const focus=reviewFocuses.find(item=>item.id===focusId)!;
 const supplied=focus.items.filter(item=>statuses[focus.id+":"+item.id]==="supplied").length;
 const brief=reviewBrief(focus,statuses,scene);
 async function copyBrief(){
  try{await navigator.clipboard.writeText(brief);setMessage("Demonstration brief copied with sources, unresolved questions and the decision boundary.");}
  catch{setShowText(true);setMessage("Clipboard unavailable. Select the complete brief below.");}
 }
 function printReview(){
  document.body.dataset.printFia="true";
  const cleanup=()=>{delete document.body.dataset.printFia;window.removeEventListener("afterprint",cleanup);};
  window.addEventListener("afterprint",cleanup,{once:true});
  try{window.print();}catch{cleanup();setMessage("Print preview is unavailable. Copy the evidence brief instead.");}
 }
 return <section id="fia-review" className={styles.review} aria-labelledby="fia-review-heading" tabIndex={-1}>
  <div className={styles.wrap}><noscript><p>The interactive statuses need JavaScript. The initial head-injury reference and links to the full FIA publication remain available.</p></noscript>
   <header className={styles.heading}>
    <div><h2 id="fia-review-heading">Prepare the evidence<br/>for medical review.</h2><p>Connect selected FIA guidance to a medical reviewer’s evidence needs. Explore fictional statuses and create a source-linked brief.</p></div>
    <p className={styles.edition}>Independent educational prototype<br/><strong>2027 guidance · published 4 November 2026</strong><br/>Reviewed {reviewDate}. Fictional examples only.</p>
   </header>
   <div className={styles.context}>
    <p><strong>Evidence status does not determine medical fitness or F1 eligibility.</strong> Medical decisions belong with the examining doctor and ASN (National Sporting Authority).</p>
    <details><summary>Authority, editions and the 2% reference</summary>
     <p>The guide is nonbinding. <a href={FIA_GUIDE+"#page=4"}>FIA guidance, pp. 4–6</a>. Appendix L separates medical examination from Super Licence requirements. <a href={APPENDIX_L+"#page=34"}>2026 Appendix L, Ch. II</a> · <a href={APPENDIX_L+"#page=16"}>Ch. I, Art. 13</a>.</p>
     <p>Edition check remains open: the public listing checked on {reviewDate} showed Appendix L 2026. Confirm the applicable licensing edition, ASN and championship provisions for a 2027 event. <a href="https://www.fia.com/regulation/category/123">Check FIA regulations</a>.</p>
     <p>The guide discusses <strong>2% per year</strong> as an upper benchmark for incapacity risk. This is a medical risk judgment, not a score derived from this checklist or vehicle forces. <a href={FIA_GUIDE+"#page=6"}>Source: p. 6</a>.</p>
     <p>These evidence fields are my information-design interpretation. They do not reproduce an official FIA form or cover the entire medical examination.</p>
    </details>
   </div>
   <div className={styles.workspace}>
    <aside className={styles.reference} aria-label="Published guidance reference">
     <label htmlFor="medical-focus">Review focus</label><select id="medical-focus" value={focusId} onChange={event=>{setFocusId(event.target.value);setMessage("");setShowText(false);}}>{reviewFocuses.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select>
     <h3>Published reference</h3><p id="medical-reference">{focus.reference}</p><a href={FIA_GUIDE+"#page="+focus.page}>Read the 2027 guidance · pp. {focus.pages}</a>
    </aside>
    <div id="medical-evidence" className={styles.paper} tabIndex={-1}>
     <div className={styles.paperHeader}><h3>{focus.title}<small className={styles.paperSubtitle}>Medical evidence checklist</small></h3><span>Fictional demonstration<br/>No patient entry</span></div>
     <div className={styles.sceneReceipt}>
      <h4>Scene context <span>Separate from clinical findings</span></h4>
      {scene?<><p className={styles.receiptTime}>Model capture: <time dateTime={scene.capturedAt}>{scene.capturedAt.replace("T"," ").replace("Z"," UTC")}</time></p><p>{scene.observations.join(" ")}</p><p className={scene.stale?styles.stale:styles.receiptLimit}>{scene.stale?"The viewer changed after this receipt. Capture and transfer again to update it; clinical statuses are unchanged.":"This receipt documents the virtual model only. It supplies no examination, test result or individual injury risk."}</p><button type="button" className={styles.clearScene} onClick={onClearScene}>Clear model receipt</button></>:<p>No scene receipt supplied. In the motorcycle study, capture a handoff and choose <strong>Use scene in medical review</strong>. Clinical evidence stays independent.</p>}
     </div>
     <p className={styles.progress} role="status" aria-live="polite"><strong>{supplied} of {focus.items.length}</strong> evidence items marked noted in this demo. This counts documentation, not medical fitness.</p>
     <ol className={styles.checklist}>{focus.items.map(item=>{
      const key=focus.id+":"+item.id,status=statuses[key]||"missing";
      return <li key={key} data-evidence-state={status}><div><h4>{item.label}</h4><p>{item.method}</p><details className={styles.rationale}><summary>What needs checking?</summary><p>{item.question}</p><a href={FIA_GUIDE+"#page="+item.page}>Reference context · FIA 2027 p. {item.page}</a></details></div><div className={styles.statusControl}><label htmlFor={"evidence-"+key}>Evidence status<span className={styles.srOnly}> for {item.label}</span></label><select id={"evidence-"+key} value={status} onChange={event=>{setStatuses({...statuses,[key]:event.target.value as ReviewStatus});setMessage("");}}>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><p className={styles.printOnly}>{statusLabels[status]}</p></div></li>;
     })}</ol>
     <div className={styles.decision}><strong>Medical decision: not issued.</strong><p>Marked evidence does not establish fitness, a return date or F1 eligibility. Actual clinical interpretation, the applicable rules and the responsible medical decision remain outside this demonstration.</p></div>
     <div className={styles.actions}><button type="button" onClick={()=>{setStatuses({...statuses,...Object.fromEntries(focus.items.map((item,index)=>[focus.id+":"+item.id,index<2?"supplied":index===2?"question":"missing"]))});setMessage("Fictional example loaded. No real clinical record or medical decision is supplied.");}}>Load fictional example</button><button type="button" onClick={copyBrief}>Copy evidence brief</button><button type="button" onClick={printReview}>Print this review</button><button type="button" onClick={()=>{setStatuses({});setMessage("Demonstration statuses reset. The dated scene receipt is retained.");}}>Reset statuses</button></div>
     <p className={styles.message} role="status">{message}</p>
     {showText&&<pre className={styles.copyFallback} tabIndex={0}>{brief}</pre>}
     <p className={styles.paperFoot}>Educational discussion prototype by Arjan Singh Puniani · source review {reviewDate}. Statuses are illustrative user selections. No real patient information is entered, stored or transmitted. <a href={FIA_GUIDE+"#page="+focus.page}>2027 guidance, pp. {focus.pages}</a> · <a href={APPENDIX_L+"#page=34"}>Appendix L 2026, Ch. II</a>. Applicable licensing edition and medical decision are unresolved.</p>
    </div>
   </div>
   <section className={styles.tools} aria-labelledby="medical-tools-heading"><h3 id="medical-tools-heading">What the tools can contribute</h3><div className={styles.toolRow}><strong>Scene capture</strong><p>Model observation, source and capture time. In a real incident, an authorised incident record would be a different evidence source.</p><span>Context only</span></div><div className={styles.toolRow}><strong>Clinical assessments</strong><p>History, examination and relevant test reports interpreted by qualified personnel. This interface organizes demonstration statuses; it does not perform these assessments.</p><span>Medical evidence</span></div><div className={styles.toolRow}><strong>Neural-engineering research</strong><p>BCI calibration or other research signals need their own validation and provenance. This project establishes no substitute for the required medical assessment.</p><span>Research boundary</span></div></section>
   <details className={styles.guideIndex}><summary>Browse the full 2027 guidance by section</summary><p>The interactive checklist covers the three selected review areas. Other topics remain direct references to the FIA publication.</p><ul>{guideSections.map(([title,page])=><li key={title}><a href={FIA_GUIDE+"#page="+page}>{title}<span>p. {page}</span></a></li>)}</ul></details>
   <p className={styles.clinicalScope}>Potential clinical use would require a separately governed implementation with qualified review, approved workflows, controlled records and validation. This published portfolio prototype uses fictional evidence only.</p>
  </div>
 </section>;
}
