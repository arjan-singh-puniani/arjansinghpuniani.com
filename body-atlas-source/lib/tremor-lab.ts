import ledger from '../public/learning/tremor-sources.json';

export const tremorVersion = ledger.version;
export type LearningSource = {
  id: string; title: string; identifier: string; date: string; kind: string;
  url: string; checkUrl?: string; locator: string; scope: string;
  checkedAt?: string; sha256?: string; bytes?: number;
};
export const tremorSources: LearningSource[] = ledger.sources;
export const tremorApplications = ['P960009', 'P150038'];
export const tremorQuestion = 'What do the original Activa and ExAblate records establish about target, mechanism and evidence for essential tremor?';
export const isTremorPair = (ids: string[]) => ids.length === 2 && tremorApplications.every(id => ids.includes(id));

export const tremorClaims = [
  { id:'dbs', title:'Electrical stimulation with implanted hardware', text:'In the original Activa configuration, an intracranial lead stimulates thalamic VIM. An extension connects it to a generator placed beneath the skin in the subclavicular or subcostal region.', sources:['activa-ssed'], limit:'The stimulation target and generator placement are different anatomical relationships. No surgical lead trajectory is reconstructed.' },
  { id:'fus', title:'Thermal ablation from external equipment', text:'ExAblate uses MR-guided focused ultrasound to thermally ablate the intended VIM target. The treatment equipment is external; it does not leave a stimulation lead or pulse generator at the target.', sources:['exablate-ssed'], limit:'No acoustic field, dose, temperature or patient-specific treatment plan is simulated.' },
  { id:'dbs-population', title:'Activa: original population', text:'The 1997 original decision concerns unilateral upper-extremity tremor suppression in essential or Parkinsonian tremor inadequately controlled by medication and causing significant functional disability.', sources:['activa-original'], limit:'This is a historical indication. It does not establish the current label for every DBS model.' },
  { id:'fus-population', title:'ExAblate: original population', text:'The 2016 original decision concerns unilateral thalamotomy for medication-refractory idiopathic essential tremor in people at least 22, with an accessible designated VIM target.', sources:['exablate-original'], limit:'This is not an eligibility checklist; contraindications and later labeling require separate review.' },
  { id:'trial', title:'Ask what the trial actually compared', text:'Elias et al. analyzed 76 participants randomized to focused ultrasound or sham. At three months, the between-group difference in mean hand-tremor score change was 8.3 points (95% CI 5.9–10.7), favoring ultrasound over sham. Sensory and gait adverse events occurred, with some persisting at twelve months.', sources:['elias-2016','exablate-ssed','et-trial'], limit:'DBS was not a trial arm. This selected result cannot establish superiority to DBS. The registration and publication describe the same study, not two independent confirmations.' },
  { id:'chronology', title:'A later date does not mean the same indication', text:'Supplement P150038/S037, dated 2025-07-03, concerns Parkinson’s disease and pallidothalamic tractotomy. Its population and target differ from the original essential-tremor decision.', sources:['exablate-s037','exablate-original'], limit:'Do not silently apply the supplement to essential-tremor VIM treatment. The complete chronology and current labeling remain open checks.' },
  { id:'geometry', title:'What this brain can show', text:'The HRA reference contains thalamus surfaces. Isolating them reveals their depth within the surrounding brain. VIM is not separately segmented in this asset.', sources:['hra-brain'], limit:'Thalamus geometry is not VIM geometry. Reference anatomy is not patient imaging or an implant coordinate system.' },
];

export const tremorDimensions = [
  { label:'Physical interface', dbs:'Implanted intracranial lead; extension and subcutaneous generator.', fus:'External MR-guided ultrasound equipment; thermal lesion, no retained stimulation implant.', sources:['activa-ssed','exablate-ssed'] },
  { label:'Intended action', dbs:'Electrical stimulation of thalamic VIM.', fus:'Targeted thermal ablation of thalamic VIM.', sources:['activa-ssed','exablate-original'] },
  { label:'Original indication', dbs:'1997 unilateral tremor suppression in the specified essential/Parkinsonian tremor population.', fus:'2016 unilateral thalamotomy in the specified medication-refractory idiopathic essential-tremor population, age ≥22.', sources:['activa-original','exablate-original'] },
  { label:'Comparative outcomes', dbs:'Not established against focused ultrasound by the selected trial.', fus:'Selected randomized evidence is versus sham, not DBS.', sources:['elias-2016'] },
  { label:'Applicability today', dbs:'Current models, labeling and relevant safety actions require review.', fus:'Later indication changes must be checked separately; S037 concerns Parkinson’s disease.', sources:['activa-original','exablate-original','exablate-s037'] },
];

