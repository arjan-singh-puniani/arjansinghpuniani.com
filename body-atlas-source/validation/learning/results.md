# Verification evidence - November 30, 2026

See [implementation, scientific decisions and human protocols](../../LEARNING_LAB.md). This is an automated engineering rehearsal, not observed learner/customer behavior or independent clinical adjudication. JSON timestamps are UTC; the work occurred November 30 in America/Los_Angeles.

## Baseline

- Base commit: `5942e027`. Existing public export digest: `ed0dabe0600c66f4da3b41ba4e4bb2664bff54d314893ddde095e4985af8b1e1`. Collection: 2,497 records; independent review packet currently 109 assertions. Portfolio copy corrected from the old 108 count.
- `npm run verify` in `body-atlas-source`: type check, 77 domain tests, 41 ingestion tests and build passed before integration changes.
- Targeted browser baseline: 36/36 desktop and emulated-phone checks passed.
- Portfolio default test run: 313/314 passed; an unrelated pit-crew station-path test exceeded the existing five-second timeout. During concurrent builds, a subsequent run also timed out on two unchanged WFDB calibration checks. No affected assertions, fixtures or simulator behavior were changed. With `npm test -- --maxWorkers=1 --testTimeout=30000`, all 314 tests passed. The larger budget is a local execution flag, not a changed repository timeout.

## Implemented source and build checks

- `npm run typecheck`, `npm test`, `npm run test:ingestion`, `npm run build`: Atlas types, 82 domain tests (five new learning/traceability checks), 41 ingestion tests and standalone build passed.
- `node scripts/check-learning-sources.mjs --record`: eight initial primary-source responses retrieved with identifiers/content checked and SHA-256 recorded. `node scripts/check-learning-sources.mjs`: all eight unchanged on recheck, including PDF identifiers extracted with Poppler. Initial default curl requests received FDA errors; a browser-compatible user agent succeeded, without disabling TLS verification. Original pins remain intact.
- `node scripts/check-learning-sources.mjs --self-test`: blocked, malformed and wrong-ID bodies rejected. Existing ingestion tests separately cover provider outages, schema drift, malformed IDs and snapshot preservation.
- `node scripts/export-static.mjs ../arjan-portfolio/public/atlas`, `node scripts/check-export.mjs --self-test`, `node scripts/check-export.mjs`: successful export and digest/share-card checks. The new ledger participates in the digest and its exported bytes must match. One development export correctly rejected source changes made during its build; the frozen-source rerun passed.
- Portfolio `npm run typecheck`, changed-file ESLint and `npm run build`: passed. The compatible Next.js 15.5.29 patch resolves the production audit findings observed on 15.5.28. `npm audit --omit=dev`: zero known advisories at the check time. Development-tool dependencies still have 22 pre-existing advisories; no forced major upgrades were applied. This is not a penetration test.

