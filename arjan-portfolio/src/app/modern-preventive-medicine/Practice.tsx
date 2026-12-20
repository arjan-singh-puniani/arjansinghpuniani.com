"use client";

import { useRef, useState } from "react";
import { cases } from "@/lib/preventive-medicine/cases";
import { blueprint, forms } from "@/lib/preventive-medicine/assessment";
import { evidence, type Source } from "@/lib/preventive-medicine/evidence";
import styles from "./medicine.module.css";

export function Sources({ ids }: { ids: readonly Source[] }) {
  return <ul className={styles.sources}>
    {ids.map(id => <li key={id}><a href={evidence[id].url}>{evidence[id].title}</a> <small>{evidence[id].kind}</small></li>)}
  </ul>;
}

function ClinicalCase({ item }: { item: typeof cases[number] }) {
  const decisionHeading = useRef<HTMLLegendElement>(null);
  const [step, setStep] = useState(0);
  const [response, setResponse] = useState<number | undefined>();
  const [complete, setComplete] = useState(false);
  const decision = item.decisions[step];
  const choice = response === undefined ? undefined : decision.choices[response];
  return <div>
    <p>{item.scenario}</p>
    <p className={styles.muted}><strong>Assessment criterion.</strong> {item.competency}</p>
    <fieldset disabled={complete} className={styles.fieldset}>
      <legend ref={decisionHeading} tabIndex={-1}><span className={styles.muted}>Decision {step + 1} of {item.decisions.length}</span><br/>{decision.prompt}</legend>
      {decision.choices.map((option, i) => <label className={styles.answer} key={option.text}>
        <input type="radio" name={`case-${item.title}`} checked={response === i} onChange={() => setResponse(i)}/>{option.text}
      </label>)}
    </fieldset>
    <div role="status">
      {choice && <p className={styles.response}><strong>{choice.correct ? "Reasoning supported." : "Reconsider."}</strong> {choice.feedback}</p>}
      {complete && <p>Case complete. Both decisions met the stated criterion.</p>}
    </div>
    {choice?.correct && !complete && <button type="button" className={styles.action} onClick={() => {
      if (choice.next === undefined) setComplete(true);
      else {
        setStep(choice.next);
        setResponse(undefined);
        requestAnimationFrame(() => decisionHeading.current?.focus());
      }
    }}>{choice.next === undefined ? "Complete case" : "Next decision"}</button>}
    {complete && <button type="button" className={styles.action} onClick={() => {
      setStep(0);
      requestAnimationFrame(() => decisionHeading.current?.focus());
      setResponse(undefined);
      setComplete(false);
    }}>Restart case</button>}
    <Sources ids={item.sources}/>
  </div>;
}

export function CaseLibrary() {
  const [selected, setSelected] = useState(0);
  return <section id="clinical-cases" className={styles.practice} aria-labelledby="cases-title">
    <h2 id="cases-title">Clinical cases</h2>
    <p>Apply the evidence to six fictional encounters. Follow the consequences of each decision.</p>
    <label className={styles.select}>Choose a case
      <select value={selected} onChange={event => setSelected(Number(event.currentTarget.value))}>
        {cases.map((item, index) => <option key={item.title} value={index}>{item.title}</option>)}
      </select>
    </label>
    <ClinicalCase item={cases[selected]} key={selected}/>
  </section>;
}

function AssessmentForm({ form }: { form: typeof forms[number] }) {
  const firstQuestion = useRef<HTMLLegendElement>(null);
  const score = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const correct = form.items.filter((item, i) => answers[i] === item.answer).length;
  return <form onSubmit={event => { event.preventDefault(); setSubmitted(true); requestAnimationFrame(() => score.current?.focus()); }}>
    <p className={styles.muted}>Eight questions. Feedback appears after submission.</p>
    <ol className={styles.questions}>
      {form.items.map((item, index) => <li key={item.prompt}>
        <fieldset disabled={submitted} className={styles.fieldset}>
          <legend ref={index === 0 ? firstQuestion : undefined} tabIndex={-1}>{item.prompt}</legend>
          {item.choices.map((option, i) => <label className={styles.answer} key={option.label}>
            <input type="radio" name={`item-${index}`} checked={answers[index] === i} required onChange={() => setAnswers(current => ({ ...current, [index]: i }))}/>{option.label}
          </label>)}
        </fieldset>
        {submitted && <div className={styles.response}>
          <strong>{answers[index] === item.answer ? "Correct" : "Review this answer"}</strong>
          <ul>{item.choices.map((option, i) => <li key={option.label}><strong>{option.label}</strong> {i === item.answer && "(correct) "}{option.explanation}</li>)}</ul>
          <p className={styles.muted}>{blueprint[index].domain} · {blueprint[index].competency}</p>
          <Sources ids={item.sources}/>
        </div>}
      </li>)}
    </ol>
    <div role="status" ref={score} tabIndex={-1}>{submitted && <p className={styles.response}><strong>{correct} of {form.items.length} correct.</strong> Use the feedback above to review your reasoning.</p>}</div>
    {submitted
      ? <button className={styles.action} type="button" onClick={() => { setAnswers({}); setSubmitted(false); requestAnimationFrame(() => firstQuestion.current?.focus()); }}>Restart assessment</button>
      : <button className={styles.action} type="submit">Submit assessment</button>}
  </form>;
}

export function Assessments() {
  const [selected, setSelected] = useState(0);
  return <section id="assessment" className={styles.practice} aria-labelledby="assessment-title">
    <h2 id="assessment-title">Assess your reasoning</h2>
    <p>The draft forms share one competency blueprint. Answers stay in this page session.</p>
    <details className={styles.details}>
      <summary>Open assessment forms</summary>
      <label className={styles.select}>Choose a form
        <select value={selected} onChange={event => setSelected(Number(event.currentTarget.value))}>
          {forms.map((form, index) => <option key={form.name} value={index}>{form.name}</option>)}
        </select>
      </label>
      <AssessmentForm key={selected} form={forms[selected]}/>
    </details>
  </section>;
}
