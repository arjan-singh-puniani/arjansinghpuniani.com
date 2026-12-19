import type { Project } from "@/types/content";
export const projects: Project[] = [
  {
    slug:"hospitalsim",
    title:"hospitalSIM",
    shortDescription:"An original browser hospital management game about layout, queues, workload and patient experience.",
    category:["Software and Simulation","Education"],
    status:"Prototype",
    yearStart:2026,
    yearEnd:"Present",
    role:"Project owner; developed with substantial AI assistance",
    problem:"Hospital capacity depends on linked services, travel and people. Adding an unrelated room may leave the actual constraint unchanged.",
    approach:["Separated seeded fixed-step simulation, real-time Three.js rendering, input, local persistence and reporting.","Created reproducible original Blender equipment, rigged characters and browser GLBs.","Implemented an empty-start clinic with reception/admin/GP hiring, stochastic seeded arrivals,11 matched everyday/gown wardrobes, per-service revenue, pharmacy and booked neurology/gait/video EEG/sleep pathways; expanded the clinic to a 32 × 28 estate with quarter-grid rotation/confirmation, 16-minute shifts and three-piece equipment installations, with preserved live saves; retained advanced scenarios and paired checkpoint experiments.","Integrated the existing REPLISOME experience as an optional science workstation without changing hospital capacity."],
    results:["Patients check in, see a GP, and are discharged or booked for another service. Players can review visits, fees, and reports and save progress locally.","Retained editable Blender sources and scripts, automated invariants, actual browser recordings with state replay, visual comparisons and explicit remaining limitations."],
    limitations:["No clinician or educator review, learner study, clinical validation or demonstrated educational effectiveness.","Substantial AI assistance includes code, design, modeling, animation and testing. This record does not establish independent owner implementation of each component.","Procedural anatomy, clinician task contact and grid-based crowd behavior remain less realistic than the supplied visual reference.","Dense 40-room overviews exceed the provisional graphics budget. Actual iPhone Safari and assistive-technology user results remain pending. No production-readiness or commercial-game superiority claim."],
    featured:false,
    media:[{src:"/hospitalsim/preview.webp",alt:"Actual hospitalSIM browser hospital with blue imaging, procedure and consultation platforms"}],
    links:[{label:"Play hospitalSIM",href:"/playground/hospitalsim"},{label:"Model and verification record",href:"/hospitalsim/docs/README.html"}],
    evidence:[{label:"Game source, Blender sources and verification",url:"https://github.com/arjan-singh-puniani/arjansinghpuniani.com/tree/main/hospital-sim-source",verified:true}]},
  {
    slug: "body-atlas", title: "BODY//ATLAS",
    shortDescription: "A research prototype for exploring medical interventions through human anatomy, original FDA records, and linked studies.",
    category: ["Software and Simulation", "Neurotechnology"], status: "Prototype", yearStart: 2026, yearEnd: "Present",
    role: "Designed the architecture and wrote most of the code with AI assistance",
    problem: "Understanding an intervention requires connecting anatomy, regulatory documents, clinical investigations, and literature across separate systems.",
    approach: [
      "Built a rotatable anatomical interface with intervention selection, source inspection, historical events, comparisons, and cited Markdown briefs.",
      "Acquired bounded public FDA, ClinicalTrials.gov, PubMed, and NIH RePORTER records while preserving identifiers, retrieval dates, and source hashes.",
      "Separated physical placement, tissue interface, measurement, and intended target in the curated neurotechnology examples.",
      "Kept automatically indexed anatomical mentions Provisional, with exact source excerpts and an explicit review queue. Representative reference-surface anchors and explicit approximate regions keep display geometry separate from clinical placement claims."
    ],
    results: [
      "The cached collection contains 2,497 authentic records, 92 explained entries and 12 source-linked mechanism schematics. Neuralink is represented as an investigational recording/decoding system, with six registered studies and separately attributed manufacturer reports.",
      "The research workflow provides source-first summaries, comparisons that separate placement, recording, action and provisional context, and an exportable 109-assertion packet for independent review.",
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
      { label: "Human Reference Atlas geometry — Browne and Schlehlein (2023)", url: "https://doi.org/10.48539/HBM646.RKKC.257", verified: true },
      { label: "Creative Commons Attribution 4.0 license", url: "https://creativecommons.org/licenses/by/4.0/", verified: true }
    ]
  },
  {
    slug: "seizefreeze", title: "SeizeFreeze", shortDescription: "An early-stage focal cortical-cooling device concept for drug-resistant epilepsy.",
    category: ["Neurotechnology", "Clinical Research"], status: "Under development", yearStart: 2022, yearEnd: "Present", role: "Founder and device lead",
    problem: "Many people with drug-resistant epilepsy continue to experience seizures despite medication and may not qualify for resective surgery.",
    approach: ["Designed a proposed thermoelectric focal-cooling architecture.", "Modeled heat transfer and candidate materials.", "Explored neurosurgical integration, power, safety, and regulatory constraints.", "Built early prototypes and submitted a provisional patent application for the proposed architecture."],
    results: ["Built early prototypes and modeled heat transfer. The USPTO acknowledged receipt of a provisional application in April 2023.", "The Cyberpunk Reality team won $5,000 for third place in the 2023 Randall Family Big Idea Competition and the $7,500 Grand Prize in the 2022 Kuzneski Innovation Cup."],
    limitations: ["No claim of clinical validation, human testing, seizure suppression in patients, or regulatory clearance.", "Awards support the competition record; they do not establish device safety or effectiveness."],
    collaborators: ["Academic and clinical advisors listed only after public approval"], featured: true,
    media: [{ src: "/images/neurotechnology/seizefreeze-exploded-concept.png", alt: "Exploded rendering of the layered SeizeFreeze focal cortical-cooling device concept", caption: "Concept rendering. The device has not been clinically validated." }, { src: "/images/awards/randall-competition-5000-award.jpeg", alt: "Arjan Puniani holding a third-place five-thousand-dollar award check for Cyberpunk Reality", caption: "Third place and $5,000 in the 2023 Randall Family Big Idea Competition." }, { src: "/images/awards/kuzneski-7500-winner-graphic.jpg", alt: "Cyberpunk Reality team shown as winners of the seventy-five-hundred-dollar Kuzneski Innovation Cup", caption: "Cyberpunk Reality won the $7,500 Grand Prize in the 2022 Kuzneski Innovation Cup." }],
    evidence: [{ label: "Pitt 2023 Randall winner record", url: "https://www.bigidea.pitt.edu/wp-content/uploads/2023/04/Meet-the-Randall-2023-Winners-PDF.pdf", verified: true }, { label: "Pitt 2022–23 research report: competition winners", url: "https://www.research.pitt.edu/sites/default/files/pitt-research-annual-report-2022-23.pdf", verified: true }, { label: "Portfolio résumé and application essays", sourceFile: "ArjanSinghPuniani_2026.pdf; HCOP Essay.pdf", verified: true }]
  },
  {
    slug: "bci-calibration", title: "Gamified BCI calibration", shortDescription: "An arcade-style intracortical stimulation task compared with standard calibration in three BCI participants at Pitt RNEL.",
    category: ["Neurotechnology", "Software and Simulation"], status: "Completed research", yearStart: 2022, yearEnd: 2024, role: "R&D neural engineer",
    problem: "Brain-computer interface calibration can be repetitive, cognitively demanding, and vulnerable to disengagement.",
    approach: ["Redesigned psychophysical tasks as game-like experimental paradigms.", "Built real-time interfaces for neural recording and behavioral response.", "Analyzed more than 940 sessions in my broader RNEL calibration work; this is separate from the three-participant gamification study."],
    results: ["Built the tablet response interface and compared engagement and detection thresholds in a three-participant study. Findings are preliminary.", "Examined longitudinal signal changes; their cause remains unresolved."],
    limitations: ["The working manuscript reports preliminary results from three participants. A nonsignificant aggregate threshold difference does not establish equivalence."], featured: true,
    media: [{ src: "/images/research/rnel-gamified-bci-task.jpg", alt: "A research participant using a tablet beside a robotic arm while a gamified calibration task runs on a monitor", caption: "Gamified psychophysical calibration task in the Rehab Neural Engineering Labs." }],
    evidence: [{ label: "Portfolio résumé", sourceFile: "ArjanSinghPuniani_2026.pdf", verified: true }]
  },
  {
    slug: "clutchlab-vr", title: "ClutchLab VR", shortDescription: "A standalone Meta Quest training laboratory that makes manual-transmission clutch control visible through deterministic simulation, live diagnostics, and repeatable practice scenarios.",
    category: ["Software and Simulation", "Education"], status: "APK built", yearStart: 2026, yearEnd: "Present", role: "Product designer and Unity/C# developer",
    problem: "Learning clutch control is difficult because torque transfer between the engine and driveline is mostly invisible. Real-vehicle practice adds risk and variability, while simplified interfaces can show inputs without explaining the mechanism underneath them.",
    approach: ["Separated a plain-C# drivetrain simulation from Unity composition, XR input, instruction, diagnostics, telemetry, and haptics.", "Advanced the model on an explicit 0.010-second step and exposed clutch position, engine speed, torque transfer, vehicle motion, warnings, presets, and bounded telemetry.", "Built deterministic scenario runners, Unity Test Framework coverage, and a repeatable Android batch-build and package-audit pipeline."],
    technicalHighlights: ["Deterministic 100 Hz simulation core with no dependency on Unity time, controller APIs, scene objects, audio, or UI.", "Continuous clutch engagement plus engine stall and restart, gearbox and reverse lockout, road gradient, drag, rolling resistance, braking, thermal load, and traction limiting.", "Adapter boundary for OpenXR and Meta-specific input and haptics while the drivetrain remains device-independent.", "Evidence-producing tests and CSV telemetry for ten reference scenarios, including normal launch, hill hold, engine braking, and traction limiting.", "Automated Unity batch build with independent APK integrity, manifest, ABI, packaged-scene, and signature checks."],
    validation: {
      status: "APK BUILT; HEADSET EXECUTION UNVERIFIED",
      summary: "The canonical Unity 6000.3.20f1 development build succeeded and was independently audited. No Quest was connected, so installation, controls, haptics, frame rate, thermals, and headset runtime behavior remain unverified.",
      metrics: [{ label: "EditMode", value: "26 / 26 passed" }, { label: "PlayMode", value: "12 / 12 passed" }, { label: "Scenarios", value: "10 / 10 passed" }, { label: "Simulation", value: "100 Hz fixed step" }, { label: "Android", value: "IL2CPP · ARM64" }, { label: "APK", value: "61.4 MiB" }]
    },
    architecture: { src: "/images/software/clutchlab-vr/clutchlab-vr-architecture.png", alt: "ClutchLab VR architecture showing XR input and the engineering console flowing through application composition to instruction, diagnostics, haptics, deterministic simulation, and core utilities", caption: "Dependency direction keeps the deterministic drivetrain independent of Unity scene, input, UI, audio, and device APIs." },
    drivetrainVisualization: { src: "/images/software/clutchlab-vr/clutchlab-vr-normal-launch.png", alt: "Normal-launch telemetry chart showing engine speed, vehicle speed, and clutch pedal position over six seconds", caption: "Verified normal-launch scenario: 30% throttle with a 2.5-second progressive clutch release. The model is not calibrated to a real vehicle." },
    results: ["Built a debug-signed Android package. Headset testing is pending.", "Passed 26 EditMode tests, 12 PlayMode tests, and all ten deterministic reference scenarios in the canonical validation runs.", "Preserved machine-readable build metadata, test results, package audit evidence, and per-scenario telemetry for public claims."],
    limitations: ["APK installation and launch on Quest 2, Quest 3, or Quest 3S have not been verified.", "No public claim is made for headset controls, haptic quality, comfort, frame rate, thermals, memory, or runtime stability.", "The drivetrain is internally coherent under the documented teaching model; it is not calibrated against a real vehicle and does not establish transfer of learning.", "The standalone Unity repository and debug APK are not yet published as public links."], featured: false,
    media: [{ src: "/images/software/clutchlab-vr/clutchlab-vr-running-scene.png", alt: "ClutchLab VR engineering console running in Unity with clutch, throttle, brake, gear, diagnostic, and telemetry controls", caption: "Unity-generated running-scene capture. This is desktop validation evidence, not headset footage." }, { src: "/images/software/clutchlab-vr/clutchlab-vr-scene-hierarchy.png", alt: "Unity-generated evidence view listing the serialized ClutchLab VR scene hierarchy and engineering-console children", caption: "Serialized-scene hierarchy captured by a passing PlayMode test." }],
    evidence: [{ label: "Android build and independent APK audit", sourceFile: "Documentation/Validation/GateE/Summary.md; BuildMetadata.json; ApkAudit.txt", verified: true }, { label: "Automated test and deterministic scenario results", sourceFile: "Documentation/Validation/GateB–D summaries and result files", verified: true }, { label: "Headset-validation boundary", sourceFile: "Documentation/Validation/GateF/Summary.md; AdbDevices.txt", verified: true }]
  },
  {
    slug: "rigetti-quantum-operations", title: "Quantum systems operations", shortDescription: "A retrospective Rigetti operating case study paired with an independent interactive model of a superconducting quantum-computing control chain.",
    category: ["Software and Simulation"], status: "Tested educational prototype", yearStart: 2026, yearEnd: 2026, role: "Independent model designer; former Rigetti Chief of Staff",
    problem: "Superconducting quantum computers depend on a tightly coordinated stack of room-temperature control, cryogenics, processor interfaces, signal delivery, and readout. The surrounding system is difficult to understand from isolated component diagrams.",
    approach: ["Built a procedural Three.js model of a superconducting quantum-computing control chain.", "Connected room-temperature control hardware, five cryogenic stages, a simplified transmon-like processor, microwave drive, and readout paths.", "Connected a twelve-stage assembly to a one-to-three-qubit complex state-vector simulator, mathematical lessons, compiled pulse diagrams, and seeded readout statistics.", "Separated the documented 2013–2015 Rigetti operating role from the independently built 2026 educational artifact."],
    results: ["Produced an interactive assembly and computation laboratory with exact ideal gates, reduced-state Bloch geometry, native-operation mappings, and a Bell-state experiment.", "Created a system-level explanation that makes the control chain inspectable without presenting commercial or confidential hardware."],
    limitations: ["The model is not a Rigetti product, proprietary design, dimensional replica, or representation of confidential hardware.", "Displayed telemetry is illustrative and simulated; it is not measured device performance.", "The model provides educational context and does not imply processor, cryostat, or control-system engineering performed during the documented Rigetti role."],
    featured: true,
    links: [{ label: "Open the full-screen interactive laboratory", href: "/quantum-computer-lab/index.html" }],
    evidence: [{ label: "Documented Rigetti role", sourceFile: "Portfolio résumé", verified: true }, { label: "Three.js model source, production build, and QA record", sourceFile: "Documentation/Validation/Quantum/README.md", verified: true }]
  },
  {
    slug: "quantum-active-inference", title: "Conscious active inference", shortDescription: "Two peer-reviewed theoretical reviews co-authored with Michael C. Wiest on quantum dynamics as a possible implementation of active inference.",
    category: ["Neurotechnology"], status: "Published", yearStart: 2025, yearEnd: 2025, role: "Co-author",
    problem: "Active inference specifies normative and process-level computations for perception, action, and planning, while the physical mechanism capable of implementing temporally deep conscious inference remains unresolved.",
    approach: ["Separated normative active-inference claims from neural process models and mechanistic biophysics.", "Examined whether quantum path-integral dynamics could provide a candidate implementation for integration over possible future trajectories.", "Evaluated Orch OR microtubule dynamics as a theoretical candidate for discrete perceptual cycles while keeping contested evidence and classical alternatives explicit."],
    results: ["Co-authored two companion peer-reviewed review articles in Computational and Structural Biotechnology Journal, volume 30 (2025).", "Paper I addresses real-time planning and path integration; Paper II addresses discrete perceptual cycles and Orch OR as a proposed mechanism."],
    limitations: ["These are theoretical reviews, not experimental proof that consciousness depends on quantum microtubule dynamics.", "External anesthesia and MRI studies discussed in the case study were conducted by other researchers and do not establish a specifically quantum mechanism."], featured: true,
    links: [{ label: "Read Conscious active inference I", href: "https://doi.org/10.1016/j.csbj.2025.09.017" }, { label: "Read Conscious active inference II", href: "https://doi.org/10.1016/j.csbj.2025.09.016" }],
    evidence: [{ label: "Paper I publisher record", url: "https://doi.org/10.1016/j.csbj.2025.09.017", verified: true }, { label: "Paper II publisher record", url: "https://doi.org/10.1016/j.csbj.2025.09.016", verified: true }, { label: "Paper II corrigendum", url: "https://doi.org/10.1016/j.csbj.2025.10.016", verified: true }]
  },
  {
    slug: "doctors-without-reservations", title: "Tribal health education proposal", shortDescription: "A proposed community-led clinical and public-health learning model with tribal nations.",
    category: ["Public Health", "Education"], status: "Proposal", yearStart: 2025, yearEnd: "Present", role: "Concept originator",
    problem: "The proposal explores a sustained clinical-learning rotation shaped by tribal sovereignty and community-defined priorities.",
    approach: ["Outlined a longitudinal rotation model guided by tribal communities.", "Centered tribal sovereignty and community-defined needs.", "Identified faculty guidance and tribal governance as prerequisites for implementation."],
    results: ["Developed an initial concept and educational rationale."],
    limitations: ["This is a proposal. No tribal partnership, community approval, or implemented rotation is established in the public record."], featured: true,
    evidence: [{ label: "HCOP essay", sourceFile: "HCOP Essay.pdf", verified: true }]
  },
  {
    slug: "ucsf-eureka", title: "Clinical research systems at UCSF Eureka", shortDescription: "Operational tools and protocols for remote and digital clinical studies.",
    category: ["Clinical Research", "Public Health"], status: "Completed research", yearStart: 2021, yearEnd: 2021, role: "Clinical research coordinator",
    problem: "Remote clinical studies require participant coordination, written operating procedures, and consistent study workflows.",
    approach: ["Translated study protocols and consent materials into participant-facing workflows with engineers.", "Authored and refined standard operating procedures.", "Coordinated cross-functional deployment work."],
    results: ["Completed approximately 960 hours from January through July 2021, translating protocols and consent materials into participant-facing workflows, writing training materials, and supporting usability."],
    limitations: ["Public case material focuses on workflow design and operations rather than study-specific participant data."], featured: true,
    evidence: [{ label: "Portfolio résumé", sourceFile: "ArjanSinghPuniani_2026.pdf", verified: true }]
  },
  {
    slug: "motorsport-neurotrauma-toolkit", title: "Mechanism-to-Medical Center", shortDescription: "An F1-focused incident explorer and annotated handoff demonstration, extending an independent pilot documentation toolkit.",
    category: ["Motorsport Medicine", "Education"], status: "Exploratory", yearStart: 2026, yearEnd: "Present", role: "Designer and technical writer",
    problem: "Concussion tools document symptoms and medical warning signs, while motorsport safety records document the crash and occupant-protection system. Those records often remain disconnected during the handoff from trackside response to medical care.",
    approach: ["Designed a four-domain intake structure covering crash mechanism, occupant protection, acute neurological observations, and initial disposition.", "Built a companion pilot disposition algorithm for four-wheeled racing, separating clinical decisions from Race Control authority.", "Mapped fields and terminology against cited concussion and motorsport-safety references while preserving local-protocol constraints.", "Revised crash and extrication criteria after review by physicians and safety professionals through the International Council of Motorsport Sciences."],
    results: ["Produced a Version 0.2 pilot intake card and disposition algorithm.", "External expert critique was requested and received through documented March 2026 correspondence.", "Revised crash and extrication criteria in response to physician and safety-professional review."],
    limitations: ["Pilot documentation framework with revisions following expert review; formal validation remains pending.", "Current scope is four-wheeled racing; motorcycle events require a separate governance and return-to-competition model.", "Operational adoption would require review by the responsible medical director, sanctioning body, venue, emergency medical services agency, and local protocol authority."], featured: true,
    evidence: [{ label: "Version 0.2 pilot documentation toolkit", sourceFile: "Mechanism to Medical Center Crash and Concussion Card.pdf", verified: true }, { label: "Version 0.2 pilot disposition algorithm", sourceFile: "Red Flag and Dispo Algorithm.pdf", verified: true }, { label: "March 2026 expert-review correspondence", sourceFile: "Trackside toolkit grassroots motorsports email chain.pdf", verified: true }]
  },
  {
    slug: "belmont-motorsport-systems", title: "Belmont motorsport systems", shortDescription: "Belmont Abbey College coursework: a 16-item risk register, mitigation plan, and proposed emergency and medical operations annex.",
    category: ["Motorsport Medicine", "Public Health"], status: "Academic systems study", yearStart: 2026, yearEnd: 2026, role: "Risk analyst and plan author",
    problem: "A major road-racing weekend combines high-energy crashes, heat exposure, hillside crowds, restricted competition areas, temporary systems, and limited emergency-access routes. A useful plan must coordinate those risks without obstructing Race Control or public-safety authority.",
    approach: ["Built and ranked a 16-item event risk register using consistent likelihood and impact criteria.", "Developed controls for heat illness, medical surge, high-energy crashes, fire, hazardous materials, severe weather, security threats, and technology failure.", "Assigned decision roles across Race Control, fire-rescue, medical leadership, security, operations, and public information.", "Defined recovery gates for track condition, containment, communications, medical coverage, responder access, security, and required records."],
    results: ["Produced an integrated academic portfolio consisting of a risk analysis, mitigation plan, and proposed emergency and medical operations annex.", "Converted a static risk matrix into triggers, decision ownership, communications requirements, and conditions for resuming operations."],
    limitations: ["Academic, role-based proposal developed through Belmont Abbey College coursework.", "The study was developed independently as coursework rather than as a venue or sanctioning-body commission.", "An operational version would need reconciliation with current venue plans, sanctioning-body procedures, hospital agreements, credentialing rules, radio assignments, and contact lists."], featured: true,
    evidence: [{ label: "Belmont Abbey College risk-analysis assignment", sourceFile: "Assignment_3_Analyzing_Risk_Sonoma_Raceway_Exceptional.pdf", verified: true }, { label: "Belmont Abbey College mitigation assignment", sourceFile: "ARJAN Assignment_4_Techniques_in_Mitigation_Sonoma_Raceway.pdf", verified: true }, { label: "Proposed emergency and medical operations annex", sourceFile: "Assignment_6_Emergency_Disaster_Planning_Sonoma_Raceway_Exceptional.pdf", verified: true }]
  },
  {
    slug: "vector-ekg-reasonos", title: "Vector EKG and ReasonOS", shortDescription: "An interactive ECG case that keeps measurements, calculations, alternate explanations, and revisions visible.",
    category: ["Software and Simulation", "Education"], status: "Tested educational prototype", yearStart: 2026, yearEnd: "Present", role: "Independent product designer and developer",
    problem: "Electrocardiogram teaching tools often show conclusions without preserving measurement provenance or the reasoning path.",
    approach: ["Separated a domain-independent event-sourced kernel from ECG-specific meaning.", "Built calibration, axis, corrected QT, lead-group, comparison, provenance, and evidence-ledger modules.", "Preserved accepted and rejected transformations for deterministic replay.", "Represented alternative candidate pathways without labeling them validated expert consensus."],
    results: ["Built an ECG prototype with interval, axis, and QTc calculations and a replayable record of accepted and rejected steps.", "The portfolio includes a smaller executable example. Archived v0.5.0 release records report 15 kernel, 8 ECG-plugin, and 27 integrated application tests passing on August 2, 2026."],
    limitations: ["Educational research software only. It is not a diagnostic medical device and has not been clinically validated.", "The archive reports no validated expert-trace corpus, educational-efficacy study, clinical-outcome evidence, or production multi-tenant security."], featured: true,
    links: [{ label: "Open the flagship case study", href: "/work/vector-ekg-reasonos" }, { label: "Replay an evidence change", href: "/work/vector-ekg-reasonos/demo" }],
    evidence: [{ label: "ReasonOS v0.5.0 source and release records", sourceFile: "EKG Vector.zip", verified: true }, { label: "Portfolio kernel tests and production build", sourceFile: "src/lib/reasonos; tests/reasonos-kernel.test.ts", verified: true }]
  }
];
export const categories = ["All", "Neurotechnology", "Clinical Research", "Public Health", "Education", "Motorsport Medicine", "Software and Simulation"] as const;
export const getProject = (slug: string) => projects.find((project) => project.slug === slug);