Official patch references: [SVG image optimization](https://github.com/vercel/next.js/security/advisories/GHSA-7qx7-33qx-rqx2), [Edge response headers](https://github.com/vercel/next.js/security/advisories/GHSA-f3mh-rxg3-f5g2), [forwarded responses](https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385).

## Browser, design and export review

Command scope:

```sh
ATLAS_BROWSER_PREVIEW=http://127.0.0.1:3275 ATLAS_BROWSER_BASE_PATH=/atlas \
npx playwright test tests/browser/learning.spec.ts tests/browser/pilot.spec.ts \
  tests/browser/worksheet.spec.ts tests/browser/workflow.spec.ts \
  --grep 'learning.spec.ts|pilot.spec.ts|worksheet.spec.ts|default intervention map|implant map selects|selected intervention focuses|device illustration stays|Neuralink connects regional'
```

The first production rehearsal passed 46/48 checks. The new matrix appeared before original-record panels and pushed lazy-loaded applicant logos outside the existing task's viewport. Source-first order was restored, with an explicit comparison jump. The assertions were retained. The final rerun outcome is recorded below.

The fresh Impeccable UI review returned **fix**, identifying small inherited table typography, an offscreen phone column without an affordance, and dark table fills in print. The correction explicitly sets readable table typography, displays labeled device answers together on narrow screens, and uses a light print palette. The same review captures and printed output are regenerated for the fix verdict. This AI UI review is not independent clinical or educational review.

Final browser outcome: **48/48 integrated checks passed** across desktop and emulated phone, with visual baselines checked rather than regenerated. **14/14 affected standalone checks passed**. After the last reading-size correction, **4/4 additional standalone typography, assessment/export and handoff checks passed**, including 16px mobile answers, preserved drafts, native anchor focus and explicit light print-cell colors. The final print-only deduplication and page break were then verified by the integrated capture/export runner.

Final static export digest: `196d397fa80c516a2ca3910648e00f771be901c3ab3b43b4523e812522296356`. The [capture receipt](capture-result.json) matches this digest. The public production export remains unchanged.

The finish review's verdict scored all three listed fixes **resolved**, with no fix-introduced regression observed in the supplied evidence. Its disposition was **ship**, at the scope of those UI fixes. Browser tests were run by the implementation workflow, not independently by the reviewer; no scientific or learner validation is implied.

Captures: desktop 1440x1000, emulated phone 390x664, narrow touch viewport 320x740. Screenshots wait for actual geometry/image load. This does not establish physical iPhone/Safari behavior. The browser task includes keyboard and reduced-motion operation, axe checks, wrong-answer explanations, skip-baseline records, geometry/WebGL failure, successful geometry retry, offline assessment/download, blocked download preservation, protected research drafts and a source-aware handoff.

The integration rehearsal also checks the portfolio home, work index, BODY//ATLAS case study, SeizeFreeze case study, public validation JSON and contour route. Original FDA originals in the exported sample are verified from exact cached records. Source links preserve the workspace in a new tab. Inquiry checks prepare an unsent email draft and assert that no request sends its contents. No inbox delivery, live email or payment is exercised.

PDF outcome: **four pages rendered and visually inspected**, with readable light comparison cells and no orphaned comparison header. Text bounding-box checks found zero out-of-page words; both exact original-verification states, original/supplement IDs and dates remain present. Duplicate archive excerpts are suppressed only in this comparison's print view; the original statement, status, SHA and archive links remain. See [PDF checks](pdf-check.json), [editable worksheet](tremor-worksheet.md) and `tremor-worksheet.pdf`. The sample is explicitly an automated public-source rehearsal, not a paid client deliverable or observed buyer output. The PDF is not PDF/UA-certified. Markdown includes question, notes, dated decisions, source locations, archive verification, checksums, the comparison, trial scope and source ledger. The practice JSON separately retains first responses, supported-answer explanations and versioned source metadata.

## Performance observation

Reproduce with `ATLAS_BROWSER_PREVIEW=http://127.0.0.1:3274 node scripts/measure-learning.mjs validation/learning/performance-after.json`.

[Before](performance-before.json) and [after](performance-after.json) use the same browser version and 1440x1000 production-page task. Initial decoded JavaScript dropped from 4,628,167 bytes to approximately 0.5 MB after extracting the two shared mechanism descriptors from the catalogue-dependent registry. Initial anatomy requests remain zero. The script enforces a 1 MB decoded entry-script budget and explicit optional-model loading.

These are one-run local observations, not a controlled speed study, p95 latency, mobile cellular benchmark or proof of saved researcher time. First paint and interaction times vary with host load. V8 heap is not GPU memory. Do not use the byte reduction to claim an equivalent improvement in human task completion.

## Validation and release status

- Scientific sources and limitations: encoded and traceable; independent specialist review pending.
- Learner/educator observation: protocol ready; no actual participants measured.
- R&D buyer validation: five-minute task, acceptance rubric and private $1,500 hypothesis ready; no verified buyer acceptance or settled payment.
- Real-world accessibility: automated axe/keyboard coverage only; no VoiceOver session or physical Safari test.
- Full-catalog scientific accuracy, exhaustive safety/current-label review and the entire repository browser suite are outside this focused rehearsal.
- Recommendation: reviewable draft and local preview. No production deployment, merge, outreach or live payments in this iteration.
