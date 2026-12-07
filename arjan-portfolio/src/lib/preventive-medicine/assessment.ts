import type { Source } from "./evidence";

export const blueprint = [
  { id: "A1", domain: "Physiology", objective: "Identify the source of an incretin signal", cognitive: "Recall", competency: "Foundational knowledge", difficulty: "Basic" },
  { id: "A2", domain: "Physiology", objective: "Distinguish neural relay from direct access", cognitive: "Interpret", competency: "Mechanistic reasoning", difficulty: "Intermediate" },
  { id: "A3", domain: "Pharmacology", objective: "Explain glucose-dependent secretion", cognitive: "Apply", competency: "Mechanistic reasoning", difficulty: "Intermediate" },
  { id: "A4", domain: "Pharmacology", objective: "Explain why native and engineered peptides differ in persistence", cognitive: "Apply", competency: "Mechanistic reasoning", difficulty: "Intermediate" },
  { id: "A5", domain: "Evidence", objective: "Match an outcome to its effect measure or comparator", cognitive: "Interpret", competency: "Evidence appraisal", difficulty: "Intermediate" },
  { id: "A6", domain: "Evidence", objective: "Identify a limit on generalizability", cognitive: "Evaluate", competency: "Evidence appraisal", difficulty: "Advanced" },
  { id: "A7", domain: "Clinical care", objective: "Identify a product-specific safety concern", cognitive: "Apply", competency: "Clinical reasoning", difficulty: "Advanced" },
  { id: "A8", domain: "Clinical care", objective: "Choose a person-centered follow-up conversation", cognitive: "Apply", competency: "Counseling", difficulty: "Intermediate" },
] as const;

type Option = { label: string; explanation: string };
type Item = { prompt: string; choices: [Option, Option, Option]; answer: number; sources: Source[] };

