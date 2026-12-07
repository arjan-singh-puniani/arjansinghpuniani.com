import type { Source } from "./evidence";

type Lesson = { label: string; text: string; sources: Source[] };

export const labs = [
  {
    id: "gut-brain", number: "01", name: "Incretin physiology", module: "Incretin medicine",
    description: "Follow nutrient sensing from the gut to the pancreas and brain.",
    objective: "Distinguish endocrine, neural and local receptor signaling.",
    kind: "Mechanism diagram", figure: "Two routes for gut–brain signaling",
    caption: "The two panels separate access to selected neural sites from a signal relayed by the vagus.",
    lessons: [
      { label: "Blood-borne access", text: "Rodent tracing found semaglutide at selected sites including the area postrema and parts of the hypothalamus. These observations do not establish widespread blood–brain barrier penetration or show which route dominates in humans.", sources: ["gut"] },
      { label: "Vagal relay", text: "Vagal afferents carry signals from the gastrointestinal tract to the nucleus tractus solitarius (NTS). Local GLP-1 may modulate this relay. Endogenous meal signaling and the action of long-acting drugs are distinct research questions.", sources: ["vagal", "gut"] },
      { label: "Islet response", text: "After a meal, intestinal L cells release GLP-1 and K cells release GIP. These incretins amplify glucose-stimulated insulin secretion. GLP-1 can also suppress glucagon in a glucose-dependent context and slow gastric emptying. The emptying effect can diminish with sustained exposure.", sources: ["incretins", "vagal", "gastric"] },
      { label: "Appetite circuits", text: "The hindbrain and hypothalamus integrate meal signals with metabolic context. Arcuate POMC neurons support melanocortin signaling, while AgRP/NPY neurons are associated with feeding. These circuits are a model for interpretation, not a quantitative translation from dose to appetite.", sources: ["gut", "vagal"] },
      { label: "Energy regulation", text: "Adipose tissue stores energy and contributes endocrine signals, including leptin. Ghrelin often rises before a meal. Insulin resistance describes reduced response to insulin in target tissues. These signals work within a broader context of genetics, medicines, sleep, food access and other factors shaping health.", sources: ["vagal", "ghrelin", "care"] },
    ] as Lesson[],
  },
  {
    id: "beta-cell", number: "02", name: "Molecular pharmacology", module: "Incretin medicine",
    description: "Trace receptor activation, then compare elimination half-lives.",
    objective: "Explain glucose-dependent secretion and distinguish receptor signaling from drug exposure.",
    kind: "Pathway and calculation", figure: "GLP-1 signaling in the pancreatic β cell",
    caption: "cAMP-dependent amplification and the glucose-driven calcium signal converge on insulin granule release.",
    lessons: [
      { label: "Receptor / Gs", text: "GLP-1 receptor activation couples to Gs. Activated Gs stimulates adenylyl cyclase, increasing intracellular cyclic AMP (cAMP).", sources: ["beta"] },
      { label: "cAMP / PKA / EPAC2", text: "cAMP acts through protein kinase A and EPAC2 to amplify the calcium-dependent release of insulin granules. Receptor activation and insulin synthesis are related but distinct from rapid exocytosis.", sources: ["beta"] },
      { label: "Glucose / calcium", text: "Glucose metabolism promotes membrane depolarization and calcium entry. The calcium signal helps explain why activating GLP-1 receptors in isolation is insufficient to predict insulin release.", sources: ["beta", "vagal"] },
      { label: "Peptide lifetime", text: "Native GLP-1 is rapidly cleaved by DPP-4. Long-acting agonist modifications influence degradation and albumin binding. Absorption and elimination depend on the product and formulation.", sources: ["dpp", "saxenda", "wegovy"] },
    ] as Lesson[],
  },
  {
    id: "trials", number: "03", name: "Clinical evidence", module: "Incretin medicine",
    description: "Read effect sizes, confidence intervals and trial populations together.",
    objective: "Interpret endpoint, follow-up, comparator and generalizability before applying a result.",
    kind: "Published trial data", figure: "Weight outcomes and cardiovascular events",
    caption: "The forest plot compares like endpoints on the same axis. SELECT uses a separate hazard-ratio scale.",
  },
  {
    id: "nicotine", number: "04", name: "Addiction neuroscience", module: "Vaping and nicotine",
    description: "Connect nicotinic receptors to reinforcement, cues and withdrawal.",
    objective: "Separate receptor observations from evidence about cessation and dependence.",
    kind: "Mechanism diagram", figure: "The mesolimbic dopamine circuit",
    caption: "The receptor inset depicts a ligand-gated channel. The circuit panel depicts a teaching model of reinforcement.",
    lessons: [
      { label: "Receptor binding", text: "Nicotine activates nicotinic acetylcholine receptors. The α4β2 inset is one example. Experimental evidence implicates β2-containing receptors in nicotine reinforcement in mice.", sources: ["nicotine"] },
      { label: "Reward circuit", text: "Dopamine neurons in the ventral tegmental area project to regions including the nucleus accumbens and prefrontal cortex. The signal helps link nicotine use to cues and behavior.", sources: ["nicotine"] },
      { label: "Dependence and cessation", text: "Learned cues and withdrawal can sustain use. Smoking cessation trials concern people who smoke and an endpoint of cigarette abstinence. Ask separately about vaping, smoking, changes in both, and the person’s goals. For someone who has never used nicotine, this evidence does not establish a reason to start. Switching fully and using both products are different exposures.", sources: ["nicotine", "cessation", "tobacco"] },
    ] as Lesson[],
  },
  {
    id: "airways", number: "05", name: "Pulmonary toxicology", module: "Vaping and nicotine",
    description: "Locate the respiratory zones and separate deposition from toxic injury.",
    objective: "Connect a site of deposition to an exposure history and identify what the evidence establishes.",
    kind: "Anatomy diagram", figure: "From upper airway to respiratory zone",
    caption: "Deposition regions overlap. The diagram simplifies anatomy and provides no exposure or delivery estimate.",
    lessons: [
      { label: "Upper airway", text: "Inhaled aerosols contain suspended particles or droplets. The nose and mouth are entry routes. An exposure history records what was used and when, including nicotine, THC or other substances.", sources: ["aerosol", "evali"] },
      { label: "Conducting zone", text: "The trachea and bronchi conduct air. Where particles deposit varies with aerosol properties and breathing. The site of deposition alone cannot establish the chemistry or toxicity of a product.", sources: ["aerosol"] },
      { label: "Respiratory zone", text: "Gas exchange occurs in the distal lung. Vitamin E acetate was strongly associated with lung-fluid samples from cases in the EVALI outbreak. That finding is specific to an outbreak investigation and cannot characterize all vaping exposures. With respiratory symptoms, consider alternative diagnoses and review the clinical presentation and exposure history together.", sources: ["evali", "aerosol", "injury"] },
      { label: "Aerosol and injury", text: "E-cigarette aerosol can contain nicotine, carbonyl compounds and metals. Contents vary across products and exposures. Experimental airway models report changes in mucus clearance. Mechanistic findings cannot by themselves quantify long-term disease risk in people.", sources: ["tobacco", "mucociliary"] },
    ] as Lesson[],
  },
] as const;

export const therapies: { name: string; mechanism: string; indication: string; source: Source }[] = [
  { name: "Semaglutide · Wegovy", mechanism: "GLP-1 receptor agonist", indication: "U.S. labeling includes injectable and oral formulations. Weight management and cardiovascular indications have formulation-specific criteria. Consult the label for the full indication list and precautions.", source: "wegovy" },
  { name: "Liraglutide · Saxenda", mechanism: "GLP-1 receptor agonist", indication: "Daily injection for weight management in eligible populations. Review adult and pediatric criteria separately.", source: "saxenda" },
  { name: "Tirzepatide · Zepbound", mechanism: "Dual GIP/GLP-1 receptor agonist", indication: "Weekly injection. U.S. labeling includes weight management and treatment of moderate to severe obstructive sleep apnea in adults with obesity.", source: "zepbound" },
  { name: "Retatrutide", mechanism: "Investigational GIP/GLP-1/glucagon receptor agonist", indication: "Investigational in the United States. FDA distinguishes it from approved medications and warns about unapproved versions marketed to consumers.", source: "unapproved" },
];
