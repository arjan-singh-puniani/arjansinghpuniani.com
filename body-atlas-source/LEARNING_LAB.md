# Essential-tremor lab: implementation and evaluation record

Iteration: November 30, 2026. Branch: `codex/atlas-learning-release-20261130`. Baseline: `5942e027` (remote main). Deployment and merge are not authorized for this iteration.

## Baseline and scope

The public export manifest still identifies source digest `ed0dabe0600c66f4da3b41ba4e4bb2664bff54d314893ddde095e4985af8b1e1`, snapshot November 1, 2026, 2,497 records and 53 cached original responses. Remote main also contains later unrelated portfolio changes. Local desktop work contains substantial unrelated edits; this isolated worktree does not change that checkout.

The existing product supports anatomy navigation, qualitative mechanism diagrams, bounded FDA application search, exact cached original/supplement verification, pair-specific notes, tab-scoped draft recovery, Markdown/native PDF export and a mailto inquiry draft. It has no verified independent learner outcomes, customer payments, clinical validation or physical-iPhone/Safari results. Counts and passed engineering checks do not establish those outcomes.

The previous temporary learning-lab worktree no longer contained source files or Git metadata. The retained branch pointed to the old baseline without commits for those changes. This implementation therefore preserves the latest committed product and reconstructs the scoped addition from the prior research notes, rechecking sources and behavior.

Before editing integrations: Atlas type check, 77 domain tests, 41 ingestion tests and the standalone build passed. All 36 targeted desktop/mobile browser baseline checks passed. Portfolio baseline: 313/314 tests passed; the unrelated `pit-crew.test.js` station-path test exceeded its existing 5-second timeout during concurrent builds. No pit-crew code or timeout configuration was changed. Final check results are recorded in `validation/learning/results.md`.

## Priority decisions

| Change | User problem / expected benefit | Scientific risk / implementation confidence | Cost | Acceptance criterion |
| --- | --- | --- | --- | --- |
| One complete essential-tremor learning task | Passive exploration does not test understanding of target, mechanism or evidence | High risk from false comparative claims; primary-source-backed scope, independent review pending | Approximately 1–2 founder-days including QA; estimate | Learner can investigate, answer application questions, inspect explanations and download the practice record |
| Licensed thalamus isolation and camera presets | A flat table cannot show depth within surrounding structures | No VIM segmentation or patient coordinate claim; reuse existing scene | Approximately half a day; estimate | Optional geometry loads only on request; keyboard controls work; 2D path remains usable after geometry/WebGL failure |
| Meaningful comparison and explicit handoff | Learning and professional workflows previously stopped at separate examples | Original IDs and source metadata shared; existing notes must survive | Approximately half a day; estimate | Handoff requires a click, keeps the existing question/pair notes and exports sources and limitations |
| Versioned source ledger and identity checker | A live URL can change, fail or return an error page with HTTP 200 | Source bytes do not adjudicate claims | Approximately half a day; estimate | Material claims/feedback resolve to dated sources; blocked/malformed/wrong-ID responses fail checks; pins are never silently replaced |
| Portfolio evidence case study | Attractive rendering alone does not explain scientific judgment | Avoid invented users, credentials or impact | Approximately two hours; estimate | Architecture, rejected claims, AI assistance and unmeasured outcomes are explicit |

These are effort estimates, not billed work or measured savings. No new account, subscription system, multi-tenancy, telemetry service, patient-data collection or generated device geometry was added.

## Architecture and files