export type LabQuestion = { id:string; prompt:string; choices:string[]; correct:number; explanation:string; sources:string[] };
export const preQuestions: LabQuestion[] = [
  { id:'pre-target', prompt:'Which relationship distinguishes these two mechanisms?', choices:['Both leave an implanted generator in VIM.','DBS stimulates through an implanted lead; focused ultrasound thermally ablates the target.','Focused ultrasound measures tremor without changing tissue.'], correct:1, explanation:'A shared intended target does not mean the same physical interface or action.', sources:['activa-ssed','exablate-ssed'] },
  { id:'pre-evidence', prompt:'What can original FDA authorization alone establish?', choices:['Which intervention has superior outcomes.','Current labeling for every later device model.','The scope of that dated regulatory decision.'], correct:2, explanation:'Authorization, current labeling and comparative clinical effectiveness are different questions.', sources:['activa-original','exablate-original'] },
];
export const postQuestions: LabQuestion[] = [
  { id:'placement', prompt:'Which part of the original Activa configuration lies beneath the skin near the clavicle or costal region?', choices:['The VIM target.','The pulse generator.','The entire intracranial lead.'], correct:1, explanation:'The generator placement is separate from the intracranial lead and intended VIM stimulation target.', sources:['activa-ssed'] },
  { id:'spatial', prompt:'After isolating the thalamus, what remains unresolved?', choices:['Whether the reference includes thalamus surfaces.','The VIM boundary and patient-specific implant coordinates.','Whether external ultrasound needs a retained pulse generator.'], correct:1, explanation:'The asset segments thalamus, not VIM. A visually convincing point would invent precision this reference does not support.', sources:['hra-brain'] },
  { id:'comparator', prompt:'Does the selected randomized trial show that focused ultrasound is superior to DBS?', choices:['Yes, because FDA authorized ExAblate later.','Yes, because 76 participants were analyzed.','No. The comparator was sham, not DBS.'], correct:2, explanation:'A result against sham does not answer a head-to-head DBS question. Benefit, harm and applicability require more evidence.', sources:['elias-2016','et-trial'] },
  { id:'supplement', prompt:'Can P150038/S037 be treated as a newer essential-tremor VIM indication?', choices:['Yes, because its application number matches.','No. It concerns Parkinson’s disease and a different target.','Yes, because every supplement replaces the entire original decision.'], correct:1, explanation:'The application identifies the lineage; the supplement statement defines the specific changed use.', sources:['exablate-s037','exablate-original'] },
];
export function scoreLab(questions: LabQuestion[], answers: Record<string,number>) {
  return { answered:questions.filter(q=>Number.isInteger(answers[q.id]) && answers[q.id]>=0 && answers[q.id]<q.choices.length).length,
    correct:questions.filter(q=>answers[q.id]===q.correct).length, total:questions.length };
}
export function sourceHealth(source: LearningSource, now = Date.now()) {
  if (!source.sha256 || !source.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) return 'Retrieval not verified';
  return now - Date.parse(source.checkedAt) > 90*86400000 ? 'Source recheck due' : 'Source bytes retrieved; expert review pending';
}
export function tremorEvidenceMarkdown() {
  return [
    '## Essential-tremor evidence comparison',
    `Learning source version: ${tremorVersion}. Historical decisions; not a treatment recommendation.`,
    '| Dimension | Activa P960009 | ExAblate P150038 | Source IDs |', '| --- | --- | --- | --- |',
    ...tremorDimensions.map(d=>`| ${d.label} | ${d.dbs} | ${d.fus} | ${d.sources.join(', ')} |`),
    ...tremorClaims.flatMap(c=>['',`### ${c.title}`,c.text,`Sources: ${c.sources.join(', ')}. Limit: ${c.limit}`]),
    '', '### Source ledger',
    ...tremorSources.flatMap(s=>['',`- ${s.id}: [${s.title}](${s.url}) · ${s.identifier} · ${s.date} · ${s.kind}.`,
      `  Location: ${s.locator}. Scope: ${s.scope}`,
      `  ${sourceHealth(s)}. Retrieval: ${s.checkedAt || 'not recorded'}. SHA-256: ${s.sha256 || 'not recorded'}.`,
      ...(s.checkUrl ? [`  Retrieval endpoint: ${s.checkUrl}`] : [])]),
    '', 'Open checks: current labeling, full supplement chronology, complete safety evidence, independent anatomical and educational review.',
  ].join('\n');
}
