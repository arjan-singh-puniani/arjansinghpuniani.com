# Verification and release gates

Built against current portfolio main at `42709da8730a27fc743852b1282774e572f4017c` with the committed npm lockfile and Node.js 22. The new route reuses the site header, footer and deployment configuration. Only the Research entry and sitemap were edited outside the new lab, its content, tests and documents.

## Scientific verification

- Cross-checked the principal endpoints, reported study effects and population details against the primary [STEP 1](https://doi.org/10.1056/NEJMoa2032183), [STEP 4](https://doi.org/10.1001/jama.2021.3224), [STEP 5](https://doi.org/10.1038/s41591-022-02026-4), [SURMOUNT-1](https://doi.org/10.1056/NEJMoa2206038), [SURMOUNT-4](https://doi.org/10.1001/jama.2023.24945) and [SELECT](https://doi.org/10.1056/NEJMoa2307563) publications. The [FDA statistical review](https://www.accessdata.fda.gov/drugsatfda_docs/nda/2024/217806Orig1s000StatR.pdf#page=27) confirms the plotted 15 mg SURMOUNT-1 interval.
- Kept STEP 4 and SURMOUNT-4 anchored to randomization after their respective lead-ins. No inter-trial ranking or participant-level data were generated. SELECT uses the exact published event counts for its crude difference and the published hazard ratio for the event-time analysis.
- Checked the selected-access schematic against the [rodent tracing paper](https://doi.org/10.1172/JCI.INSIGHT.133429) and linked each pathway to its evidence type. The elimination curve uses approximate label half-lives and a normalized single-phase equation.
- Checked content references and U.S. drug information as of December 6, 2026. Product labels remain the source of truth for formulation-specific warnings, indications and instructions.

## Automated verification

- `npm test` passed all 336 tests across 42 files, including five new content integrity and numerical checks.
- `npm run typecheck` passed. The production build also completed its type verification and prerendered the route.
- `npm run lint` reported zero errors and 40 warnings in existing files. Focused ESLint exited successfully for the changed application and test files.
- `npm run build` passed on Next.js 15.5.28. The route bundle was approximately 25 kB with approximately 128 kB of first-load JavaScript as reported by Next.js.
- Chromium exercised the five lab selectors, pathway buttons, all six trial choices, the half-life slider, one complete case with an incorrect-decision branch, all three assessment forms and local progress persistence/reset. It also confirmed the first figure is prerendered with JavaScript disabled and watched for browser errors and non-GET requests.
- Chromium returned HTTP 200 on the homepage, About, Work, Research, Playground, ReasonOS, Body Atlas and the sitemap. Research links to the new route and the sitemap includes it.

To rerun the browser suite after building, start the portfolio on port 3167. Use the browser installed by Playwright.

```sh
npm start -- --hostname 127.0.0.1 --port 3167
node tests/preventive-medicine.browser.mjs
```

Set `PREVENTIVE_BROWSER_OUTPUT` to a writable directory to retain screenshots. Set `PREVENTIVE_BROWSER_URL` to use a different server. Run the second command in another terminal while the server is running.

## Rendered and accessibility checks

Inspected desktop and phone Chromium captures and the SELECT plot. Browser checks found no page overflow at 320, 390, 768 or 1440 CSS pixels. At 390 pixels the figure can enlarge within its own scrollable region. Keyboard coverage includes selecting a pathway and setting the half-life slider to its boundary. Axe returned zero violations in the scanned desktop, trial and phone content against the specified WCAG A/AA tags. The trial metric definition list was corrected during verification.

## Outstanding issues

- Independent endocrinology, pharmacology, education, accessibility and statistical review remain pending. The intervention and item bank have no established psychometric or educational effectiveness results.
- The two vaping laboratories are previews. The separate full intervention, vaping clinical cases, assessment and study design remain next-phase work.
- Scientific diagrams are conceptual. The source figure showing survival and a multivariate forest plot informed chart structure. The clinical lab uses aggregate trial effects and SELECT event proportions from the published obesity evidence.
- A formal literature search, local syllabus review, and school-level integration approvals remain pending. No Touro syllabus was available.
- Study-only forms, a matched comparator packet, a calibrated counseling rubric, and an approved data collection service must be completed with the institutional collaborators. Public answers and completion state are outside research.
- No full assistive technology matrix, device laboratory, or performance benchmark beyond the build and browser checks was completed. Scope future verification to the institution’s access needs.
- No production deployment, recruitment, enrollment or data collection occurred. Obtain institutional authorization before research use.
