import type { Project } from "@/types/content";
export const projects: Project[] = [
  {
    slug:"hospitalsim",
    title:"hospitalSIM",
    shortDescription:"Run a small hospital and see how the rooms you build and the people you hire affect wait times.",
    category:["Software and Simulation","Education"],
    status:"Prototype",
    yearStart:2026,
    yearEnd:"Present",
    role:"Project owner; developed with substantial AI assistance",
    problem:"When patients are waiting, will another exam room help? It depends on where the line starts and who’s available to see them.",
    approach:["The simulation runs at fixed time steps so you can replay the same arrivals. Rendering, controls, reports and local saves run separately.","The game uses custom Blender equipment and animated characters exported for the browser.","Start with an empty clinic. Hire staff, build rooms and add services as patients arrive. Each shift lasts 16 minutes. You can save a layout and replay the same arrivals to see what changes.","You can also open REPLISOME at a science workstation. It has no effect on hospital capacity."],
    results:["Patients check in, see a GP, and are discharged or booked for another service. Players can review visits, fees, and reports and save progress locally.","I kept the editable Blender files, scripts, automated checks and browser recordings so you can compare a replay with the original run."],
    limitations:["No clinician or educator review yet. I haven’t tested the game with learners or established any clinical or educational benefit.","I used substantial AI assistance for design, code, modeling, animation and testing. I can’t claim sole authorship of every part.","The anatomy, hand movements and way crowds move through the grid are still rough.","A full view of 40 rooms still exceeds the graphics budget. Testing on an iPhone in Safari and with assistive technology users is pending. This is a prototype."],
    featured:false,
    media:[{src:"/hospitalsim/preview.webp",alt:"Actual hospitalSIM browser hospital with blue imaging, procedure and consultation platforms"}],
    links:[{label:"Play hospitalSIM",href:"/playground/hospitalsim"},{label:"Model and verification record",href:"/hospitalsim/docs/README.html"}],
    evidence:[{label:"Game source, Blender sources and verification",url:"https://github.com/arjan-singh-puniani/arjansinghpuniani.com/tree/main/hospital-sim-source",verified:true}]},
  {
    slug: "body-atlas", title: "BODY//ATLAS",
    shortDescription: "Choose a medical device, find it on a 3D model and read the FDA records and studies behind it.",
    category: ["Software and Simulation", "Neurotechnology"], status: "Prototype", yearStart: 2026, yearEnd: "Present",
    role: "Designed the architecture and wrote most of the code with AI assistance",
    problem: "I wanted to see where a device goes while I read the studies and regulatory decisions about it. Those usually live in separate places.",
    approach: [
      "Built a 3D anatomy viewer where you can rotate the model, compare devices and export a summary with citations.",
      "Saved public records from the FDA, ClinicalTrials.gov, PubMed and NIH RePORTER with their identifiers, dates and file hashes.",
      "For each neurotechnology example, I separated where the device sits, what it touches, what it measures and what it targets.",
      "Kept automatically indexed anatomical mentions Provisional, with exact source excerpts and an explicit review queue. Representative reference-surface anchors and explicit approximate regions keep display geometry separate from clinical placement claims."
    ],
    results: [
      "The atlas includes 2,497 records, 92 explanations and 12 diagrams with sources. For Neuralink, an investigational system, I separated six registered studies from the company’s own reports.",
      "Compare where devices sit, what they record and how they work. You can download 109 claims with their sources to check my work.",
      "Every explained entry has a sourced dossier. The historical FDA inventory includes 6,505 PMA decisions, 105 original label links across 76 entries, and application-based recall checks for 89 marketing applications. Live checks retrieve recent public decisions for the exact selected FDA application."
    ],
    limitations: [
      "Public research preview at /atlas. The reviewed collection is a bounded cached snapshot; live FDA lookups are separate and do not automatically change reviewed claims. No clinical validation is claimed.",
      "The 711 indexed anatomical relationships are Provisional source-text contexts, not verified device placements. No independently adjudicated anatomical precision estimate is available.",
      "An FDA application is not necessarily a distinct device family. Historical clearance, approval, and De Novo decisions do not establish current labeling, clinical effectiveness, or FDA endorsement of this project.",
      "All entries have individual source assessments; three complete product-specific label gaps remain. Exact current IFU and individual model/lot applicability are not certified. Neuralink is investigational; no FDA marketing authorization is inferred. Female-only regions remain text-only in this male reference."
    ],
    featured: true,
    media: [{
      src: "/images/home/body-atlas-research-preview.jpg",
      alt: "BODY//ATLAS with reference thalamus highlighted, a deep brain stimulation explanation, and original FDA evidence",
      caption: "Actual research preview, November 2, 2026. Source-linked reference anatomy and a qualitative mechanism inset; no surgical placement is reconstructed. Anatomy adapted from Kristen Browne and Heidi Schlehlein, Human Reference Atlas united male v1.5, CC BY 4.0; facial topology adapted from Google MediaPipe under Apache-2.0. Contours, display and overlays modified."
    }],
    links: [{ label: "Launch interactive atlas", href: "/atlas" }, { label: "Explore the research pilot", href: "/atlas/pilot" }, { label: "Read the recorded scope and validation", href: "/documents/body-atlas-validation.json" }],
    evidence: [
      { label: "Application source, mapping rules, tests and reproducible export", url: "https://github.com/arjan-singh-puniani/arjansinghpuniani.com/tree/main/body-atlas-source", verified: true },
      { label: "Dataset scope, source checks and recorded review — November 2, 2026", url: "/documents/body-atlas-validation.json", verified: true },
      { label: "FDA openFDA device data and limitations", url: "https://open.fda.gov/apis/device/", verified: true },
      { label: "Original Activa FDA evidence used in the neurotechnology workflow", url: "https://www.accessdata.fda.gov/cdrh_docs/pdf/P960009B.pdf", verified: true },
      { label: "ClinicalTrials.gov data API", url: "https://clinicaltrials.gov/data-api/api", verified: true },
      { label: "Human Reference Atlas geometry — Browne and Schlehlein (2023), DataCite metadata (JSON)", url: "https://api.datacite.org/dois/10.48539/HBM646.RKKC.257", verified: true },
      { label: "Creative Commons Attribution 4.0 license", url: "https://creativecommons.org/licenses/by/4.0/", verified: true }
    ]
  },
  {
    slug: "seizefreeze", title: "SeizeFreeze", shortDescription: "I’m exploring whether a small implant could cool the part of the brain where a seizure starts.",
    category: ["Neurotechnology", "Clinical Research"], status: "Under development", yearStart: 2022, yearEnd: "Present", role: "Founder and device lead",
    problem: "Many people with drug-resistant epilepsy continue to experience seizures despite medication and may not qualify for resective surgery.",
    approach: ["Designed a proposed thermoelectric focal-cooling architecture.", "Modeled heat transfer and candidate materials.", "Explored neurosurgical integration, power, safety, and regulatory constraints.", "Built early prototypes and submitted a provisional patent application for the proposed architecture."],
    results: ["Built early prototypes and modeled heat transfer. The USPTO acknowledged receipt of a provisional application in April 2023.", "The Cyberpunk Reality team won $5,000 for third place in the 2023 Randall Family Big Idea Competition and $7,500 in the 2022 Kuzneski Innovation Cup."],
    limitations: ["No claim of clinical validation, human testing, seizure suppression in patients, or regulatory clearance.", "Awards support the competition record; they do not establish device safety or effectiveness."],
    collaborators: ["Academic and clinical advisors listed only after public approval"], featured: true,
    media: [{ src: "/images/neurotechnology/seizefreeze-exploded-concept.png", alt: "Exploded rendering of the layered SeizeFreeze focal cortical-cooling device concept", caption: "Concept rendering. The device has not been clinically validated." }, { src: "/images/awards/randall-competition-5000-award.jpeg", alt: "Arjan Puniani holding a third-place five-thousand-dollar award check for Cyberpunk Reality", caption: "Third place and $5,000 in the 2023 Randall Family Big Idea Competition." }, { src: "/images/awards/kuzneski-7500-winner-graphic.jpg", alt: "Cyberpunk Reality team shown as winners of the seventy-five-hundred-dollar Kuzneski Innovation Cup", caption: "Cyberpunk Reality won $7,500 in the 2022 Kuzneski Innovation Cup." }],
    evidence: [{ label: "Pitt 2023 Randall winner record", url: "https://www.bigidea.pitt.edu/wp-content/uploads/2023/04/Meet-the-Randall-2023-Winners-PDF.pdf", verified: true }, { label: "Pitt 2022–23 research report: competition winners", url: "https://www.research.pitt.edu/sites/default/files/pitt-research-annual-report-2022-23.pdf", verified: true }, { label: "Portfolio résumé and application essays", verified: true }]
  },
  {
    slug: "bci-calibration", title: "Gamified BCI calibration", shortDescription: "Three people with brain implants helped me test an arcade version of a touch experiment at Pitt.",
    category: ["Neurotechnology", "Software and Simulation"], status: "Completed research", yearStart: 2022, yearEnd: 2024, role: "BCI researcher",
    problem: "It’s hard to stay focused when you have to answer the same question over and over.",
    approach: ["Redesigned psychophysical tasks as game-like experimental paradigms.", "Built real-time interfaces for neural recording and behavioral response.", "Compared engagement ratings and detection thresholds across the standard and gamified conditions."],
    results: ["Built the tablet response interface and compared engagement and detection thresholds in a three-participant study. Findings are preliminary.", "Examined longitudinal signal changes; their cause remains unresolved."],
    limitations: ["The working manuscript reports preliminary results from three participants. A nonsignificant aggregate threshold difference does not establish equivalence."], featured: true,
    media: [{ src: "/images/research/rnel-gamified-task-timing.webp", alt: "Timing of the two intervals in the standard and gamified detection tasks" }],
    evidence: [{ label: "Portfolio résumé", verified: true }]
  },
  {
    slug: "clutchlab-vr", title: "ClutchLab VR", shortDescription: "See what happens to engine speed and torque as you let out the clutch. I’ve built the Quest app but haven’t tested it on a headset.",
    category: ["Software and Simulation", "Education"], status: "APK built", yearStart: 2026, yearEnd: "Present", role: "Product designer and Unity/C# developer",
    problem: "You can feel a clutch start to engage, but you can’t see how much torque reaches the wheels. I wanted to make that visible and let you try the same hill start twice.",
    approach: ["I wrote the drivetrain in C# so I could test it separately from the Unity scene, controls and haptics.", "The model updates every 10 milliseconds. You can follow clutch position, engine speed, torque and vehicle motion as you drive.", "I built ten repeatable driving scenarios, added Unity tests and automated the Android build and package checks."],
    technicalHighlights: ["Deterministic 100 Hz simulation core with no dependency on Unity time, controller APIs, scene objects, audio, or UI.", "Continuous clutch engagement plus engine stall and restart, gearbox and reverse lockout, road gradient, drag, rolling resistance, braking, thermal load, and traction limiting.", "Adapter boundary for OpenXR and Meta-specific input and haptics while the drivetrain remains device-independent.", "Evidence-producing tests and CSV telemetry for ten reference scenarios, including normal launch, hill hold, engine braking, and traction limiting.", "Automated Unity batch build with independent APK integrity, manifest, ABI, packaged-scene, and signature checks."],
    validation: {
      status: "APK BUILT; HEADSET EXECUTION UNVERIFIED",
      summary: "I built and checked the development package in Unity 6000.3.20f1. I didn’t have a Quest connected, so I couldn’t verify installation, controls, haptics, frame rate, heat or runtime behavior on the headset.",
      metrics: [{ label: "EditMode", value: "26 / 26 passed" }, { label: "PlayMode", value: "12 / 12 passed" }, { label: "Scenarios", value: "10 / 10 passed" }, { label: "Simulation", value: "100 Hz fixed step" }, { label: "Android", value: "IL2CPP · ARM64" }, { label: "APK", value: "61.4 MiB" }]
    },
    architecture: { src: "/images/software/clutchlab-vr/clutchlab-vr-architecture.png", alt: "ClutchLab VR architecture showing XR input and the engineering console flowing through application composition to instruction, diagnostics, haptics, deterministic simulation, and core utilities", caption: "Dependency direction keeps the deterministic drivetrain independent of Unity scene, input, UI, audio, and device APIs." },
    drivetrainVisualization: { src: "/images/software/clutchlab-vr/clutchlab-vr-normal-launch.png", alt: "Normal-launch telemetry chart showing engine speed, vehicle speed, and clutch pedal position over six seconds", caption: "Verified normal-launch scenario: 30% throttle with a 2.5-second progressive clutch release. The model is not calibrated to a real vehicle." },
    results: ["Built a debug-signed Android package. Headset testing is pending.", "Passed 26 EditMode tests, 12 PlayMode tests, and all ten deterministic reference scenarios in the canonical validation runs.", "Preserved machine-readable build metadata, test results, package audit evidence, and per-scenario telemetry for public claims."],
    limitations: ["APK installation and launch on Quest 2, Quest 3, or Quest 3S have not been verified.", "No public claim is made for headset controls, haptic quality, comfort, frame rate, thermals, memory, or runtime stability.", "The drivetrain is internally coherent under the documented teaching model; it is not calibrated against a real vehicle and does not establish transfer of learning.", "The standalone Unity repository and debug APK are not yet published as public links."], featured: false,
    media: [{ src: "/images/software/clutchlab-vr/clutchlab-vr-running-scene.png", alt: "ClutchLab VR engineering console running in Unity with clutch, throttle, brake, gear, diagnostic, and telemetry controls", caption: "Unity-generated running-scene capture. This is desktop validation evidence, not headset footage." }, { src: "/images/software/clutchlab-vr/clutchlab-vr-scene-hierarchy.png", alt: "Unity-generated evidence view listing the serialized ClutchLab VR scene hierarchy and engineering-console children", caption: "Serialized-scene hierarchy captured by a passing PlayMode test." }],
    evidence: [{ label: "Android build and independent APK audit", verified: true }, { label: "Automated test and deterministic scenario results", verified: true }, { label: "Headset-validation boundary", verified: true }]
  },
  {
    slug: "rigetti-quantum-operations", title: "Quantum systems operations", shortDescription: "I worked in operations at Rigetti. Years later, I built this model to show how a signal reaches a qubit.",
    category: ["Software and Simulation"], status: "Tested educational prototype", yearStart: 2026, yearEnd: 2026, role: "Independent model designer; former Rigetti Chief of Staff",
    problem: "Superconducting quantum computers depend on a tightly coordinated stack of room-temperature control, cryogenics, processor interfaces, signal delivery, and readout. The surrounding system is difficult to understand from isolated component diagrams.",
    approach: ["Built a procedural Three.js model of a superconducting quantum-computing control chain.", "Connected room-temperature control hardware, five cryogenic stages, a simplified transmon-like processor, microwave drive, and readout paths.", "Connected a twelve-stage assembly to a one-to-three-qubit complex state-vector simulator, mathematical lessons, compiled pulse diagrams, and seeded readout statistics.", "Separated the documented 2013–2015 Rigetti operating role from the independently built 2026 educational artifact."],
    results: ["You can assemble a computer, run a Bell experiment and see how each gate changes the qubits.", "Created a system-level explanation that makes the control chain inspectable without presenting commercial or confidential hardware."],
    limitations: ["The model is not a Rigetti product, proprietary design, dimensional replica, or representation of confidential hardware.", "Displayed telemetry is illustrative and simulated; it is not measured device performance.", "The model provides educational context and does not imply processor, cryostat, or control-system engineering performed during the documented Rigetti role."],
    featured: true,
    links: [{ label: "Open the full-screen interactive laboratory", href: "/quantum-computer-lab/index.html" }],
    evidence: [{ label: "Documented Rigetti role", verified: true }, { label: "Three.js model source, production build, and QA record", verified: true }]
  },
  {
    slug: "quantum-active-inference", title: "Conscious active inference", shortDescription: "Michael C. Wiest and I wrote two theoretical reviews asking whether quantum processes could help explain how we plan and perceive.",
    category: ["Neurotechnology"], status: "Published", yearStart: 2025, yearEnd: 2025, role: "Co-author",
    problem: "Active inference specifies normative and process-level computations for perception, action, and planning, while the physical mechanism capable of implementing temporally deep conscious inference remains unresolved.",
    approach: ["Separated normative active-inference claims from neural process models and mechanistic biophysics.", "Examined whether quantum path-integral dynamics could provide a candidate implementation for integration over possible future trajectories.", "Evaluated Orch OR microtubule dynamics as a theoretical candidate for discrete perceptual cycles while keeping contested evidence and classical alternatives explicit."],
    results: ["Both reviews appeared in Computational and Structural Biotechnology Journal, volume 30 (2025).", "Paper I addresses real-time planning and path integration; Paper II addresses discrete perceptual cycles and Orch OR as a proposed mechanism."],
    limitations: ["These are theoretical reviews, not experimental proof that consciousness depends on quantum microtubule dynamics.", "External anesthesia and MRI studies discussed in the case study were conducted by other researchers and do not establish a specifically quantum mechanism."], featured: true,
    links: [{ label: "Read Conscious active inference I", href: "https://doi.org/10.1016/j.csbj.2025.09.017" }, { label: "Read Conscious active inference II", href: "https://doi.org/10.1016/j.csbj.2025.09.016" }],
    evidence: [{ label: "Paper I publisher record", url: "https://doi.org/10.1016/j.csbj.2025.09.017", verified: true }, { label: "Paper II publisher record", url: "https://doi.org/10.1016/j.csbj.2025.09.016", verified: true }, { label: "Paper II corrigendum", url: "https://doi.org/10.1016/j.csbj.2025.10.016", verified: true }]
  },
  {
    slug: "doctors-without-reservations", title: "Tribal health education proposal", shortDescription: "A proposal for a clinical rotation where tribal nations would set the priorities for students’ work.",
    category: ["Public Health", "Education"], status: "Proposal", yearStart: 2025, yearEnd: "Present", role: "Concept originator",
    problem: "How could students spend enough time in one community to learn from it while respecting tribal sovereignty?",
    approach: ["I outlined a longer rotation that tribal communities would guide.", "Each community would decide which local needs students could help address.", "The rotation would require tribal governance and faculty guidance before it could begin."],
    results: ["A written proposal for a rotation in clinical medicine and public health."],
    limitations: ["This is an idea on paper. I have no tribal partnership, community approval or active rotation to report."], featured: true,
    evidence: [{ label: "HCOP essay", verified: true }]
  },
  {
    slug: "ucsf-eureka", title: "Clinical research systems at UCSF Eureka", shortDescription: "I worked with engineers at UCSF to turn study protocols and consent forms into steps people could follow from home.",
    category: ["Clinical Research", "Public Health"], status: "Completed research", yearStart: 2021, yearEnd: 2021, role: "Clinical research coordinator",
    problem: "A participant reading a consent form at home needs to know what the study involves and what to do next.",
    approach: ["I worked with engineers to translate study requirements into instructions on screen.", "I wrote and revised the procedures the study team followed.", "I helped coordinate the rollout across teams."],
    results: ["From January through July 2021, I spent about 960 hours on the studies. My work included training materials and usability support."],
    limitations: ["I’ve left participant data out of this case study."], featured: true,
    evidence: [{ label: "Portfolio résumé", verified: true }]
  },
  {
    slug: "motorsport-neurotrauma-toolkit", title: "Mechanism-to-Medical Center", shortDescription: "Follow an F1 crash from the track to a draft handoff for the receiving medical team.",
    category: ["Motorsport Medicine", "Education"], status: "Exploratory", yearStart: 2026, yearEnd: "Present", role: "Designer and technical writer",
    problem: "Concussion tools document symptoms and medical warning signs, while motorsport safety records document the crash and occupant-protection system. Those records often remain disconnected during the handoff from trackside response to medical care.",
    approach: ["Designed a four-domain intake structure covering crash mechanism, occupant protection, acute neurological observations, and initial disposition.", "Built a companion pilot disposition algorithm for four-wheeled racing, separating clinical decisions from Race Control authority.", "Mapped fields and terminology against cited concussion and motorsport-safety references while preserving local-protocol constraints.", "Revised crash and extrication criteria after review by physicians and safety professionals through the International Council of Motorsport Sciences."],
    results: ["A draft intake card and decision guide for the trackside team (v0.2).", "External expert critique was requested and received through documented March 2026 correspondence.", "Revised crash and extrication criteria in response to physician and safety-professional review."],
    limitations: ["Pilot documentation framework with revisions following expert review; formal validation remains pending.", "Current scope is four-wheeled racing; motorcycle events require a separate governance and return-to-competition model.", "Operational adoption would require review by the responsible medical director, sanctioning body, venue, emergency medical services agency, and local protocol authority."], featured: true,
    evidence: [{ label: "Version 0.2 pilot documentation toolkit", verified: true }, { label: "Version 0.2 pilot disposition algorithm", verified: true }, { label: "March 2026 expert-review correspondence", verified: true }]
  },
  {
    slug: "belmont-motorsport-systems", title: "Belmont motorsport systems", shortDescription: "For a class at Belmont Abbey College, I mapped 16 risks at a race weekend and drafted an emergency plan.",
    category: ["Motorsport Medicine", "Public Health"], status: "Academic systems study", yearStart: 2026, yearEnd: 2026, role: "Risk analyst and plan author",
    problem: "A major road-racing weekend combines high-energy crashes, heat exposure, hillside crowds, restricted competition areas, temporary systems, and limited emergency-access routes. A useful plan must coordinate those risks without obstructing Race Control or public-safety authority.",
    approach: ["Built and ranked a 16-item event risk register using consistent likelihood and impact criteria.", "Developed controls for heat illness, medical surge, high-energy crashes, fire, hazardous materials, severe weather, security threats, and technology failure.", "Assigned decision roles across Race Control, fire-rescue, medical leadership, security, operations, and public information.", "Defined recovery gates for track condition, containment, communications, medical coverage, responder access, security, and required records."],
    results: ["A risk register and plans for prevention, emergency response and medical care.", "Converted a static risk matrix into triggers, decision ownership, communications requirements, and conditions for resuming operations."],
    limitations: ["Academic, role-based proposal developed through Belmont Abbey College coursework.", "The study was developed independently as coursework rather than as a venue or sanctioning-body commission.", "An operational version would need reconciliation with current venue plans, sanctioning-body procedures, hospital agreements, credentialing rules, radio assignments, and contact lists."], featured: true,
    evidence: [{ label: "Belmont Abbey College risk-analysis assignment", verified: true }, { label: "Belmont Abbey College mitigation assignment", verified: true }, { label: "Proposed emergency and medical operations annex", verified: true }]
  },
  {
    slug: "vector-ekg-reasonos", title: "Vector EKG and ReasonOS", shortDescription: "Measure an ECG interval, change your mind and see which of your earlier notes need another look.",
    category: ["Software and Simulation", "Education"], status: "Tested educational prototype", yearStart: 2026, yearEnd: "Present", role: "Independent product designer and developer",
    problem: "Electrocardiogram teaching tools often show conclusions without preserving measurement provenance or the reasoning path.",
    approach: ["Separated a domain-independent event-sourced kernel from ECG-specific meaning.", "Built calibration, axis, corrected QT, lead-group, comparison, provenance, and evidence-ledger modules.", "Preserved accepted and rejected transformations for deterministic replay.", "Represented alternative candidate pathways without labeling them validated expert consensus."],
    results: ["Built an ECG prototype with interval, axis, and QTc calculations and a replayable record of accepted and rejected steps.", "The portfolio includes a smaller executable example. Archived v0.5.0 release records report 15 kernel, 8 ECG-plugin, and 27 integrated application tests passing on August 2, 2026."],
    limitations: ["Educational research software only. It is not a diagnostic medical device and has not been clinically validated.", "The archive reports no validated expert-trace corpus, educational-efficacy study, clinical-outcome evidence, or production multi-tenant security."], featured: true,
    links: [{ label: "Open the flagship case study", href: "/work/vector-ekg-reasonos" }, { label: "Replay an evidence change", href: "/work/vector-ekg-reasonos/demo" }],
    evidence: [{ label: "ReasonOS v0.5.0 source and release records", verified: true }, { label: "Portfolio kernel tests and production build", verified: true }]
  }
];
export const categories = ["All", "Neurotechnology", "Clinical Research", "Public Health", "Education", "Motorsport Medicine", "Software and Simulation"] as const;
export const getProject = (slug: string) => projects.find((project) => project.slug === slug);
