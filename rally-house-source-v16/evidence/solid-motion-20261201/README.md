# Café clearance, grounded stops and navigation cost

December 1, 2026. Baseline: `998e5518`. Branch: `fix/rally-house-solid-replay-20261201`.
This is a local preview; production was not deployed in this pass.

- Play: http://127.0.0.1:18135/
- Matched frames and recordings: http://127.0.0.1:18135/evidence/solid-motion-20261201/comparison.html
- Production remains at `7d0153ea267604ece36b67574dbf23d39fdbdbca`.

## Retained changes

### Café stools and meeting positions

The three built-in stool seats had render geometry but no navigation footprint. The café destination also placed visitors inside the middle seat. Round blockers now sit beside the stool geometry in `src/world/World.ts`; `src/content/content.ts` puts the meeting position in front of the seats.

The controlled passing fixture uses the same starting point, destination, stationary guest, camera and 60 Hz actor updates. Minimum root-to-seat-surface clearance increases from **0.145 to 0.238 club units**. Both versions preserve at least 0.837 units between the two character roots. This measures collision proxies, not every triangle of the animated body.

The existing saved-position recovery was exercised in Chromium and portrait WebKit: a save at the old, now-blocked café position reloads at the entrance with the coin count preserved. No save format changed.

### Blocked walking and recovery

`src/entities/Character.ts` uses the existing timed landing when walking has slowed to a stop against an obstacle. Brief, one-tick route changes retain their stride. `src/animation/WalkCycle.ts` starts a resumed club walk with the trailing shoe instead of leaving the rear leg planted for another half-stride. Court shuffling retains its prior restart branch.

In the matched one-second pause, the baseline shoe stays at 0.142 units while the revised shoe settles to its 0.110 ground height. Root position and the feet's horizontal support positions remain fixed while waiting. Tests cover both Arjan and Taylor at 30, 60 and 120 Hz, compare resumed foot displacement with their uninterrupted stride, and check that a one-frame detour pause does not restart the step.

### Cheaper collision checks

`src/world/Navigation.ts` no longer repeats endpoint obstacle checks already covered by segment intersection. Rectangle intersection uses scalar calculations instead of allocating nested arrays per obstacle.

`qa/navigation-equivalence.mjs` compared 480 segment checks and 240 routes, including occupied-court routes, using identical obstacles for both implementations. All results matched. An alternating eight-run benchmark of 120 routes per batch measured median **84.52 ms → 37.94 ms**, approximately **55% less route-planning CPU time**. This is not a whole-game frame-rate multiplier.

## Validation

`regression.json` records **26 passing suites**: core game, walking, crowd routing, loose props, court entry, avatar switching, contact interception, directional hold, tactical shots, serve ballistics, replay deformation/interpolation, Performance Lab, Ball ride, motion direction, court/stroke footwork, gait, club activity integration/variety, everyday behavior, character life, reservation cost, object identity, decor use and connections. The final walking change was followed by repeated walking, crowd, prop and long-club checks.

The long club simulation spans one simulated hour and several days. It retains varied activities and passes the existing cancellation threshold. A shorter circular crowd-detour experiment was **reverted** after it increased stuck activities; `rejected-crowd-experiment.json` is diagnostic evidence for that rejected version, not the final build.

Browser checks:

- Chromium on macOS with the Metal ANGLE backend, plus Playwright WebKit; these are desktop browser engines.
- Café motion: 1100×800 Chromium and 402×874 WebKit. Old-save recovery passes in both.
- Real serve → Analyze Swing → Ball ride, playback, keyboard scrubbing, reduced-motion view and return to match: Chromium and WebKit, including 1440×900, 402×874 and 844×390 viewports. No console/page errors or WebGL errors in those checks.
- Matched walking recordings and selected simulation frames are retained at normal speed; the comparison page also offers quarter-speed playback. Other activities are paused in these controlled fixtures.
- Release sync verifies 135 source/served artifacts and compiled imports.

### Frame pacing

Final startup measurements use 1728×1000 at DPR 2 and an automated camera orbit. Collection ends in the browser before serializing the report; duplicate callbacks at the same frame timestamp are excluded. See `pacing-*-before.json` and `pacing-*-after.json`.

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Chromium p95 frame | 16.8 ms | 16.8 ms |
| Chromium worst frame | 50.1 ms | 50.0 ms |
| Chromium frames above 40 ms | 1 | 1 |
| WebKit p95 frame | 22 ms | 21 ms |
| WebKit worst frame | 124 ms | 47 ms |
| WebKit frames above 40 ms | 4 | 4 |

WebKit varied across repetitions, including earlier baseline runs with 31–35 ms worst frames. The final sample does **not** establish a consistent overall frame-pacing improvement. Chrome's approximately 50 ms startup frame remains. The measured navigation CPU reduction is repeatable; the remaining browser/GPU stalls are not attributed to a proven cause.

The `startup-*` JSON files retain intermediate diagnostic measurements; use `pacing-*` for the final comparison.

`match.json` covers a separate 15-second measured rally after settling, at 1280×800 Chromium. Both builds: 12 contacts, 16.7 ms p95, 16.8 ms worst frame, zero frames over 40 ms, and a bounded 360-frame recording buffer. Recorder mean was 0.237 ms before and 0.242 ms after. No material regression was observed in this short run.

## Limits and release recommendation

Keep this as a local review build. It fixes specific reproducible defects; it does not establish universal clipping freedom or an “11×” quality score. Conservative crowd detours and wide strides during sharp turns remain visible. Collision proxies are simpler than the full animated mesh, and small garment folds from the earlier build remain.

No physical iPhone, heat, battery or long-duration device test was performed. No external tester session was run in this pass. Reproduce any remaining clipping with its action and camera angle before expanding the collision or animation system. A production release should follow review of the movement recordings and a separate deployment request.
