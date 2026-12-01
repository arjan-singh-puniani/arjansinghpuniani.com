# Club frame-pacing investigation · November 30, 2026

Baseline: `653d993c`. Branch: `fix/rally-house-club-frame-pacing-20261130`.
**Local candidate only. Production is unchanged. The user's remaining stutter is not verified as resolved.**

## What the user reported

The first primitive-batching candidate was still choppy. The user clarified that both camera and characters stuttered. A later experimental build felt somewhat better, but remained choppy. The user subsequently confirmed **Chrome with Adaptive visuals**. Their exact device and browser tab have not been instrumented directly.

## Retained changes

1. Compatible opaque primitive meshes share instanced draw calls. Transparent objects retain their sorted order; custom geometry and character skins retain their original draw paths. Instance matrices upload once per pass. The initial matched scene drops from 843 to 577 visible draws, preserving all 511,209 triangles and 1,116 shadow casters.
2. The stationary lamp reuses exact depth for immutable world architecture. The renderer redraws skins, moving props, Build placements and camera-dependent cutaway copies over the restored depth every frame. Changing the lamp projection, caster list or registered static geometry invalidates the cache. Sunlight remains fully dynamic. Cost: one additional 1024×1024 depth target and a depth blit per lamp pass. If this optional allocation is unavailable, the renderer keeps all original shadows and redraws the lamp normally.
3. Opaque textured surfaces skip a redundant opacity fetch in the shadow shader. Hair and other alpha-cutout surfaces still sample their opacity.
4. Adaptive resolution responds above 20 ms average instead of 26 ms, and also when at least four of the last 60 frames exceed 25 ms. An average near 18 ms can still contain regular dropped refreshes. Recovery requires six windows averaging below 18 ms with at most one missed refresh each. Full-detail preference and the .64–1.0 scale bounds remain. The tradeoff is earlier pixel-resolution reduction under load.

Simulation steps, input timing, shot controls, ball physics, poses, gait, replay reconstruction and audio are unchanged.

## Measurements

The Mac had other active applications. Browser runs were sequential; these measurements do not establish physical-iPhone performance or isolate all system/thermal effects.

| Comparison | Before | After | Interpretation |
| --- | --- | --- | --- |
| Initial Chromium render submission | 18.06 ms mean | 3.79 ms mean | Primitive batching substantially reduced submission work in this run. |
| Initial whole-club Chromium frame interval | 22.04 ms mean | 18.35 ms mean | Separate runs; p95 remained 33.3 ms. User still reported choppiness. |
| Initial whole-club WebKit frame interval | 19.46 ms mean | 20.02 ms mean | No demonstrated improvement. |
| Stationary-lamp cache, alternating frozen-scene WebKit render cost | 7.93 ms mean / 16 ms p95 | 6.95 ms mean / 13 ms p95 | Lower isolated rendering cost; not a full-game FPS result. |
| Lamp-cache full Retina WebKit A/B, fixed scale 1 | 28.41 ms mean / 40 ms p95 | 28.97 ms mean / 37 ms p95 | Mixed result. No sustained-smoothness claim is justified. |

The lamp-cache A/B retained 577 visible draws, 511,209 triangles and 1,116 shadow casters with zero GL/browser errors. Its matched WebKit images differ at 422 of 722,400 pixels, maximum channel delta 14; small rasterization differences remain. No geometry was removed.

An empty WebKit page measured 16.67 ms mean / 18 ms p95, with no intervals over 25 ms among 1,200 samples. Therefore game rendering remains a relevant source of the observed stalls; browser scheduling alone does not explain them.

## Chrome follow-up after the user confirmed Adaptive mode

The earlier `final-adaptive-*` reports predate the missed-refresh policy correction: Chromium measured 24.15 ms mean / 33.4 ms p95; WebKit measured 25.03 ms mean / 42 ms p95. Both had zero GL/page errors. These establish an unresolved problem, not a completed fix.

A separate installed-Google-Chrome run (1728×1000, DPR 2, headless, ANGLE Metal on Apple M2) measured 18.41 ms mean / 33.3 ms p95, while Adaptive stayed near scale .80. This identified a policy gap: a 20 ms average threshold permits visibly intermittent missed refreshes. The subsequent regression specifically covers this case and prevents premature detail restoration.

