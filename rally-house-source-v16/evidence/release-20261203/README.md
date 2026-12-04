# Rally House release validation — December 3, 2026

Release branch: `fix/rally-house-release-20261203`. Restored from `e8513ca6` and merged with production `aa2ef957` to preserve the current portfolio and motorcycle work. Deployment was explicitly requested in this chat.

## Scope

This release includes the previously reviewed café and furniture clearance, grounded walking recovery, cheaper navigation checks, detached opponent replay and optional Ball ride view from `998e5518` and `e8513ca6`. Their matched captures and regression results are in the adjacent `solid-replay-20261201` and `solid-motion-20261201` directories.

The additional change lowers the adaptive startup pixel budget from 2.8 million to 1.9 million. At 1728×1000 and DPR 2, the existing minimum scale of .64 is chosen behind the loading screen instead of two visible canvas reallocations. The existing .76 scale at 402×874 and 1280×800 Retina, full detail at 1200×800 DPR 1, explicit Full detail mode, and adaptive recovery logic are preserved. No tennis rules, input timing, physics, contact windows, sound or camera behavior changed in this pass.

## Startup evidence

macOS desktop Chromium using Metal ANGLE and Playwright WebKit, 1728×1000 at DPR 2; 20-second automated camera orbit after entering the club. These are desktop engine tests, not physical iPhone measurements.

| Run | p95 frame | Worst frame | Frames >40 ms | Canvas resizes |
| --- | ---: | ---: | ---: | ---: |
| Chromium before | 16.8 ms | 66.7 ms | 3 | 2 |
| Chromium before repeat | 16.8 ms | 83.4 ms | 2 | 2 |
| Chromium after | 16.8 ms | 50 ms | 1 | 0 |
| Chromium after repeat | 16.8 ms | 50 ms | 1 | 0 |
| WebKit before | 20 ms | 80 ms | 3 | 1 |
| WebKit after | 21 ms | 29 ms | 0 | 0 |

Instrumentation directly attributed 84.8 ms and 67.5 ms pauses to `Renderer.resize` in the repeated Chromium baseline. No >50 ms long task was reported in either candidate Chromium run. A separate approximately 50 ms arrival frame remains; its cause was not established. WebKit results vary between runs, so this is evidence for eliminating the observed reallocations, not a guarantee of zero dropped frames.

The tradeoff is slightly lower initial 3D pixel density on large Retina windows. UI text remains at native CSS resolution. Existing adaptive recovery can restore detail during quiet moments. The startup regression test covers large Retina, ordinary Retina, phone-sized and DPR 1 views.

## Browser and integration validation

- The complete `npm test` command passes: TypeScript build and all 76 gameplay suites, including navigation, collisions, saves, input, shot physics, audio, live/replay rigs and garment contact. `full-tests-final.log` is the final gate; `full-tests.log` retains the initial stale-fixture failure for auditability.
- Chromium and WebKit: real serve → point result → Analyze Swing → Ball ride, playback, keyboard scrubbing, reduced-motion fallback, and return to match. Passed at 1440×900, 402×874 and 844×390 with no page/console or WebGL errors. Audio stays suspended until a gesture and then runs.
- 32 repeated match lifecycles, including four replay round trips: exact pause/physics preservation and restored court/input/camera ownership. Session-owned DOM stays at 360 nodes; transient audio connections return to zero after every exit. This is an accelerated lifecycle test, not a long physical-device endurance test.
- The lifecycle harness initially expected only one transient club notice even though its existing per-cycle check permits two. Its total-count bound now matches that two-notice contract; the exact session-owned DOM equality and zero-audio-connection assertions are unchanged. The initial diagnostic is retained.
- Portfolio production build and all 327 tests across 40 files pass. Desktop iframe and mobile full-screen entry both reach a playable serve, with no overflow, failed requests or page errors. The phone-sized swing target is 94×94 CSS pixels.
- All 135 source/served release artifacts match and compiled relative imports resolve.
- The complete gameplay suite exposed a stale café route fixture using the old stool position. Geometry and story fixtures now use the actual authored café destination; collision behavior was not weakened to satisfy the test.

## Limits

No physical iPhone, heat, battery or new uncoached playtest was performed. Collision proxies cannot prove every animated mesh is intersection-free. The retained changes address reproduced floor/furniture collisions and foot recovery; they do not claim universal clipping prevention or an arbitrary quality multiplier.
