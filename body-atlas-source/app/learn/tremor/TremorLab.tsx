'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { atlasPath } from '@/lib/deployment';
import { tremorMechanisms } from '@/lib/tremor-mechanisms';
import DeviceMechanism from '@/components/DeviceMechanism';
import { LearningSources, TremorClaim, TremorComparison, TremorSourceLedger } from '@/components/TremorEvidence';
import { postQuestions, preQuestions, scoreLab, tremorSources, tremorVersion, type LabQuestion } from '@/lib/tremor-lab';

const AnatomyScene = dynamic(()=>import('@/components/AnatomyScene'),{ssr:false});
const thalamus = 'UBERON:0001897';
const ignoreSelection = () => {};

function Questions({ questions, answers, onAnswer, locked, feedback }: {
  questions:LabQuestion[]; answers:Record<string,number>; onAnswer:(id:string,answer:number)=>void; locked:boolean; feedback?:boolean;
}) {
  return <>{questions.map(q=><div className="lab-question" key={q.id}><fieldset disabled={locked}>
    <legend>{q.prompt}</legend>
    {q.choices.map((choice,i)=><label key={choice}><input type="radio" name={q.id} value={i} required checked={answers[q.id]===i} onChange={()=>onAnswer(q.id,i)} />{choice}</label>)}
  </fieldset>{feedback && <div className="lab-feedback"><p><strong>{answers[q.id]===q.correct ? 'Correct.' : 'Revisit this distinction.'}</strong> {q.explanation}</p><p>Supported answer: {q.choices[q.correct]}</p><LearningSources ids={q.sources} /></div>}</div>)}</>;
}

