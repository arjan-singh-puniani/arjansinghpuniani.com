"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { handoffCase, caseHandoffText } from "@/content/handoff-case";
import { Cite } from "./Cite";
import styles from "./handoff-workbench.module.css";

export function HandoffWorkbench() {
  const [active, setActive] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null, null]);
  const [ready, setReady] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  useEffect(() => setReady(true), []);
  const packet = handoffCase[active];
  const answer = answers[active];
  const preserved = handoffCase.filter((item, index) => answers[index] === item.faithful).length;

  async function copyRecord() {
    try {
      await navigator.clipboard.writeText(caseHandoffText());
      setCopyStatus("Fictional handoff copied, including sources and limitations.");
    } catch {
      setCopyStatus("Copy is unavailable. Select the record text below or use the printable worksheet.");
    }
  }

  return <div className={styles.workbench}>
    <div className={styles.caseBar}><strong>Case M01 · Entirely fictional</strong><span>Four source accounts. One handoff.</span></div>
    <noscript><p className={styles.noScript}>Read the complete <a href="#handoff">fictional worksheet and field rationale</a> without JavaScript. The choices below require JavaScript.</p></noscript>
    <div className={styles.packetNav} role="group" aria-label="Choose a source packet">
      {handoffCase.map((item, index) => <button key={item.title} type="button" disabled={!ready} aria-pressed={active === index} aria-controls="source-packet" onClick={() => setActive(index)}>
        <span className={styles.packetIndex} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><span>{item.title}<small>{answers[index] === item.faithful ? "Account preserved" : "Inspect the account"}</small></span>
      </button>)}
    </div>
    <div className={styles.workspace}>
      <section id="source-packet" className={styles.sourcePacket} aria-labelledby="packet-title">
        <div className={styles.packetVisual} data-visual={packet.image}>
          {packet.image === "vehicle" && <Image src="/images/neurotrauma/rb19-stage.webp" alt="Artist reconstruction of the Red Bull RB19. Reference image only; not a crash record." width={1536} height={864} sizes="(max-width: 800px) 90vw, 650px"/>}
          {packet.image === "cockpit" && <Image src="/images/neurotrauma/cockpit-cutaway-plate.webp" alt="Illustrative cutaway of driver protection. Not a view of a patient or this fictional incident." width={1536} height={1024} sizes="(max-width: 800px) 90vw, 650px"/>}
          {packet.image === "brain" && <Image src="/images/neurotrauma/brain-sagittal-plate.webp" alt="Anatomical reference illustration. No injury, patient scan or calculated tissue response is depicted." width={1536} height={1024} sizes="(max-width: 800px) 90vw, 650px"/>}
          {packet.image === "record" && <div className={styles.receiptDiagram} aria-label="Request sent; receiving acknowledgement unconfirmed"><span>Responder</span><svg viewBox="0 0 180 50" aria-hidden="true"><path d="M0 17H166m-10-9 10 9-10 9"/><path d="M180 30H14m10-9-10 9 10 9" strokeDasharray="4 5"/></svg><span>Medical team</span><strong>Request sent</strong><em>Acceptance unconfirmed</em></div>}
          <span className={styles.visualCaption}>{packet.image === "vehicle" ? <>Reference model · Redgrund · CC BY 4.0 <Cite id="rb19"/></> : packet.image === "record" ? "Communication state · fictional example" : "Reference illustration · no injury depicted"}</span>
        </div>
        <div className={styles.packetCopy}>
          <div className={styles.packetMeta}><span>{packet.source}</span><span>{packet.phase}</span></div>
          <h3 id="packet-title" tabIndex={-1}>{packet.title}</h3><p className={styles.account}>{packet.account}</p>
          <fieldset className={styles.wording} disabled={!ready}><legend>{packet.question}</legend>
            {packet.options.map((option, index) => <label key={option} data-selected={answer === index}><input type="radio" name={`case-wording-${active}`} checked={answer === index} onChange={() => { setAnswers(previous => previous.map((value, i) => i === active ? index : value)); setCopyStatus(""); }}/><span>{option}</span></label>)}
          </fieldset>
          <div className={styles.feedback} data-status={answer === null ? "waiting" : answer === packet.faithful ? "preserved" : "review"} role="status" aria-atomic="true">
            {answer === null ? <p>Choose the wording you would carry forward. The record will show source-supported statements only.</p> : <><strong>{answer === packet.faithful ? "Source and limits preserved." : "That wording goes beyond the source."}</strong><p>{packet.reason} <Cite id={packet.citation}/></p></>}
          </div>
          <div className={styles.packetActions}>{active < 3 ? <button type="button" disabled={!ready} onClick={() => { setActive(active + 1); requestAnimationFrame(() => { const title = document.getElementById("packet-title"); title?.focus({ preventScroll: true }); title?.scrollIntoView({ block: "start", behavior: "instant" }); }); }}>Next source account <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg></button> : <a href="#case-record">Review the assembled record</a>}<button type="button" disabled={!ready} onClick={() => { setAnswers([null,null,null,null]); setActive(0); setCopyStatus(""); }}>Start again</button></div>
        </div>
      </section>
      <aside id="case-record" className={styles.caseRecord} aria-labelledby="case-record-title">
        <div className={styles.recordTitle}><h3 id="case-record-title">What travels<br/>with the driver.</h3><span aria-label={`${preserved} of 4 source accounts preserved`}>{preserved}<small>/ 4 accounts</small></span></div>
        <p className={styles.recordIntro}>A record of the available information. Assessment and acceptance remain pending, even when all four accounts are preserved.</p>
        <dl className={styles.recordFields}>{handoffCase.map((item, index) => <div key={item.title} data-preserved={answers[index] === item.faithful}><dt>{item.title}</dt><dd>{answers[index] === item.faithful ? <><p>{item.record}</p><small>{item.source} · {item.phase}</small></> : <p className={styles.emptyField}>Source wording not yet preserved.</p>}</dd></div>)}</dl>
        <div className={styles.unknowns}><h4>Unresolved in every version</h4><p>Head loading, clinical findings, diagnosis, other injuries, symptom progression, disposition and fitness to compete.</p><p>Timing is a relative sequence only. No clock times or intervals are supplied.</p></div>
        <button type="button" className={styles.copyButton} disabled={preserved !== 4} onClick={copyRecord}>Copy fictional handoff <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v16h12v-4M8 4V1h12v15H8Z"/></svg></button>
        <p className={styles.copyStatus} role="status">{copyStatus || (preserved === 4 ? "Four accounts preserved. This is not clinical clearance." : "Inspect each account to assemble the demonstration.")}</p>
        {copyStatus.startsWith("Copy is unavailable") && <pre className={styles.copyFallback} tabIndex={0}>{caseHandoffText()}</pre>}
        <a className={styles.worksheetLink} href="#handoff">Full printable worksheet & field rationale</a>
      </aside>
    </div>
    <p className={styles.caseFooter}>An authored communication exercise, not a clinical test. No score for injury severity or fitness; no patient information collected. Design rationale: <Cite id="handoff"/> <Cite id="concussion"/></p>
  </div>;
}
