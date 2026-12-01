# Motorcycle-centered release — 30 November 2026

The motorcycle now leads the portfolio page. The prior wording quiz and its unused code/tests are removed. The same local application runs full screen and in a bounded same-origin iframe.

## Checks

- Lint and TypeScript passed; lint retains 40 existing warnings outside the changed files and zero errors. Targeted ESLint for the final static motorcycle code and integration test passed with no warnings/errors.
- All 318 tests across 38 files passed with coverage using `npm run test:coverage -- --maxWorkers=1` after build/browser workloads stopped. The default verify attempt and an earlier serial run concurrent with the build hit the unchanged pit-crew animation test's 5-second timeout; it passed in isolation with coverage, then the complete serial suite passed without changing assertions or timeouts. Logs retain both the initial failure and final success.
- `npm run build` passed; this route is 13.2 kB / 125 kB first-load JS. The existing local model package is unchanged, about 11.3 MB; its 12 manifest-listed asset hashes match provenance.json. No dependency or hosted model service was added.
- Embedded hardware Chrome: 1440×1000, 1024×768, 390×844 and 320×740. Actual vertices and held fork geometry are checked, connected-wheel motion is compared with the fork attachment level, engine geometry remains unchanged, and contact markers follow a released assembly. Capture freezes renderer output and source/time; later changes block copy/print until recapture; rider text remains independent. Clipboard success and denial fallback, frame-message source checks, native keyboard/touch controls and zero automated WCAG A/AA violations were checked.
- Embedded WebKit 390×844: real model rendering, touch front-contact/capture, fictional rider report, reduced motion and no horizontal overflow passed.
- Standalone mechanism suite: hardware Chrome at the same four sizes plus WebKit 390×844. Pointer/touch deformation, parent/child connections, release and settling, cancellation, exact vertex/normal/hierarchy reset, 15 assemblies, 83 surfaces and 179,747 triangles passed. No-JavaScript, blocked-model and disabled-WebGL static fallbacks passed. Zero automated WCAG A/AA violations in checked states.
- Retained F1 reference suite: five Chromium viewports (including 768×1024), WebKit 390×844, all 16 stage/direction combinations, 19 source entries, seven worksheet rationale fields, canonical/OG/internal links, no-JavaScript/image/viewer fallbacks and one-page A4 M01 printing passed. This reference suite blocks motorcycle model requests; the real renderer is checked by the separate suites above.
- The captured motorcycle handoff PDF is one A4 page. Actual browser images and the rendered PDF were opened and reviewed. Refinements removed text from over the mobile object, brought capture forward, fixed dark print margins and corrected the source's material-name grouping error.

## Limits

These tests verify code and communication behavior, not physical mechanics, diagnostic performance, educational benefit or clinical adoption. Held regions and response amplitudes are authored; there is no calibrated impact, fracture, rider loading or recovery model. The optional rider report is explicit fiction. Physical devices were not tested. Model credit, adaptation notes and source links remain in the app and printed artifact. Production verification and fresh live captures follow the PR deployment.