export default function TremorLab() {
  const [ready,setReady] = useState(false), [now,setNow] = useState<number>();
  const [phase,setPhase] = useState<'intro'|'baseline'|'learning'|'feedback'>('intro');
  const [pre,setPre] = useState<Record<string,number>>({}), [post,setPost] = useState<Record<string,number>>({});
  const [baselineDone,setBaselineDone] = useState(false), [startedAt,setStartedAt] = useState(''), [completedAt,setCompletedAt] = useState('');
  const [loadModel,setLoadModel] = useState(false), [modelStatus,setModelStatus] = useState('Not loaded'), [modelAttempt,setModelAttempt] = useState(0);
  const [isolated,setIsolated] = useState(false), [view,setView] = useState({opposite:false,revision:0});
  const [actions,setActions] = useState<string[]>([]), [mechanism,setMechanism] = useState<'activa'|'exablate'>('activa'), [step,setStep] = useState(0);
  const [reasoning,setReasoning] = useState('');
  const learningHeading = useRef<HTMLHeadingElement>(null), feedbackHeading = useRef<HTMLHeadingElement>(null);
  const baselineHeading = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{ setReady(true); setNow(Date.now()); },[]);
  function mark(action:string) { setActions(current=>current.includes(action) ? current : [...current,action]); }
  function start(baseline:boolean) { setStartedAt(new Date().toISOString()); setPhase(baseline?'baseline':'learning'); requestAnimationFrame(()=>(baseline?baselineHeading:learningHeading).current?.focus()); }
  function beginLearning(event:FormEvent) { event.preventDefault(); setBaselineDone(true); setPhase('learning'); requestAnimationFrame(()=>learningHeading.current?.focus()); }
  function complete(event:FormEvent) { event.preventDefault(); setCompletedAt(new Date().toISOString()); setPhase('feedback'); requestAnimationFrame(()=>feedbackHeading.current?.focus()); }
  const action = tremorMechanisms[mechanism];
  const record = { version:tremorVersion, startedAt, completedAt, baseline:baselineDone?{answers:pre,score:scoreLab(preQuestions,pre)}:null,
    assessment:{answers:post,score:scoreLab(postQuestions,post)},reasoning,spatialActions:actions,sourceIds:tremorSources.map(s=>s.id),
    questions:{baseline:baselineDone?preQuestions:null,application:postQuestions},sources:tremorSources,
    limitations:'Practice record only. Different baseline and final questions do not establish a validated learning gain or clinical competence. No participant or independent expert evaluation has been performed.' };
  return <>
    {phase==='intro' && <section className="lab-start" aria-labelledby="lab-start"><h2 id="lab-start">Start with what you know</h2>
      <div className="lab-actions"><button className="lab-primary" disabled={!ready} onClick={()=>start(true)}>Start the learning task</button><button disabled={!ready} onClick={()=>start(false)}>Explore without baseline</button></div>
      <p>Answer two baseline questions, investigate the evidence, then try four application questions. Your answers stay on this page; download the practice record before leaving. Nothing is submitted or uploaded.</p>
      <p className="lab-limit">Independent anatomical review and educational validation are pending.</p>
    </section>}
    {phase==='baseline' && <section className="lab-section" aria-labelledby="baseline-title"><h2 id="baseline-title" tabIndex={-1} ref={baselineHeading}>Before you investigate</h2><p>Make your best choice. Explanations appear after the final questions.</p>
      <form onSubmit={beginLearning}><Questions questions={preQuestions} answers={pre} onAnswer={(id,answer)=>setPre({...pre,[id]:answer})} locked={false}/><button className="lab-primary" type="submit">Begin the investigation</button></form>
    </section>}
    {(phase==='learning'||phase==='feedback') && <>
      <nav className="lab-wayfinding" aria-label="Investigation sections"><a href="#anatomy">Anatomy</a><a href="#mechanisms">Mechanisms</a><a href="#appraisal">Evidence</a><a href="#assessment">Check understanding</a></nav>
      <section id="anatomy" className="lab-section" aria-labelledby="anatomy-title"><h2 id="anatomy-title" tabIndex={-1} ref={learningHeading}>Locate the region. Question the precision.</h2>
        <p>Isolate the thalamus and view it from opposite angles. Observe how deep it sits within the surrounding brain. Then ask whether this reference can locate VIM precisely.</p>
        <div className="lab-spatial-grid"><figure className="lab-anatomy"><div className="lab-scene" data-model-status={modelStatus}>
          {loadModel ? <AnatomyScene key={modelAttempt} region={thalamus} dissect={isolated} onSelect={ignoreSelection} onReady={()=>setModelStatus('Loaded')} onUnavailable={()=>setModelStatus('Unavailable')} view={view} /> : <div className="lab-model-intro"><h3>Thalamus in spatial context</h3><p>Optional 3D reference · approximately 12 MB. The text and 2D relationship diagram remain available without it.</p><button className="lab-primary" onClick={()=>{setLoadModel(true);setModelStatus('Loading');}}>Load 3D anatomy</button></div>}
        </div><figcaption><span role="status">{modelStatus==='Loaded'?'3D reference loaded':modelStatus==='Loading'?'Loading the reference brain…':modelStatus==='Unavailable'?'3D unavailable. Continue with the 2D relationships below.':'3D loads only when requested.'}</span> Drag to rotate, pinch or scroll to zoom. Camera controls below also work with a keyboard.</figcaption>
          <div className="lab-actions"><button disabled={modelStatus!=='Loaded'} aria-pressed={isolated} onClick={()=>{setIsolated(!isolated);mark('isolate-thalamus');}}>Isolate thalamus</button>
            <button disabled={modelStatus!=='Loaded'} onClick={()=>{setView({opposite:false,revision:view.revision+1});mark('reset-view');}}>Reset oblique view</button>
            <button disabled={modelStatus!=='Loaded'} onClick={()=>{setView({opposite:true,revision:view.revision+1});mark('opposite-view');}}>View from opposite side</button>
            {modelStatus==='Unavailable' && <button onClick={()=>{setModelStatus('Loading');setModelAttempt(modelAttempt+1);}}>Retry 3D</button>}
          </div>
        </figure><div className="lab-anatomy-reading"><h3>2D relationship diagram</h3><ol className="lab-containment"><li>Reference brain<ol><li>Thalamus surfaces<ol><li>VIM is a target described by the sources. Its boundary is <strong>not segmented</strong> here.</li></ol></li></ol></li></ol><TremorClaim id="geometry" /></div></div>
        <p className="lab-attribution">Reference: Kristen Browne and Heidi Schlehlein, HRA male brain v1.3 (2023), <a href="https://doi.org/10.48539/HBM929.XKCL.339" target="_blank" rel="noopener noreferrer">CC BY 4.0 source</a>. Display changes: centering, uniform scale, rotation, material color and selective visibility. No anatomical remodeling or VIM locator.</p>
      </section>
      <section id="mechanisms" className="lab-section" aria-labelledby="mechanism-title"><h2 id="mechanism-title">Separate target, interface and action</h2>
        <div className="lab-actions" role="group" aria-label="Mechanism selection"><button aria-pressed={mechanism==='activa'} onClick={()=>{setMechanism('activa');setStep(0);}}>Implanted DBS</button><button aria-pressed={mechanism==='exablate'} onClick={()=>{setMechanism('exablate');setStep(0);}}>Focused ultrasound</button></div>
        <div className="lab-spatial-grid"><div className="lab-mechanism"><DeviceMechanism id={mechanism} action={action} step={step} playing={false}/><div className="lab-actions" role="group" aria-label="Mechanism steps">{action.steps.map((text,i)=><button key={text} aria-pressed={step===i} onClick={()=>setStep(i)}>{i+1}. {text}</button>)}</div><p className="lab-limit">Qualitative component drawing, not manufacturer CAD, scale or implant placement. {action.limit}</p></div><TremorClaim id={mechanism==='activa'?'dbs':'fus'}/></div>
      </section>
      <section id="appraisal" className="lab-section" aria-labelledby="appraisal-title"><h2 id="appraisal-title">Compare the evidence, not just the dates</h2>
        <TremorComparison/><div className="lab-reading-grid"><TremorClaim id="dbs-population"/><TremorClaim id="fus-population"/></div><TremorClaim id="trial"/><TremorClaim id="chronology"/>
      </section>
      <section id="assessment" className="lab-section" aria-labelledby="assessment-title"><h2 id="assessment-title">Apply the distinctions</h2><p>Use the source links if needed. These are formative questions, not a competence examination.</p>
        <form onSubmit={complete}><Questions questions={postQuestions} answers={post} onAnswer={(id,answer)=>setPost({...post,[id]:answer})} locked={phase==='feedback'} feedback={phase==='feedback'}/>
          <label className="lab-reasoning">What remains unanswered, and which source would you check next? (optional)<textarea value={reasoning} onChange={e=>setReasoning(e.target.value)} maxLength={1200} rows={3}/></label><p className="lab-limit">Use public research information only. Do not enter patient or confidential company information.</p>
          {phase!=='feedback' && <button className="lab-primary" type="submit">Check my understanding</button>}
        </form>
        {phase==='feedback' && <div className="lab-summary"><h3 tabIndex={-1} ref={feedbackHeading}>Your practice record</h3><p>Final questions: {record.assessment.score.correct} of {postQuestions.length} supported answers.</p><p>{baselineDone?`Baseline: ${scoreLab(preQuestions,pre).correct} of ${preQuestions.length}.`:'Baseline was skipped.'} Baseline and final questions are different; these counts do not establish a validated learning gain.</p>
          {baselineDone && <details><summary>Review the baseline explanations</summary><Questions questions={preQuestions} answers={pre} onAnswer={()=>{}} locked feedback/></details>}
          <div className="lab-actions"><a className="lab-primary" download="body-atlas-tremor-practice.json" href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(record,null,2).toWellFormed())}`}>Download practice record</a><a href={atlasPath('/pilot?from=tremor#build')}>Continue in the evidence workbench</a></div><p>Your worksheet opens separately from this practice record. Its existing question and notes will be preserved until you explicitly choose a comparison.</p>
        </div>}
      </section>
      <TremorSourceLedger now={now}/>
    </>}
  </>;
}
