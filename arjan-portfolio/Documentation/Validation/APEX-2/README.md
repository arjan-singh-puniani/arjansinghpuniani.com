# APEX inspection audit • 30 December 2026

**Draft. Release gate open.** Production baseline e25b0560. The revision is on feat/apex-cutaway in [PR 221](https://github.com/arjan-singh-puniani/arjansinghpuniani.com/pull/221). The [hosted preview](https://arjansinghpuniani-com-git-feat-apex-cutaway-arjan3.vercel.app/playground/pit-stop) returned a Vercel login to the automated client. The connected Chrome profile blocked navigation. Interactive checks below ran locally against the production build. Production was left unchanged.

[Live desktop](before/embedded-desktop.jpg) · [Revised desktop](embedded/1440.jpg) · [Live phone](before/embedded-phone.jpg) · [Revised phone](embedded/390.jpg) · [320 px](embedded/320.jpg) · [Landscape](embedded/844.jpg) · [Old exploded view](before/desktop-open.jpg) · [Teardown](embedded/1440-teardown.jpg) · [Powertrain](embedded/1440-powertrain.jpg) · [Earlier crew](before/service.png) · [Revised crew](after/service.png) · [Service film](after/04-pit-service.png)

## What changed after inspection

The live experience detached wheels and hid panels. [Teardown](https://github.com/elvarofficial/teardown) informed the use of a light technical drawing surface and continuous assembly control. All APEX geometry and controls are original to this project. No code, models or artwork were imported from the reference. Graphite remains in the chapters. The lead image in production filled relatively little of the phone screen. The revised camera uses a steeper portrait angle. Moving the second navigation bar below the frame freed 44 px. The first new desktop capture overprinted the wing with the title. The first 320 px capture showed the slider on top of the car. The revised views separate those elements. Front and rear checks prompted wider framing, transmission mounts, wing links and an intake fairing. Rear cover and transaxle meet approximately. The exposed internals show packaging, without a functional engine simulation.

[Asset validation](assets.txt) · [Provenance](../../../public/pit-stop-lab/assets/provenance.json) · [Architecture, model limits, deployment and rollback](../../../docs/apex.md) · [Earlier audit](../APEX/README.md)

## Performance

Apple M2, macOS, Chrome 159.0.8154.113 headless, ANGLE Metal. Fresh contexts, disabled network cache, one desktop sample at 1440 × 860 DPR 1, three phone samples at 390 × 844 DPR 3, touch emulation, 4× CPU slowdown, 80 ms latency, 10 Mbps down and 4 Mbps up. Standalone apex.html. Matched loopback snapshots use precompressed Node gzip. For each revision launch tools/pit-stop/bench-server.mjs with that revision's public directory and a port. Set PIT_STOP_URL to its loopback origin and APEX_OUT to a fresh output directory, then run tools/pit-stop/bench-apex.mjs with Node 22. The baseline archive came from git archive e25b0560 public/pit-stop-lab under arjan-portfolio.

| Run | Ready ms | LCP ms | CLS | rAF Hz | Slowest event ms | Resource bytes |
|---|---:|---:|---:|---:|---:|---:|
| [Live phone](before/bench.json) | 3810 | 700 | 0 | 56.7 | 80 | 3064691 |
| [Matched baseline phone](before/matched.json) | 3719 | 468 | 0 | 56.7 | 80 | 3279400 |
| [Intermediate phone](intermediate.json) | 2385 | 520 | 0 | 53.4 | 128 | 2593867 |
| [Final phone](after/matched.json) | 2373 | 492 | 0 | 54.7 | 88 | 2618547 |
| Matched baseline desktop | 214 | 128 | 0 | 58.7 | 64 | 3279400 |
| Final desktop | 526 | 328 | 0 | 56.7 | 64 | 2618547 |

Phone medians except maximum event duration. Resource Timing excludes the document. Ready marks the first animation callback after body.ready. The 1.5 s rAF sample includes idle frames. LCP measures the poster candidate. Event Timing covers entry and explosion. Neither event duration nor rAF establishes field INP or GPU throughput. Matched mobile readiness improved 36%, bytes fell 20%, poster time rose 24 ms and cadence fell 2 Hz. Desktop readiness regressed in the single final sample. The intermediate desktop took 190 ms and the separate local Next repeat took 244 ms. No desktop speedup claim. A concurrent intermediate desktop run saw a 264 ms event. Budgets remain LCP <2500 ms, CLS ≤0.1, INP ≤200 ms, 60 FPS capable desktop and stable 30 FPS mobile. Real phones, thermal throttling, field percentiles and sustained mobile pit rendering remain unmeasured.

## Verification

- Production build, targeted ESLint, GLB checks and 519 tests across 67 files. New unit checks cover mirrored travel, delayed brake movement, absolute seeking, guide visibility and indexed geometry.
- [Capture](capture.json) and [regression](regression.json) cover opening, component inspection, cameras, quality, eight chapters, worker export, injected archive, module, GLB and WebGL failures. All 27 repeat images passed with maximum mean absolute difference 0.709 of 255 at 256 × 160, threshold 5. Same-host comparison can miss small defects. Full-size review included the opening, wings, side, teardown, crew, phone and landscape. Automated axe checks reported no violations across 18 chapter and opening scans for the selected WCAG A/AA tags.
- apex-integration.mjs passed touch or mouse picking and replay handoff within 5 ms at 1440, 390, 320 and 844 px, plus the unsecured-wheel hold. teardown-qa.mjs passed keyboard scrubbing, exact closed-view pixel restoration, selection, isolation and reset under reduced motion at 1440, 390 and 320 px. Reduced motion originally lost separation on entry. The repeated check retains it.
- [Previous crew](before/crew-report.json) and [new crew](after/crew-report.json) used the same local timeline and cylinder approximation. The previous code was captured locally after the first wheel revision. Over 2592 outgoing grip samples the maximum hand-center distance outside the surrogate fell from 67.4 to 8.0 mm. The threshold changed from 75 to 12 mm. 14505 contact samples showed no planted-foot drift above tolerance. The proxy cannot measure finger contact or validate incoming grips. [Film](film.json) passed 34 checks including delay, blocked release, timing, wheel alignment and pause. Chase measured 60.1 FPS.

## Author assessment out of ten

No independent sign-off. Baseline scores reflect the live inspection and the preceding release evidence. Unchanged scientific and archival claims still need independent review.

| Category | Live → draft | Evidence and open work |
|---|---|---|
| Geometry | 6 → 7 | 173484 triangles, 127 meshes, new aero rims, structural mounts and removable assemblies. Simplified steering, solid suspension rods, schematic internals. |
| Materials | 6 → 7 | Clearcoat, magnesium-style dishes, rubber normals and distinct exhaust metal. Rubber and suits remain too uniform. |
| Lighting | 6 → 7 | HDR reflections, rim separation and tire-following floor occlusion. Fixed lighting angles, hard shadows, approximate floor. |
| Environment | 6 → 6 | The drafting grid gives scale. The pit facility still has flat walls and limited equipment detail. |
| Cinematography | 6 → 7 | Better phone silhouette and wing margins. Extreme manual zoom and orbit can clip. |
| Animation | 5 → 6 | Reversible staggered separation, shoulder tracking and grip tests. Stylized segmented crew, limited wrist and hand articulation, no validated jack grip. |
| Interface | 6 → 7 | Scrubber and projected component controls. Labels can cover adjacent parts. Advanced screens retain a separate navigation scheme. |
| Storytelling | 7 → 7 | Direct path from vehicle to internal packaging. Transition into the older film and engineering tools remains abrupt. |
| Science | 7 → 7 | Existing models and limitations preserved. Schematic packaging and separation distances have no measured validation. |
| Data | 8 → 8 | No changes to telemetry or strategy inputs. Further rights and claim-by-claim review remain. |
| Performance | 6 → 7 | Matched mobile load gains. Desktop variability, sustained device frame rates and field INP remain open. |
| Mobile | 6 → 7 | Four embedded layouts and tapped picking. Landscape car still small. Physical iOS and Android remain unverified. |
| Accessibility | 7 → 7 | Native slider, keyboard, reduced motion and axe. Manual screen reader, magnification and full contrast audit remain. |
| Reliability | 7 → 7 | Asset failures, blocked release and deterministic seeking tested. Hosted interaction, long sessions and real context restoration remain open. |

Before approval, review the protected deployment with an authorized session and repeat on physical devices. For rollback before merge, close the draft. After an approved deployment, restore the last known-good Vercel deployment and revert the reviewed merge. The baseline for this revision is e25b0560.
