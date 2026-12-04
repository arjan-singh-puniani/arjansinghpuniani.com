# Weighted-pull correction — 1 December 2026

The user rejected the previous pull interaction as hollow and weightless. The release was held before merge. This iteration replaces prescribed translation/throw/landing poses with cannon-es0.20.0 rigid-body motion: authored relative masses, weighted proxy centres of mass and aggregate bounding-box inertia, force applied at the grabbed point, gravity, friction and proxy collisions against the stand, floor, fixed bike and free assemblies. An explicit stand explains the chassis anchor. Deformation remains a separate authored visual field. There is no measured Honda mass, breakaway load, crash calibration, rider model or clinical prediction.

## Verification

Exact locked dependencies (Next15.5.28). Lint0errors40pre-existingwarnings; types and production build pass.324tests39files pass with coverage serially. Eight new solver tests cover heavy/light grab response, gravity independent of mass, off-centre torque, friction, body contacts, COM origin, timestep parity, reduced-motion settling and finite state/reset. Two obsolete tests and the old scripted-motion helpers were removed.

Four production browser suites passed. Hardware Chrome1440×1000,1024×768,390×844,320×740 and embedded/fullscreen WebKit390 exercise actual geometry, connected parts, gestures, pointer cancellation, exact reset, source capture, comparison, stale-copy/print blocking, independent rider text, source-window validation, clipboard fallback, one-page A4 print and graphics/noJS fallback. Retained F1 reference adds768×1024 and separately blocks the motorcycle to avoid duplicate GPU work. Zero automated WCAG A/AA violations in checked states.

The dedicated weighted-grab test records native mouse1440×1000 and touch390×844. It verifies actual source surfaces, nonzero point-to-pointer lag, off-centre rotation of the compound fork/wheel/control assembly, preserved child connections, finite state and final zero linear/angular velocity/sleep. The JSON's mass12.2 is explicitly an authored relative factor, not kilograms; lag is uncalibrated scene distance. These numbers are test traces, not real motorcycle measurements. Video is reproducible with tests/motorcycle-weight.browser.mjs and was inspected through sampled native frames; live artifacts accompany the final release.

Final motion labels and stand were recaptured after their refinement. Captured one-page PDF was rendered and opened. Fresh independent review is recorded alongside this evidence. The earlier visual-only ship verdict is explicitly superseded. The automated design detector remains unavailable; direct screenshot/code review and axe cover this scope.

## Dependency and boundaries

No existing app rigid-body engine could provide inertia/contact. One local MIT-licensed cannon-es0.20.0 module is vendored from the official npm package:346,256bytes/74,553gzip. Original LICENSE and source/SHA256 ledger are shipped. No npm dependency-tree change, external runtime API, tracking or patient-data entry/storage/transmission. All12 model asset hashes remain unchanged; artist credit/license remain intact.

Not verified: real device hardware, actual Honda mass/inertia/material data, real extraction paths, crash or medical validity, clinical outcomes or admissions impact. Relative masses, collider proxies and the fixed inspection stand are stated in the interface and MODEL.md.
