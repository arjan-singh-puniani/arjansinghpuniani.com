# Modern Preventive Medicine

A public teaching route for undergraduate medical trainees. The first intervention covers incretin-based obesity pharmacotherapy. Two preview labs introduce nicotine reinforcement and pulmonary toxicology for a separate future intervention.

- [Curriculum, evidence audit, facilitator guide and faculty review](curriculum.md)
- [Pilot protocol, statistical analysis plan, ethics materials and publication preparation](research.md)
- [Verification and release gates](verification.md)

## Run locally

Use Node.js 22 and npm from the portfolio directory.

```sh
npm ci
npm run dev
```

Open [Modern Preventive Medicine locally](http://localhost:3000/modern-preventive-medicine). Production verification uses `npm run build` and `npm start`. Deploy through the portfolio’s existing Next.js/Vercel process after the normal review. The project adds no dependencies, environment variables, API routes or deploy configuration. The production site links to the laboratory from Research and includes its canonical URL in the sitemap after deployment.

## Architecture and data flow

| Location | Responsibility |
| --- | --- |
| `src/app/modern-preventive-medicine/page.tsx` | Route and canonical metadata |
| `Laboratory.tsx`, `Practice.tsx`, `Plates.tsx` in the route | Lab navigation, teaching interactions, SVG diagrams, cases and assessment |
| `medicine.module.css` in the route | Scoped laboratory styles |
| `src/lib/preventive-medicine/evidence.ts` | Machine-readable source and claim registry, figure links, trial observations, calculation definitions |
| `src/lib/preventive-medicine/curriculum.ts` | Outcomes, explanations, source keys and therapy comparison |
| `src/lib/preventive-medicine/cases.ts` | Fictional scenarios, decision branches, feedback and criteria |
| `src/lib/preventive-medicine/assessment.ts` | Blueprint, three forms, answer explanations and source keys |
| `tests/preventive-medicine.test.ts` | Content integrity and numerical checks |
| `tests/preventive-medicine.browser.mjs` | Browser, keyboard, accessibility and portfolio smoke checks |

Lab completion stores a list of laboratory identifiers on the learner’s browser under `modern-preventive-medicine:completed:v1`. A learner can reset the list. Cases and assessment answers live in React view state and reset when the learner changes case or form. The lab has no event instrumentation, submission endpoint, participant ID or research mode. The parent portfolio may record ordinary page visits when its production analytics is enabled. Public page traffic and public practice scores are outside the study dataset.

The supplied figures guided composition and content organization. The site draws original vector diagrams from cited teaching mechanisms, with a two-panel pathway comparison, a membrane-level signaling schematic, a forest plot, a brain/receptor inset and an airway/zone schematic. The supplied clinical example depicts oncology outcomes and its numbers were not transferred. The airway preview represents general respiratory zones without a deposition calculator or exposure controls. The platform screenshot establishes the five-lab order and thumbnail treatment.

## Maintaining evidence

For an update, review the publication or current label, record the check date and preserve source keys unless claims change. Update the supporting figure, explanation, case and assessment references together. Compare endpoint definitions, effect metric, population, comparator, follow-up, confidence interval and estimand before adding any trial. External links identify references and are resolved by the learner’s browser on request.

Track content changes through the repository. Tag the exact reviewed commit for a classroom release or a protocol amendment. Publish alongside the review record and versioned facilitator materials when appropriate.