At fixed scale .64, a Chrome camera-orbit comparison produced zero intervals above 25 ms among 1,022 samples with the original backdrop blur. Removing blur produced one such interval among 1,020 samples. **Backdrop styling is unchanged.** GPU timer queries at that scale measured 8.88 ms mean total rendering, including 1.92 ms sunlight shadow and .96 ms lamp shadow work, with no disjoint samples. These GPU timings exclude browser compositing and do not establish end-to-end FPS.

The controlled policy comparison alternated old → revised → revised → old in the **same installed Chrome session**. Each block lasted 30 seconds; the first 10 seconds allowed resolution to settle. Camera orbit, viewport, lighting time and renderer were held constant; NPCs continued autonomously. Across the retained 40 seconds per policy:

| Metric | Average-only policy | Missed-refresh policy |
| --- | --- | --- |
| Frame interval mean | 17.69 ms | 16.78 ms |
| Frame interval p95 | 33.3 ms | 16.8 ms |
| Frames above 25 ms | 131 / 2,267 (5.78%) | 13 / 2,386 (0.54%) |
| Frames above 50 ms | 3 | 1 |
| Mean render scale | .749 | .694 |

Both revised blocks improved independently. This supports the policy change on this Mac; it does not prove the user's own Chrome tab is now smooth. The quality tradeoff is a roughly 7% lower linear render scale in this test, with the same geometry, shadows and animation. One 66.7 ms hitch remained. Raw per-frame evidence is in `chrome-missed-frame-policy-ab.json`. Reproduce with `qa/adaptive-pacing-ab.mjs <preview-url> <output.json> evidence/club-frame-pacing-20261130/before-missed-frame-policy.Game.js chromium`, setting `CHROMIUM_EXECUTABLE` to the installed Chrome executable. The comparison uses a clean automated profile, not the user’s open tab.

A process snapshot also showed Blender actively consuming CPU during the investigation. It was left untouched; changing host workload is a measurement limitation, not an explanation that dismisses the user's report.

## Rejected experiments

- Disabling or freezing shadows isolated significant cost but would change the world or disconnect character shadows. Neither is shipped.
- Smaller shadow maps did not sufficiently improve the Retina camera test. Original shadow resolutions remain.
- Indexed geometry preserved all attribute bits and reduced unique vertex storage, but controlled WebKit intervals above 25 ms increased from 15.8% to 25.9% with no clear mean improvement. Its code and tests were removed. The earlier separate Chromium run improved sharply, but the controlled comparison did not establish that indexing caused the gain.
- Instancing custom display-racket meshes reduced all GPU draw submissions from 933 to 682. Chromium isolated cost improved modestly (14.52→13.74 ms), but WebKit cost worsened (5.15→5.70 ms). This extension and its extra buffers were removed rather than presented as a success.

Reports containing `indexed` or `custom-batch` refer to rejected experiments, not the retained candidate.

## Regression and motion evidence

The full regression command initially stopped because a renderer fixture omitted the new instance-offset map. That fixture was corrected and all remaining tests passed; initial and resumed logs are included. Focused batching, lamp-cache, racket-equipment and adaptive-policy/studio regressions passed on the retained paths. The cache regression covers skinned actors with changed bone palettes as well as rigid movers, projection/caster changes, static re-registration, cutaways, non-casters and uncached sunlight.

Final browser reports and captures are supplied alongside this file. The walking sequence uses entrance → reception → café plus an actual Shift-drag camera orbit. Normal and reduced-motion captures use the same input sequence; background NPCs remain autonomous. Video encoding cannot prove high-refresh frame pacing. The retained build passed drive/lob returns, pause, Analyze Swing serve phases, portrait analysis, return to live input, club exit and narrow/short result layouts in both Chromium and WebKit with zero page/console errors.

After the final Adaptive change, installed Google Chrome again passed actual drive/lob returns, replay phase selection, return-to-live controls and narrow/short layouts with zero reported browser errors (`final-policy-live-chrome/report.json`). The focused studio regression also passed.

An independent read-only reviewer found no blocking lamp-cache correctness defect. Their review did not establish smoothness or substitute for final browser capture inspection.

## Open limitations and release recommendation

WebKit still exhibits slow frames. The user's actual remaining stutter has not been measured in their own Chrome tab; Chrome and Adaptive are confirmed, but tests use separate clean browser profiles. No physical iPhone heat, battery or frame-pacing test was performed. Procedural gait and high-refresh pose interpolation were not changed.

**Local review recommended; production remains unchanged.** The Chrome policy comparison now supports a meaningful improvement, but the user must verify the remaining stutter in their own tab before treating this as resolved. Preserve all original tennis behavior while investigating the remaining scene-wide stalls.
