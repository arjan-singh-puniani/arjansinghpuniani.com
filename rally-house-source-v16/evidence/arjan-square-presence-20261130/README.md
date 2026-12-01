# Arjan stance and club contact · 30 November 2026

Baseline: `57ec7674`, branch `fix/rally-house-club-frame-pacing-20261130`.
Preview: http://127.0.0.1:18135/
Comparison: http://127.0.0.1:18135/evidence/arjan-square-presence-20261130/index.html
Production was not deployed or changed.

## Stance

The baseline had a 0.34-unit resting foot separation and high, flared hip-rest elbows. Arjan now rests on a 0.50-unit base with a small outward toe angle. His hip-rest palms sit lower, and the elbow guides descend more naturally. Relaxed hand goals include clearance for the widened shorts. The existing 20-second rest cycle, breathing, body proportions and immediate walking interruption remain.

Changes are scoped to Arjan’s club rest presentation in `Character.ts` and the `squareRest` branch in `TaylorBody.ts`. Court footwork, shot definitions, input timing and ball physics were not edited. Taylor retains her existing rest and walk fixtures.

Motion thesis: a square, grounded resting silhouette; continuous hips → relaxed → walk → stop; immediate movement response; no additional rendering effects or assets.

`before/`, `normal/` and `reduced/` contain matched close views and real-time sequences. The source baseline modules were routed from the baseline commit. The same production Character and Renderer were used on a fixed diagnostic stage. Videos are visual evidence, not a high-refresh performance measurement. The diagnostic camera was widened for the walking sequence to keep the whole character in view.

An independent Impeccable motion review identified relaxed fingers entering the shorts. Its second review accepted the visual correction. A subsequently expanded surface test also included the procedural shorts and exposed hidden thumb contact; the final hand targets were adjusted further and recaptured. Final validation includes actual skinned, morphed hand vertices against the garment at 9, 11 and 14 seconds. No third reviewer verdict was requested.

## Club contact

Eight existing floor cones are removed from the static rendering cache and simulated as lightweight floor bodies. Player/NPC contact displaces them; cone-to-cone impulses transfer motion; floor friction settles them. Swept furniture tests stop fast cones crossing thin or rotated solids. A pinned cone or blocked cone chain limits an approaching walking step. Walkers probe ahead and replan around these obstructions instead of waiting indefinitely. Detours use circular clearance for cones; a blocked last few centimetres of arrival can finish at the safe stopping point. Cones pinned against a bystander stop the approaching walker rather than passing through the other person.

The water cooler and three floor lamps now have movement blockers. Eight catalog categories (basket, coaching cones, tennis bag, trophy, plant, planter, lamp and lantern) were explicitly non-blocking; their existing footprints now reserve walking space. Building/moving/rotating furniture rejects overlap with loose cones. The scheduled water destination was inside the cooler; it now stops in front. Leo’s entrance waiting spot was within the lamp footprint and has moved clear of it. Existing save restoration already recovers a player position inside a newly blocked footprint.

Implementation uses the current Navigation geometry and renderer. No physics dependency, new art, score rule, shot control, sound or ball trajectory was introduced. Pure contact tests cover 30/60/120 Hz, two-cone transfer, friction, rotated furniture, pause, pinned props, a blocked pile, retreat and an actual Character detour, near-complete blocked arrivals, a cone between two people, and head-on/crossing character routes at 30/60/120 Hz.

`contacts-before/` uses the baseline modules; `contacts-chromium/` and `contacts-webkit/` capture navigation through the actual training cone row, with desktop and portrait screenshots. The baseline cone remains fixed; the revised cone moves approximately 1.59 world units and the character reaches the same destination. This is an instrumented diagnostic: the club clock is paused while the real Character and contact solver advance, isolating the collision. It is not an uncoached playtest.

## Validation and limits

All 74 regression suites have passing final recorded results, with targeted reruns after fixes (`validation-summary.json`). The source and local public mirror pass the release checker: 134 artifacts match and compiled relative imports resolve.

- Arjan stance tests cover 11,970 sampled frames, three update rates and three orientations; level hips/shoulders, fixed arm lengths, planted feet, both rest poses and immediate movement are checked.
- Existing object-identity checks exercise 43 complete object interactions.
- The final life integration suite covers after-hours activity and ten queued-lesson timings. The final one-hour variety run completed 24 scenes across 13 locations with one cancellation (existing limit: fewer than three) and no telemetry flags. Earlier traces exposed pinned-prop detours and a blocked final centimetre of arrival; those were fixed rather than relaxing the assertions.
- Chrome and WebKit passed real drive/lob input, Analyze Swing phase selection, return-to-live controls, and small/short browser layouts with no reported page errors (`live-*/report.json`).
- Chrome and WebKit prop captures reported zero GL/page errors. Their contact-update timings are small diagnostic samples, not proof of phone performance or whole-game frame pacing.
- Regression results are in `foundation-regression.txt`, `regression-tests.txt`, `collision-regression.txt` and `final-collision-regression.txt`. Historical failing attempts remain in the logs; later successful runs supersede them. Arjan’s old shared waist-position assertion was updated only for his new lower hip contact; other characters retain their old bounds.

The existing loaded-jersey regression checked 84 poses and recorded a maximum residual local sleeve-fold depth of 0.00932 world units, within its existing per-pose limits. This is not a claim of zero garment self-intersection.

Physical iPhone testing was not performed. Universal mesh collision is not implemented: characters still use navigation/body clearances and authored hand contacts. Loose physics currently covers the eight original floor cones, with upright sliding rather than toppling; catalog decor blocks navigation but stays fixed, and tabletop items are not free rigid bodies. Cone positions reset on reload. This pass must not be described as proof of zero clipping in every animation or scene.

## Frame pacing

Chrome on this Mac, 1728×1000 viewport, DPR 2, continuous camera orbit, 30 seconds per build. The first adaptive pair had different resolution histories: baseline averaged 16.67 ms at scale 0.76; the candidate averaged 18.53 ms with four downscales, six frames over 40 ms and a 116.7 ms maximum. Those stalls coincide with drawing-buffer reallocations. This first pair is not evidence of preserved startup smoothness.

A second pair used identical scale 0.76 and 15 seconds of settling after setup, with the candidate first to reverse run order. Baseline and candidate both averaged 16.67 ms; baseline p95 was 16.8 ms and candidate p95 16.7 ms. Neither had frames over 40 ms, resolution changes, long tasks, or page errors during measurement. No steady-state frame-pacing regression was observed in this controlled sample. Startup/adaptive resizing stalls remain a limitation; this is neither a physical iPhone result nor a thermal/battery test. Raw adaptive and fixed-resolution reports and screenshots are retained as `performance-*.json/png`.