export const forms: { name: string; items: Item[] }[] = [
  { name: "Baseline", items: [
    { prompt: "Which intestinal cell is a major source of postprandial GLP-1?", answer: 1, sources: ["incretins"], choices: [
      { label: "K cell", explanation: "K cells are associated with GIP secretion." },
      { label: "L cell", explanation: "L cells release GLP-1 in response to nutrient exposure." },
      { label: "Pancreatic β cell", explanation: "β cells are an incretin-responsive source of insulin." },
    ] },
    { prompt: "Gut distension evokes brainstem activity through vagal afferents. What relationship does this illustrate?", answer: 2, sources: ["vagal", "gut"], choices: [
      { label: "Diffuse peptide passage through the blood–brain barrier", explanation: "Neural conveyance does not demonstrate peptide passage." },
      { label: "Direct activation of every hypothalamic region", explanation: "The brainstem response cannot locate direct drug binding in the hypothalamus." },
      { label: "Indirect neural relay from gut to brainstem", explanation: "Afferent vagal fibers can relay peripheral information to the NTS." },
    ] },
    { prompt: "A β cell has elevated cAMP but lacks a substantial glucose-driven calcium signal. What prediction fits the model?", answer: 0, sources: ["beta"], choices: [
      { label: "cAMP alone is insufficient to predict substantial insulin exocytosis.", explanation: "cAMP chiefly amplifies the glucose-dependent secretory machinery." },
      { label: "A strong release response is guaranteed.", explanation: "Calcium-dependent stimulation remains relevant." },
      { label: "Insulin secretion switches to glucagon secretion.", explanation: "The hormones normally come from different islet cell types." },
    ] },
    { prompt: "Which process explains why native active GLP-1 falls rapidly in blood?", answer: 1, sources: ["dpp"], choices: [
      { label: "Permanent retention in adipose tissue", explanation: "The cited human plasma study shows peptide cleavage." },
      { label: "N-terminal cleavage by DPP-4", explanation: "DPP-4 converts active GLP-1 into a truncated metabolite." },
      { label: "Baseline suppression of all receptor transcription", explanation: "Rapid peptide processing is separate from receptor expression." },
    ] },
    { prompt: "A clinician reads a SELECT hazard ratio of 0.80. What does this effect measure compare?", answer: 2, sources: ["select"], choices: [
      { label: "Percentage of body weight lost", explanation: "The SELECT primary outcome concerns cardiovascular events." },
      { label: "Percentage-point reduction in event proportions", explanation: "That measure is obtained from the arm-specific proportions." },
      { label: "Relative event hazard over follow-up", explanation: "The ratio describes the time-to-event comparison." },
    ] },
    { prompt: "Why is STEP 4 less informative about tolerability immediately after starting treatment?", answer: 0, sources: ["step4"], choices: [
      { label: "Everyone randomized first completed a treatment run-in.", explanation: "The randomized period selects for participants who reached the maintenance dose." },
      { label: "Its primary endpoint was myocardial infarction.", explanation: "The primary comparison concerned body weight after randomization." },
      { label: "No participant received semaglutide before randomization.", explanation: "The run-in provided semaglutide to all entrants." },
    ] },
    { prompt: "Which family history specifically changes eligibility under the Wegovy contraindications?", answer: 1, sources: ["wegovy"], choices: [
      { label: "Autoimmune hypothyroidism", explanation: "This is a different diagnosis from the label’s listed thyroid conditions." },
      { label: "Medullary thyroid carcinoma", explanation: "The label lists personal or family history of medullary thyroid carcinoma." },
      { label: "A benign thyroid nodule", explanation: "A benign thyroid nodule alone is not the specific contraindication." },
    ] },
    { prompt: "A person is worried about affording treatment beyond two months. Which response best supports shared decision-making?", answer: 2, sources: ["step4", "wegovy"], choices: [
      { label: "Discuss cost only after the person has started.", explanation: "Ongoing feasibility is relevant at the first decision." },
      { label: "Guarantee that benefit persists after coverage stops.", explanation: "Withdrawal trials show the potential for weight regain." },
      { label: "Ask about goals and cost, then compare manageable alternatives.", explanation: "A workable long-term plan incorporates preferences and access." },
    ] },
  ] },
  { name: "Immediate post", items: [
    { prompt: "Which pair correctly matches a nutrient-responsive intestinal hormone with its major cell source?", answer: 2, sources: ["incretins"], choices: [
      { label: "Insulin and the L cell", explanation: "Pancreatic β cells are the main insulin source." },
      { label: "GLP-1 and the K cell", explanation: "K cells are a major source of GIP." },
      { label: "GIP and the K cell", explanation: "K cells release GIP after nutrient ingestion." },
    ] },
    { prompt: "Labeled semaglutide is observed in selected rodent brain regions. What conclusion fits this evidence?", answer: 0, sources: ["gut"], choices: [
      { label: "Some regions are accessible in this animal model.", explanation: "The experiment supports selected access and remains preclinical." },
      { label: "Widespread penetration is established in humans.", explanation: "The study measured limited access in rodents." },
      { label: "Peripheral and vagal signals can be ruled out.", explanation: "Localized access does not exclude parallel pathways." },
    ] },
    { prompt: "When glucose has already promoted calcium entry, what does β-cell GLP-1 receptor signaling add?", answer: 1, sources: ["beta"], choices: [
      { label: "Replacement of calcium-dependent exocytosis", explanation: "The calcium-dependent process remains central." },
      { label: "A cAMP-mediated amplification signal through PKA and EPAC2", explanation: "These effectors potentiate the secretory response." },
      { label: "A direct conversion of GIP into insulin", explanation: "GIP and insulin are distinct hormones." },
    ] },
    { prompt: "Which mechanism helps explain the longer persistence of semaglutide compared with endogenous GLP-1?", answer: 2, sources: ["wegovy", "dpp"], choices: [
      { label: "Faster cleavage by DPP-4", explanation: "Faster inactivation would tend to shorten active persistence." },
      { label: "Irreversible binding to every GLP-1 receptor", explanation: "The extended half-life is explained by drug properties such as albumin binding." },
      { label: "Peptide modifications that support albumin binding and resist degradation", explanation: "These properties contribute to the pharmacokinetic profile." },
    ] },
    { prompt: "SELECT reports 6.5% versus 8.0% of participants with events. What is the approximate absolute difference?", answer: 0, sources: ["select"], choices: [
      { label: "1.5 percentage points", explanation: "Subtract the observed treatment proportion from the placebo proportion." },
      { label: "20 percentage points", explanation: "Twenty percent refers to the relative hazard reduction." },
      { label: "0.80 percentage points", explanation: "0.80 is the dimensionless hazard ratio." },
    ] },
    { prompt: "To whom is the randomized SURMOUNT-4 comparison most directly applicable?", answer: 1, sources: ["surmount4"], choices: [
      { label: "All people considering a first prescription", explanation: "The randomized group was selected after a lead-in." },
      { label: "People who tolerated and completed the lead-in at their maximum tolerated trial dose", explanation: "They were eligible for continued tirzepatide or placebo at randomization." },
      { label: "A population enrolled because of diabetes", explanation: "Participants with diabetes were excluded." },
    ] },
    { prompt: "A patient has repeated vomiting and reduced urine output after escalation. Which concern merits prompt assessment?", answer: 2, sources: ["wegovy"], choices: [
      { label: "Expected satiety is sufficient explanation.", explanation: "This combination signals a possible complication." },
      { label: "A family history of thyroid cancer explains the acute presentation.", explanation: "The immediate symptoms point to possible volume depletion." },
      { label: "Volume depletion with possible renal injury", explanation: "The label identifies kidney injury related to volume depletion from GI adverse effects." },
    ] },
    { prompt: "A person regained weight after treatment interruption. Which response best incorporates trial evidence?", answer: 0, sources: ["step4", "regain"], choices: [
      { label: "Acknowledge that regain can occur and revisit maintenance options and barriers.", explanation: "This uses group evidence while supporting a personal plan." },
      { label: "Predict their exact regain from the trial mean.", explanation: "A group mean does not supply an individual trajectory." },
      { label: "Interpret regain as evidence of poor motivation.", explanation: "The trials do not support an attribution of blame." },
    ] },
  ] },
  { name: "30-day retention", items: [
    { prompt: "A learner traces a nutrient-triggered incretin before its effect on the pancreas. Which link fits?", answer: 0, sources: ["incretins", "beta"], choices: [
      { label: "Intestinal L cell → GLP-1 → pancreatic β cell", explanation: "This is a key connection between nutrient sensing and the islet." },
      { label: "Intestinal L cell → insulin → pancreatic β cell", explanation: "Insulin is a β-cell product rather than the cited incretin." },
      { label: "Pituitary gland → GIP → intestinal K cell", explanation: "K cells are a source of GIP." },
    ] },
    { prompt: "Brain activity is observed at a site where labeled drug was undetectable. What is a plausible interpretation?", answer: 1, sources: ["gut"], choices: [
      { label: "Direct receptor binding was proven.", explanation: "Neural activity and physical drug localization measure different things." },
      { label: "The response could arise downstream of another site.", explanation: "Activity can propagate through connected circuits." },
      { label: "The study established exactly the same mechanism in people.", explanation: "The measurements were preclinical." },
    ] },
    { prompt: "Calcium rises normally in a β cell, but receptor-driven cAMP signaling is attenuated. What is most directly impaired?", answer: 2, sources: ["beta"], choices: [
      { label: "All glucose metabolism", explanation: "The scenario isolates a change in amplification." },
      { label: "GIP production by intestinal K cells", explanation: "The described signaling change occurs within β cells." },
      { label: "Incretin-dependent amplification of insulin granule release", explanation: "The PKA and EPAC2 branches help amplify calcium-dependent exocytosis." },
    ] },
    { prompt: "In the single-phase teaching model, what normalized amount remains after two elimination half-lives?", answer: 0, sources: ["saxenda", "wegovy"], choices: [
      { label: "25%", explanation: "Each half-life multiplies the previous fraction by one-half." },
      { label: "50%", explanation: "This is the fraction after one half-life." },
      { label: "0%", explanation: "First-order decay approaches zero without reaching it in finite time." },
    ] },
    { prompt: "A paper reports mean weight change from week 20 to 68 after a semaglutide run-in. What is the randomized comparator in STEP 4?", answer: 1, sources: ["step4"], choices: [
      { label: "Initial treatment with tirzepatide", explanation: "The trial examined semaglutide continuation after lead-in." },
      { label: "Switch to placebo after the run-in", explanation: "Both groups started the trial with open-label semaglutide." },
      { label: "A registry group who never used semaglutide", explanation: "The randomized comparator had received semaglutide before assignment." },
    ] },
    { prompt: "What population distinction matters when applying SELECT results to an adult with no established cardiovascular disease?", answer: 2, sources: ["select"], choices: [
      { label: "SELECT measured only body weight.", explanation: "Its primary endpoint was major cardiovascular events." },
      { label: "SELECT enrolled only adults with type 2 diabetes.", explanation: "Participants with diabetes were excluded." },
      { label: "SELECT tested secondary cardiovascular prevention.", explanation: "Established cardiovascular disease was required for enrollment." },
    ] },
    { prompt: "A patient using insulin is considering Wegovy. Which combination-specific risk belongs in the plan?", answer: 0, sources: ["wegovy"], choices: [
      { label: "Hypoglycemia risk and clinician-led review of the insulin regimen", explanation: "Concomitant insulin can increase the risk." },
      { label: "A guarantee of no hypoglycemia because GLP-1 is glucose-dependent", explanation: "The action of exogenous insulin still matters." },
      { label: "A universal need to double insulin", explanation: "The label supports monitoring and individualized review." },
    ] },
    { prompt: "A person reports new fatigue, low intake and difficulty maintaining their usual activities. What belongs in the next discussion?", answer: 1, sources: ["wegovy", "step5"], choices: [
      { label: "Weight alone", explanation: "A scale cannot characterize symptoms, intake or function." },
      { label: "Nutrition, medication tolerance, function and the person’s priorities", explanation: "These findings inform a better clinical reassessment." },
      { label: "Automatic escalation", explanation: "Escalation before evaluation may overlook a problem." },
    ] },
  ] },
];