- `lib/tremor-lab.ts`: shared original identifiers, claim registry, source-backed comparison dimensions, questions, deterministic scoring and Markdown generation.
- `lib/tremor-mechanisms.ts`: the existing two mechanism descriptors extracted without changing their content. The learning route can reuse them without bundling the full research catalogue. The shared Atlas registry still exposes the same descriptors.
- `public/learning/tremor-sources.json`: primary-source locations, dates, scope, recorded response checksums and retrieval times. Independent expert review remains pending.
- `scripts/check-learning-sources.mjs`: bounded source retrieval with identity/content checks (requires system curl and Poppler `pdftotext` for PDF identifiers). `--record` records the initial pins only; a ledger containing pins cannot be overwritten with that option. Default checks report changed bytes and never rewrite the historical record. Dynamic HTML/XML may change without a clinical change; every difference needs inspection.
- `app/learn/tremor/{page.tsx,TremorLab.tsx,tremor.css}`: static entry, optional 3D investigation, mechanism controls, formative practice, feedback, local record download and source ledger. No assessment answers are uploaded, persisted to an account or placed in handoff URLs. They are lost on refresh; the interface directs users to download before leaving.
- `components/AnatomyScene.tsx`: optional camera preset prop; callers without it retain their existing behavior. Existing geometry loading, isolation, materials and error boundary are reused.
- `components/TremorEvidence.tsx`: shared comparison table, source links and claim rendering. Original FDA decision panels and checksum verification remain separate.
- `app/pilot/BriefBuilder.tsx`: explicit learning-pair action and additional evidence table/Markdown only for exact originals P960009 and P150038. No automatic replacement on navigation. Existing question and pair-specific notes remain intact; restored source verification is still reset.
- `arjan-portfolio/next.config.ts`: explicit rewrite for the exported learning route. `scripts/export-static.mjs` continues to generate the existing portfolio integration with its source digest.
- `arjan-portfolio/src/components/AtlasResearchCaseStudy.tsx`: scoped case-study extension; unrelated project pages retain their template.

## Before and after: same task

**Before:** Load the Activa/ExAblate pair, read individual original decisions and anatomy relationships, record a finding/gap, export. A visitor must infer how the two mechanisms differ and cannot test their interpretation in a structured learning task.

**After:** Answer two baseline questions (or explicitly skip), isolate thalamus and inspect its depth from opposite views, switch between qualitative DBS/FUS mechanisms, compare five supported dimensions, distinguish original indication from later supplement and trial evidence, answer four application questions, read source-linked explanations, download a practice record, then explicitly load the same originals in the independent workbench. Existing research stays intact.

The baseline and final questions intentionally test related but different distinctions. Raw scores are formative observations, not a validated pre/post instrument, competence credential or measured learning gain. Distinct spatial-control clicks are recorded as interactions only; they do not prove comprehension. There are no fabricated participants or expert adjudicators.

## Scientific decisions and unresolved questions

The primary-source ledger separates original authorization, FDA summary, later supplement, original clinical study, registration and licensed reference anatomy. Material assertions include exact IDs, source locations and limitations in the interface and Markdown export.

1. **Geometry:** the HRA asset segments thalamus, not VIM. No dot, implant coordinate, electrode path or lesion volume is invented. The camera provides different oblique views without claiming validated anatomical axes. The 2D containment diagram communicates the same boundary limitation.
2. **Hardware:** original Activa lead/extension/generator relationships are distinct from its stimulation target. ExAblate treatment equipment is external. Existing component drawings remain explicitly qualitative, not manufacturer CAD or treatment simulations.
3. **Trial:** the selected randomized study compares ultrasound with sham. Its selected efficacy finding and reported sensory/gait harms are presented together, without claiming a head-to-head DBS result or complete benefit–risk synthesis. The trial registry and publication are the same underlying investigation.
4. **Chronology:** P150038/S037 concerns Parkinson’s disease and pallidothalamic tractotomy, not an essential-tremor VIM update. The original decisions do not certify current labeling or every later model. Complete contemporary labeling and safety applicability remain open checks.
5. **Review:** source retrieval checks identity/bytes. It is not independent clinical, anatomical or educational validation. A 90-day reminder is operational policy, not a clinical freshness standard.

### Independent source-review checklist

Reviewer name/qualification: __________ Date: __________ Source version: __________

For each claim ID (`dbs`, `fus`, `dbs-population`, `fus-population`, `trial`, `chronology`, `geometry`), record: correct / partly supported / unsupported / uncertain; exact locator; omitted qualifier; recommended correction; severity. Inspect every assessment answer and explanation against its references. Check original-vs-supplement scope and whether two references are actually independent evidence. Confirm no image implies VIM resolution or an implant path the asset lacks. Record disagreements rather than averaging them into “verified.”

**No reviewer results are filled in.** Before classroom or formal decision use, recruit an educator/neuroanatomist and a clinician or regulatory specialist for the relevant claims. Review availability is a real external dependency.

## Human usability protocol: ready to run, not yet run

Recruit one medical learner and one physician educator separately; do not coach or treat their responses as clinical validation. Obtain consent for observation. Use public information only; do not record patient details. Record role, prior familiarity and source version without publishing identifiable participant data.

Give this exact task: “Use BODY//ATLAS to explain how the original Activa and ExAblate mechanisms differ, what their anatomical reference can locate, and whether the selected trial tells you which is better. Show the sources for your answer and save the question the evidence leaves open.”

