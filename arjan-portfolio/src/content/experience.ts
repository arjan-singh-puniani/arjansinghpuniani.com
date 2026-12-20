import { links } from "@/content/links";

type Experience = {
  organization: string;
  role: string;
  dates: string;
  summary: string;
  project?: { href: string; label: string };
};

export const experience: { title: string; entries: Experience[] }[] = [
  {
    title: "Clinical experience",
    entries: [
      { organization: "UPMC Presbyterian and VA Pittsburgh", role: "Interventional Cardiology Shadowing", dates: "2025", summary: "Observed coronary and structural heart procedures, hemodynamic assessment, and mechanical circulatory support." },
      { organization: "Fresno VA Medical Center", role: "Emergency Department Volunteer", dates: "Oct 2018–Aug 2021", summary: "Volunteered approximately 400 hours, transporting patients and assisting with vital signs, procedures, and documentation." },
      { organization: "Saint Agnes Medical Center / Vituity", role: "Emergency Department Medical Scribe", dates: "Dec 2017–May 2018", summary: "Documented patient encounters alongside more than 20 emergency physicians over approximately 600 hours." },
    ],
  },
  {
    title: "Research experience",
    entries: [
      { organization: "Collaboration with Michael C. Wiest, Wellesley College", role: "Theoretical Neuroscience Researcher", dates: "2025", summary: "Researched and edited both reviews on active inference. Also contributed resources and figures to the first paper.", project: { href: "/work/quantum-active-inference", label: "Read the research overview" } },
      { organization: "Rehab Neural Engineering Labs, University of Pittsburgh", role: "Brain-Computer Interface Researcher", dates: "Jan 2022–May 2024", summary: "Turned a sensory test into a game for people with brain implants. Compared engagement and detection thresholds and wrote a first-author manuscript over 3,024 research hours.", project: { href: "/work/bci-calibration", label: "Read the BCI case study" } },
      { organization: "Sensorimotor Integration Laboratory, University of Pittsburgh", role: "Neurophysiology Data Analyst", dates: "Aug 2021–Jul 2022", summary: "Built a MATLAB tool to detect tiny eye movements and used hidden Markov models to analyze recordings across cortical layers." },
      { organization: "UCSF Eureka Digital Clinical Trials", role: "Clinical Research Coordinator", dates: "Jan–Jul 2021", summary: "Worked with engineers to turn consent forms and study protocols into steps participants could follow online. Wrote training materials and helped test usability over roughly 960 hours." },
    ],
  },
  {
    title: "Community and teaching",
    entries: [
      { organization: "Independent", role: "Interactive Medical Education", dates: "2026–Present", summary: "Built VECTOR ECG for clinical reasoning and Ortho Lab, an educational 3D fracture simulation.", project: { href: "/playground", label: "Explore the educational tools" } },
      { organization: "Napa, California", role: "Tennis Coach", dates: "2025–Present", summary: "Teach private tennis lessons." },
      { organization: "Altius Test Prep", role: "MCAT Instructor and Mentor", dates: "2018–2021, 2024–2025", summary: "Spent about 3,870 hours teaching and mentoring MCAT students, including one-on-one work with more than 40 students." },
      { organization: "Community service", role: "Medical Education Equity", dates: "2019", summary: "Co-founded a nonprofit for low-income premedical students." },
    ],
  },
  {
    title: "Leadership and professional experience",
    entries: [
      { organization: "Independent project", role: "Motorsport Neurotrauma Toolkit", dates: "2026–Present", summary: "Drafted a handoff for trackside medical teams. Revised the crash and extrication criteria after feedback from physicians and safety professionals through the International Council of Motorsport Sciences.", project: { href: "/work/motorsport-neurotrauma-toolkit", label: "Explore the toolkit" } },
      { organization: "Cyberpunk Reality / SeizeFreeze", role: "Founder and Neurotechnology Developer", dates: "2022–Present", summary: "Designed a proposed focal-cooling implant for epilepsy, modeled heat transfer, built prototypes and submitted a provisional patent application.", project: { href: "/work/seizefreeze", label: "Read the SeizeFreeze case study" } },
      { organization: "Myelinated Films", role: "Documentary Co-Producer and Co-Director", dates: "2019", summary: "Co-produced and co-directed a documentary project about Parkinson’s disease and pesticide exposure in California’s Central Valley.", project: { href: links.myelinatedFilms, label: "Original Myelinated Films project site" } },
      { organization: "Rigetti Computing", role: "Chief of Staff", dates: "2013–2015", summary: "Helped raise funds, plan products and run the company in its early years.", project: { href: "/work/rigetti-quantum-operations", label: "Explore the quantum systems case study" } },
      { organization: "Goldman Sachs", role: "Investment Management Summer Analyst", dates: "2012", summary: "Conducted discounted cash flow analysis in private wealth management." },
    ],
  },
];
