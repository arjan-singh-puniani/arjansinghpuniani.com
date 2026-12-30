# APEX release review • 30 December 2026

**Draft, release gate open.** This is an implementation review by the author. Independent acceptance, physical mobile coverage and authenticated remote testing are outstanding. The checks below do not certify the entire product.

[Original opening](before/show.jpg) · [New opening](embedded/1440.jpg) · [Phone](embedded/390.jpg) · [Landscape](embedded/844.jpg) · [Brakes](after/desktop-brake.jpg) · [Cockpit](after/desktop-chapter7.jpg) · [Pit operation](after/04-pit-service.png) · [Architecture, equations and rollback](../../../docs/apex.md)

## Evidence and method

- Node 22.23.2, Next 15.5.29 production build succeeded with 41 static pages. npm test passed 516 tests in 66 files, including 100 lab tests in 10 files. Targeted ESLint and [asset checks](assets.txt) passed. No new runtime packages.
- [Baseline](baseline.md) and [pre-edit screenshots](before/). [Revised captures](after/) and [embedded route](embedded/). Visual review prompted changes to wing margins, clipped lettering, brake geometry, halo attachments, wheel load arrows, landscape sizing and the blank slow-motion rate. The latter was a string mismatch between .35 and 0.35. The existing film test now checks its displayed value. The stacked stop HUD has its own clock regression test.
- macOS Apple M2, Chrome 159.0.8154.113 headless, ANGLE Metal, loopback Next production server, no CPU or network throttling, fresh browser context per profile, DPR 1. APEX standalone page. The narrow profile emulates touch and viewport dimensions on the same M2 GPU. The browser test exercises keyboard entry, cameras, quality, exploded view, brakes, controls, all chapters, archive, workers, failed modules, blocked GLB and disabled WebGL. A separate embedded check verified picking and replay time within 5 ms at widths 1440, 390, 320 and 844, and an unsecured-wheel handoff. See tools/pit-stop/apex-integration.mjs.
- [First run](first-run.json), [reference](after/report.json), [repeat](regression.json). The repeat compares 27 JPEGs at 256 × 160 against the reference, threshold 5 mean absolute RGB levels out of 255. Maximum observed 0.106. These catch broad shifts and blank scenes, not small defects. Reference and repeat share the same machine. Manual inspection included the large opening, side, brake, aero, mechanics, cockpit, service, telemetry, strategy and embedded layouts.
- [Film](film.json) covers camera changes, wheel pivots, source time, clock, gun delay, blocked and safe exits, context fallback and reduced motion. [Garage](garage.json) covers manual challenge, keyboard, inspection and GPU reuse. [Pit wall](pit-wall.json) covers held-out evidence, paired sweeps, export guard, missing data and retry. The first Python static-server garage run reset two module requests. Repeating on the Next build passed. No changes to production.

| Repeat profile | LCP candidate | CLS | Maximum observed event | First ready frame | Opening rAF |
|---|---:|---:|---:|---:|---:|
| 1280 × 820 | 104 ms | 0.00872 | 48 ms | 334 ms | 58.7 Hz |
| 390 × 844 | 96 ms | 0.00042 | 40 ms | 410 ms | 58.7 Hz |

PerformanceObserver recorded LCP, layout shifts without recent input and interaction events above the browser threshold. First ready frame is an application readiness marker. The 1.5 s animation-frame cadence is a proxy. Film chase separately achieved 60.1 FPS over 3.01 seconds. The first desktop run recorded a 240 ms event. Later runs were below 200 ms but cannot establish field INP. Budgets remain 2.5 s LCP, 0.1 CLS, 200 ms INP, 60 FPS capable desktop, 30 FPS mobile. Measure real network cold starts and sustained frame rate on physical devices before declaring success.

## Acceptance assessment

Scores are provisional out of ten. Every row requires independent sign-off.

| Category | Score | Evidence and outstanding work |
|---|---:|---|
| Geometry | 7 | 140,380 triangles, 107 meshes, multi-element wings, fixed brakes and independent wheels. Refine rear packaging, suspension joints, cooling passages and tire detail. |
| Materials | 7 | Clearcoat, embedded twill and rubber normals, distinct machined parts. No wear validation or material reference measurements. |
| Lighting | 7 | Filtered HDR studio, contact shading, moving highlights. Static floor occlusion can persist under removed parts. |
| Environment | 6 | Quiet studio foregrounds the car. Existing crew, pit architecture and spectators still look schematic. |
| Cinematography | 7 | Interruptible reveal, seven views, replay cameras. Check clipping across extreme orbit and zoom combinations. |
| Animation | 6 | Event guards, pivot tests, synchronized clock and input replay. Improve hand/tool contacts, instant exploded offsets and simplified rig motion. |
| Interface | 7 | Chapter controls, focus, single opening action. Advanced workspaces retain older dense layouts and separate navigation. |
| Storytelling | 7 | Guided progression and lap-to-load connection. Further continuity needed between legacy and new views. |
| Science | 7 | Testable force, moment, heat, load transfer and pace models. Illustrative aero, independent steering, simplified linkage and external head loading lack experimental validation. No CFD or tissue model. |
| Data | 8 | Local archives, raw requests, transformation notes, held-out errors, no pressure synthesis. Review archival usage rights, historical citations and extrapolation before release. |
| Performance | 6 | Local results above. Physical devices, WAN, field percentiles, sustained thermal behavior and graphics tiers need measurement. |
| Mobile | 6 | Four embedded sizes, touch picking, narrow and landscape screenshots. No hardware phone or Safari device run. |
| Accessibility | 7 | 18 axe scans on the new interface returned no violations for the selected tags. Native controls, visible focus, reduced motion and keyboard tests. Screen-reader, zoom, manual contrast, alternative canvas content and complete WCAG 2.2 AA review remain. |
| Reliability | 7 | Injected asset, archive, dependency and graphics failures. Test actual context restoration, poor networks, protected remote deployment and long sessions. Offline use requires the local example files. |

Do not merge solely on these results. Separate review should include hardware testing, animated interaction inspection, model assumptions and scientific sources. Deployment and rollback steps are in the engineering guide.
