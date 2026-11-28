# Directional hold and impact sound · 2026-11-28

Local feature branch: `feature/rally-house-hold-spin-20261128`. Baseline `29d111c6`; no deployment performed.

## Changes and intent

- Capture lateral hold duration alongside aim and shot choice at Swing. Charge caps at 0.45 seconds; releasing, reversing, disabling input or resetting the point clears it. Keyboard repeat does not reset it. Touch uses the same model, scaled by lateral stick magnitude.
- A quick directed drive uses a narrower angle. A held drive approaches the existing sideline margin, lands up to 0.35 club units shorter and gets a bounded first-bounce topspin effect: up to 10% less vertical rebound and horizontal forward retention from .93 to .99. Defensive quality halves that effect; frame hits cannot gain spin. This is arcade bounce modeling, not aerodynamic Magnus simulation.
- Preserved serve/lob behavior, contact windows, timing-quality classification, command lifetime, flight-time calculation and scoring. This intentionally changes directed drive placement and post-bounce velocity.
- Refined original synthesized impacts with a band-limited short snap, fuller compression body and shorter string resonance. Existing strength-driven gain/EQ, quality distinctions, cache limits and node cleanup remain in use. No downloaded audio or extra runtime dependencies.
- Updated desktop instructions and touch-stick accessible label. Source, compiled modules and portfolio release copies are synchronized.

## Verification

Ten focused regression scripts pass: directional-hold, championship-controller, contact-interception, player-placement, tactical-slice, impact-feel, court-sound, serve-ballistics, replay-smoothness, replay-deformation. Directional-hold covers 30/60/120 Hz, keyboard and touch state, rapid release/reversal, opposing keys, expiration, reset, actual buffered-command consumption, 36 physical contacts/trajectories, first-landing prediction, shot boundaries and spin reset on a subsequent launch.

Chromium and WebKit browser play checks completed a real drive and lob return, entered Analyze Swing, scrubbed serve phases and returned to live controls with no page/console errors. Layout checks include 402px analysis, 320px portrait and short landscape result panels. The input browser test uses a controlled incoming-ball fixture with real keyboard holds and the live contact pipeline; it is not an uncoached playtest.

Web Audio offline renders cover 24 combinations per engine (shot, quality, strength), with positive headroom, short tails and increasing energy with launch speed. Matched WAVs retain actual game gain; no loudness normalization. Numerical checks do not establish subjective sound preference.

## Limits and next decision

Preview at http://127.0.0.1:18135/ and comparison at /evidence/directional-hold-20261128/comparison.html. Physical iPhone speakers, heat/battery and human listening preference were not tested. Testers should judge whether moving while holding aim feels intentional and whether the modest bounce change adds useful choices before release. No claim of professional recorded racket audio or real-world spin calibration.

## Listening-preview correction

The initial 0.25-second files were hard for the user to hear. The comparison players now use `listen-*.wav`: three repetitions with 0.5-second gaps and an identical 3x (+9.54 dB) gain on before/after samples. Original measurement WAVs remain unchanged; there is no per-sample normalization or game-volume change. Peak checks confirm no clipping. `listening-preview.wav` is a longer inline sequence with the same boost.

Explicit Play before/after buttons invoke playback inside the user gesture, stop overlapping samples, and report playback failures. Native audio controls remain available.

WebKit reproduced a media-load failure with the local server's chunked, range-unaware response. `qa/serve.mjs` now returns Content-Length and handles single byte ranges, suffix ranges, HEAD and unsatisfiable ranges. `qa/sample-playback.mjs` checks those responses and actual before/after playback in Chromium and WebKit. This is a local preview-server correction; production hosting and game sound are unchanged.
