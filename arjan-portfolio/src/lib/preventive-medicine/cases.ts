import type { Source } from "./evidence";

type Choice = { text: string; feedback: string; next?: number; correct?: boolean };
type Decision = { prompt: string; choices: Choice[] };
type ClinicalCase = { title: string; scenario: string; competency: string; sources: Source[]; decisions: Decision[] };

export const cases: ClinicalCase[] = [
  {
    title: "Treatment and established cardiovascular disease",
    scenario: "A 59-year-old with a prior myocardial infarction and BMI 33 has no diabetes. They ask what semaglutide could do for their health and whether they could stay on it.",
    competency: "Match the patient to the studied population and describe benefit, harms and practical access.",
    sources: ["select", "wegovy"],
    decisions: [
      { prompt: "Which evidence should guide the discussion about major cardiovascular events?", choices: [
        { text: "Start with SELECT and confirm eligibility and goals.", feedback: "SELECT enrolled people with established cardiovascular disease and without diabetes.", next: 1, correct: true },
        { text: "Use the mean weight loss in STEP 1 to estimate this person’s cardiovascular benefit.", feedback: "Body weight change and cardiovascular events are separate outcomes. Reopen the decision and check the outcome the patient is asking about." },
      ] },
      { prompt: "How would you explain the result?", choices: [
        { text: "Use both the observed event proportions and the hazard ratio, then discuss adverse effects and cost.", feedback: "This communicates absolute context, time-to-event evidence, tolerability and long-term feasibility.", correct: true },
        { text: "Say their personal risk falls by 20 percentage points.", feedback: "A hazard ratio of 0.80 is relative. SELECT observed 6.5% versus 8.0% events in the trial groups." },
      ] },
    ],
  },
  {
    title: "Vomiting after dose escalation",
    scenario: "A 44-year-old recently had their dose increased. They have repeated vomiting, dizziness on standing and reduced urine output.",
    competency: "Recognize volume depletion and check for serious accompanying symptoms.",
    sources: ["wegovy"],
    decisions: [
      { prompt: "What is the priority in this fictional encounter?", choices: [
        { text: "Arrange prompt medical assessment of hydration, renal function and warning signs.", feedback: "Volume depletion and acute kidney injury are recognized concerns with substantial GI symptoms.", next: 1, correct: true },
        { text: "Wait until the next routine visit, since nausea is common.", feedback: "Dizziness and reduced urine output change the urgency." },
      ] },
      { prompt: "Which additional finding changes the differential?", choices: [
        { text: "Severe persistent abdominal pain, especially radiating to the back.", feedback: "This warrants evaluation for pancreatitis and other acute abdominal conditions.", correct: true },
        { text: "Reduced appetite alone.", feedback: "Reduced appetite does not explain the combination of persistent vomiting and signs of volume depletion." },
      ] },
    ],
  },
  {
    title: "Weight regain after stopping",
    scenario: "A 52-year-old regained some weight after a coverage lapse. They worry this means they failed and ask whether everyone regains the same amount.",
    competency: "Apply withdrawal evidence without stigma or a personalized prediction.",
    sources: ["step4", "regain"],
    decisions: [
      { prompt: "How should the learner frame the change?", choices: [
        { text: "Explain that some regain occurred in withdrawal studies and ask about their priorities.", feedback: "The evidence normalizes the experience and allows reassessment.", next: 1, correct: true },
        { text: "Say that regain proves lifestyle changes were ineffective.", feedback: "Withdrawal data cannot identify an individual cause or assign blame." },
      ] },
      { prompt: "Which plan belongs in the follow-up conversation?", choices: [
        { text: "Reassess access, goals and feasible maintenance options together.", feedback: "The trial shows a group effect. A plan should weigh the person’s circumstances and alternatives.", correct: true },
        { text: "Promise a fixed trajectory based on the average regain.", feedback: "A group mean does not specify an individual trajectory." },
      ] },
    ],
  },
  {
    title: "A family history of thyroid cancer",
    scenario: "A 36-year-old requests a GLP-1 receptor agonist. Their mother had thyroid cancer, but neither the subtype nor a possible familial syndrome has been documented.",
    competency: "Clarify the cancer history and use the product-specific contraindications.",
    sources: ["wegovy", "saxenda", "zepbound"],
    decisions: [
      { prompt: "What should you establish before choosing an option?", choices: [
        { text: "Clarify whether there is medullary thyroid carcinoma or MEN2.", feedback: "A personal or family history of medullary thyroid carcinoma or MEN2 is specifically relevant to the listed products.", next: 1, correct: true },
        { text: "Treat every thyroid diagnosis as carrying the same restriction.", feedback: "The warning specifies a cancer subtype and hereditary syndrome." },
      ] },
      { prompt: "The records confirm a family history of medullary thyroid carcinoma. What now?", choices: [
        { text: "Discuss alternatives without the identified contraindication.", feedback: "This history meets a product-label contraindication for these therapies.", correct: true },
        { text: "Use normal thyroid tests to override the label.", feedback: "Normal thyroid function tests do not remove the contraindication." },
      ] },
    ],
  },
  {
    title: "A plan the patient can afford",
    scenario: "A 50-year-old works variable shifts and prefers an injectable medication. The quoted ongoing out-of-pocket cost exceeds their budget.",
    competency: "Use shared decision-making to build an accessible long-term plan.",
    sources: ["step4", "wegovy", "unapproved"],
    decisions: [
      { prompt: "What question best opens the discussion?", choices: [
        { text: "What would make a plan affordable and workable during a typical month?", feedback: "This surfaces barriers and preferences early.", next: 1, correct: true },
        { text: "Would you commit to paying for the first month today?", feedback: "The first month does not address ongoing feasibility or alternatives." },
      ] },
      { prompt: "How would you respond to an offer for an online research peptide?", choices: [
        { text: "Explain the regulatory and quality concerns, then discuss accessible evidence-based alternatives.", feedback: "Peptides marketed for research do not have the approval and controls of labeled products.", correct: true },
        { text: "Assume the same peptide name establishes equivalent safety.", feedback: "Identity alone does not establish dose, purity, quality or safety." },
      ] },
    ],
  },
  {
    title: "Low intake and functional decline",
    scenario: "A 63-year-old reports difficulty finishing meals, new fatigue on stairs and a history of binge eating. They ask to escalate their obesity medication.",
    competency: "Weigh nutrition, physical function and psychological history alongside weight.",
    sources: ["wegovy", "step5"],
    decisions: [
      { prompt: "What should be assessed first?", choices: [
        { text: "Review intake, GI symptoms, function and eating history before escalation.", feedback: "These findings require context and clinical review before a treatment change.", next: 1, correct: true },
        { text: "Escalate automatically if weight has plateaued.", feedback: "The case includes nutritional and functional warning signals that weight alone misses." },
      ] },
      { prompt: "What would a useful follow-up measure?", choices: [
        { text: "Intake, strength or function, medication tolerance and patient goals over time.", feedback: "A broader follow-up can detect decline despite changes in weight.", correct: true },
        { text: "Weight alone at a single visit.", feedback: "Weight cannot characterize functional decline or nutrition by itself." },
      ] },
    ],
  },
];
