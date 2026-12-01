# Neurotrauma handoff redesign — 30 November 2026

Production build checked locally at http://127.0.0.1:3227 before publication.

- `npm run verify`: passed lint, TypeScript, 319 tests across 38 files, coverage execution and Next.js production build. Lint retains 40 existing warnings, zero errors. Initial verification hit an unchanged pit-crew animation test timeout; its 12 tests passed in isolation and the complete unmodified verification command then passed.
- Existing toolkit browser suite: Chromium 1440×1000, 1024×768, 768×1024, 390×844 and 320×740; WebKit 390×844. All 16 stage/direction combinations, keyboard/touch, all 18 source entries, seven rationale disclosures, canonical/OG/internal links, printing, no JavaScript, blocked images, blocked viewer/retry and zero automated WCAG A/AA violations.
- New exercise suite: same five Chromium viewports plus WebKit 390×844; all eight wording choices, source-only record, clipboard copy, reset, next-account focus/scroll, reduced motion, no-JavaScript worksheet and blocked-image operation. Zero automated WCAG A/AA violations in checked states. Unit tests additionally cover answer revision and denied clipboard access with selectable-text fallback.
- Screenshot review: opening, desktop workspace, mobile choices and print PDF were opened and inspected. Refinement reduced mobile opening/packet height, removed caption overlap, improved image resolution and citation/focus treatment. The print artifact is one A4 page.
- No dependency, external API, analytics or data collection added. Existing third-party model and raster provenance is retained; DM Sans reuses the site's SIL OFL assets.

The captures are genuine browser output of the production build, not mockups. Publication status and live captures are recorded in the pull request after deployment. Physical devices, clinical efficacy and admissions impact were not tested. Source decisions and the unperformed evaluation proposal are documented in `Documentation/Neurotrauma/`.
