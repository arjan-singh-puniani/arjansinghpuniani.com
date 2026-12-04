# Solid movement and Ball ride — December 1, 2026

Production baseline: `7d0153ea267604ece36b67574dbf23d39fdbdbca`.
Branch: `fix/rally-house-solid-replay-20261201`. Local preview only; no deployment.

- [Playable preview](http://127.0.0.1:18135/)
- [Matched frames and browser recordings](http://127.0.0.1:18135/evidence/solid-replay-20261201/comparison.html)

## Changes

### Furniture clearance

`src/world/Navigation.ts` prefers a route with 0.38-unit padding when both endpoints fit and that route exists. The original 0.22-unit approach remains available for close authored interactions and tight passages. Raising global collision padding broke established activity approaches, so that experiment was reverted. Route searches now memoize grid occupancy and edge checks within one call; furniture movement cannot leave a stale cache.

The same reception-desk walk increased minimum root-to-desk clearance from 0.25 to 0.441 units. Same start, endpoint, camera and viewport; actual gait phases differ because the route is longer. See `walk-before` and `walk-after`.

This improves walking clearance; it is not a claim of collision-free cloth or a general rigid-body physics system. Existing movable cones retain their collision response.

### Startup stalls

The first native AudioContext creation occurred inside the first footstep and blocked `updateFixed` for about 138 ms (`startup-trace.json`). `AudioManager.prepare()` now opens and suspends the audio device behind loading, without creating sound sources. Pointer and keyboard gestures resume that prepared context. Audio failure does not prevent the game from loading. Existing impact synthesis, power-dependent mixing and footstep material are unchanged.

The visible scene and both selectable avatars are rendered behind loading before controls appear. Adaptive visuals begin at a conservative pixel budget on high-density screens. Drawing-buffer changes no longer perturb the camera aspect ratio through integer rounding. Full-detail mode remains full resolution.

This shifts necessary first-use work into loading; it does not remove the work or guarantee every frame meets budget. Initial adaptive imagery is softer until the existing quiet-frame recovery restores detail.

### Ball ride

After a point, open **Analyze Swing → Ball ride**. The camera follows the actual recorded ball with a fixed downward pitch and no rolling. The court diagram shares tennis court dimensions and fits the full recorded path, including misses outside the lines. Recorded opponent poses place the receiving player in the correct historical position. Camera reconstruction is deterministic when scrubbing; source ball positions are never changed.

The existing 360-frame transient capture remains bounded. Opponent poses are captured at the same instant and interpolated with the same rig reconstruction; expression topology changes hold the nearer recorded pose instead of hiding the opponent. The new mode works with playback speed, keyboard scrubbing and source selection. Clips without ball samples disable it. Reduced motion uses a steady overhead view. Leaving Ball ride restores the analysis lens; returning to play restores the prior live camera.

No tennis rules, input mapping, aim capture, contact windows, shot quality, shot trajectories, opponent difficulty or scoring code changed.

## Verification

Environment: macOS desktop, headless Chromium using Metal and Playwright WebKit. Portrait 402×874 and landscape 844×390 are viewport emulation, not a physical iPhone. Browser QA captures page and console errors and checks WebGL errors. Automated replay checks also verify silent startup, gesture audio resume, recording provenance, finite cameras, source visibility, keyboard scrubbing, reduced motion, unchanged ball samples and return to match.

`regression-final.json` and `regression-extra.json` list 20 distinct passing targeted suites. Coverage includes loose props, long club simulations, object interactions, court entry, avatar-switch lockout, replay deformation/smoothness, serve snapshots, audio startup, directional hold, contact interception, tactical shots, serve ballistics and 44 core simulation checks. New assertions cover wider walking paths, moved-furniture cache invalidation, detached opponent capture and out-of-court map bounds.

Initial controlled Chrome startup comparison (1728×1000, DPR 2, 20 seconds of camera orbit): baseline p95 16.8 ms, worst 149.9 ms, four frames over 40 ms; final traced candidate p95 16.7 ms, worst 50 ms, one frame over 40 ms, no >50 ms main-thread long tasks. The candidate trace includes additional diagnostic wrappers. The repeated comparison uses the same diagnostic wrappers on both builds:

| Browser, 1728×1000 DPR 2 | Baseline ready | Candidate ready | Worst frame before → after | Frames >40 ms before → after | p95 before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 1,866 ms | 2,143 ms | 133.3 → 50 ms | 4 → 1 | 16.7 → 16.8 ms |
| WebKit | 2,074 ms | 2,324 ms | 207 → 74 ms | 3 → 1 | 20 → 20 ms |

These are local browser runs, including opening the avatar picker and starting club exploration, not network cold-load measurements. Readiness costs roughly another quarter second because preparation now precedes interactive play. The remaining Chrome gap occurred near the first second; the WebKit gap occurred about 6.6 seconds into the sample. No candidate canvas resize occurred during either sample. Chromium reported no main-thread long tasks; the WebKit empty long-task list is not evidence of platform support for that observer. See `startup-repeat-*.json`, `startup-webkit-*.json`, and `browser-validation.json`.

Active tennis comparison (`match-recording.json`, 1280×800, 15-second measured interval after settling):

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Observed contacts across each run | 12 | 12 |
| Frame p95 | 16.8 ms | 16.7 ms |
| Worst measured frame | 16.8 ms | 16.8 ms |
| Frames over 40 ms | 0 | 0 |
| Mean recorder call | 0.127 ms | 0.240 ms |
| Recorder call p95 | 0.300 ms | 0.600 ms |
| Retained frames | 360 | 360 |

Recorder cost includes throttled calls that do not capture a new frame. These short samples show no measurable frame-rate regression in the tested rally, not a device-wide performance guarantee.

## Reproduce

From `rally-house-source-v16`, serve the game on port 18135, then:

```sh
npm run build
node tests/ball-ride.mjs
node tests/court-sound.mjs
node qa/ball-ride.mjs evidence/solid-replay-20261201/ball-chromium chromium
PLAYWRIGHT_MODULE=/private/tmp/rally-house-release-20261127/arjan-portfolio/node_modules/playwright/index.mjs node qa/ball-ride.mjs evidence/solid-replay-20261201/ball-webkit webkit
node qa/startup-pacing.mjs /tmp/startup-current.json current chromium
node qa/shoulder-clearance.mjs /tmp/walk-current current
node qa/match-recording.mjs /tmp/match.json /path/to/baseline-dist
npm run release:check
```

A baseline dist tree can be extracted from the production commit. The local tree used here was `/private/tmp/rally-baseline-20261201`; it contains the compiled production modules, not candidate modules. Browser binaries and the matching Playwright module must already be installed.

## Remaining limits

- One brief 50 ms Chrome frame and one 74 ms WebKit frame remain in the final startup/exploration samples. No promise of zero hitches or a “10×” speedup.
- Close authored interactions retain tighter clearance. This pass does not eliminate every possible body, garment or furniture intersection; the known small jersey folds during extreme backhand/serve poses were not changed.
- Ball ride deliberately reverses direction with the ball at a return. It may be uncomfortable for motion-sensitive visitors; it is optional and reduced motion supplies the overhead view.
- The path map represents the bounded recent recording, not an entire match. No external video reconstruction or film assets are used.
- No physical iPhone, thermal/battery soak, network-throttled cold download, full portfolio build, or exhaustive all-outfit/all-furniture-pose audit in this pass.
- No production deployment. Share the local/tester build for review before release.