Observe up to 10 minutes. Capture: time to first meaningful distinction; unassisted completion; source openings and successful location of the supporting passage; substantive answer correctness; wrong inferences; navigation errors; assistance; whether the 3D isolation/opposite view changed their spatial explanation. Record failures and abandoned tasks. Use the 2D alternative on a second attempt without claiming a randomized modality comparison.

Score these five independent items 0 (unsupported/wrong), 1 (partly supported), 2 (correct and source-verified): hardware vs target; electrical vs thermal action; thalamus vs VIM resolution; sham vs DBS comparator; original vs S037 applicability. Ask: “Where would this fit in your study or teaching? What would you use instead? What made you doubt it?”

Provisional product gate (not a validated educational threshold): no dangerous inference, at least 8/10 on the rubric, sources located for two material assertions, and an exported open question without coaching. With two participants, report individual observations, not effect sizes or generalizable learning improvement. A failed item triggers a specific change and a repeated task with the limitation documented.

## R&D pilot hypothesis and buyer test

Keep pricing assumptions in these sales materials, not as hypothetical scenarios on the public site. See `COMMERCIAL_PLAN.md` for the existing scenarios, alternatives, acquisition plan and financial assumptions; its competitor observations are dated November 15 and need reconfirmation before issuing a proposal.

- **Buyer/end user:** a neurodevice R&D lead preparing an actual internal review. **Budget owner:** the director/founder or procurement approver they identify. Neither role has been verified for Cirtec.
- **Input:** one public-source question, two exact U.S. FDA applications, intended internal review, deadline, relevant model/indication, cutoff date and named approver. Decline regulatory strategy, patient-specific questions or work needing private data/security controls the product lacks.
- **Proposed fixed price:** $1,500 USD, unvalidated. Proposed terms $750 kickoff/$750 delivery only after written scope and invoice terms are agreed. No payment integration or live charge is enabled.
- **Deliverable:** one-page decision memo, editable comparison, dated/located source log, unresolved-evidence register, qualified reviewer spot check subject to confirmed availability, 30-minute handoff and one factual-correction round. Existing `DecisionMemo.tsx` is explicitly a sample, not commissioned client work.
- **Acceptance:** both exact applications addressed; each material assertion traced to a dated source/location; original/later scope separated; unsupported fields marked; agreed public question answered to its stated cutoff or explicitly left unresolved; reproducible editable export. Delivery dates require actual reviewer capacity and agreed scope.
- **Saved work hypothesis:** reduce source assembly/rechecking time for an imminent review. Measure the buyer’s current task time and the observed Atlas task time; do not infer savings from automated timing or price alone.

Five-minute independent buyer ask: “Pick two public device applications you need to compare for an upcoming review. Verify a claim that matters, record what remains unresolved, and export the worksheet. I’ll watch quietly.”

Pass: intended IDs, material source verified, honest gap recorded, useful export and a named review where it fits, without coaching. Then ask: “For your review on [date], should I send you and the budget owner a written $1,500 quote to close [specific gap]?” Do not send outreach or a proposal automatically. A quote request is intent, not revenue. Record a sale only when actual funds settle.

Use `validation/learning/commercial-ledger.json` as an empty template. Keep identifiable lead/customer records outside the public repository. Stages are inquiry, qualified, proposal issued, payment settled, delivered, repeat purchase. No stage is prefilled with fabricated activity. Paid-pilot feasibility, willingness to pay, reviewer availability and repeat demand remain unverified.

## Licenses, privacy and release

HRA brain v1.3: Kristen Browne and Heidi Schlehlein, CC BY 4.0, DOI `10.48539/HBM929.XKCL.339`. Existing original provenance/manifest retained. Display changes are centering, uniform scaling, rotation, material colors and visibility. No anatomical remodeling. Qualitative device SVGs are existing source-linked project illustrations; no new corporate logos, generated manufacturer geometry, images, fonts or dependencies were introduced. Study findings are paraphrased; the full paper/abstract is not republished.

The lab has no account, server submission or assessment telemetry. Workbench notes remain tab-scoped browser storage, with existing error/backup safeguards. Downloads are local. Opening an original source invokes that source’s own privacy policy in a new tab. Do not enter patient or confidential company information.

Release recommendation: preview for founder review after the documented engineering checks; do not merge/deploy this iteration. Independent review, observed usability, physical Safari testing and paid demand remain separate unfulfilled validation milestones. They are not grounds to invent results or hide source limitations.
