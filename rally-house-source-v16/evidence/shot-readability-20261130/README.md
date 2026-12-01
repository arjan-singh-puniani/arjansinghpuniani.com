# Shot readability · 2026-11-30

Baseline production commit: `5942e0278bd7c6def215dd1c57552e4e8c413168`.
Branch: `feature/rally-house-shot-readability-20261130`. Local preview only.

## Why this pass

The directional hold mechanic had no visual indication of build-up or captured intent. Touch users also lacked the desktop hint. This pass adds a compact shot readout: direction, hold amount, and a locked state that follows the actual buffered/planned command. Lobs show their own label without a misleading spin meter. Serving, pausing, disabled input, opponent turns and completed contacts hide the readout. Phone placement keeps the baseline clear and retains the existing thumb-control locations; shallow windows hide a shortcut strip that would overlap controls.

## Behavior preserved

No changes to scoring, ball physics, movement acceleration, contact windows, shot-quality thresholds, hold duration, audio or camera. The input getter shares the existing charge calculation and never advances time; the match getter only reads the command that owns the next contact. Meter updates are quantized to 5% and skip identical values. There is no new animation or effect, including with reduced motion enabled.

## Evidence

`shot-feedback`, `directional-hold`, `contact-interception`, `impact-feel` and `tactical-slice` pass. All 54 tactical flight cases and four complete point traces are deeply equal to the released baseline. UI-state captures use explicit paused-court presentation fixtures; they are not evidence of human playtesting. The browser matrix covers 1440×900, 640×240, 402×874, 874×402 and 320×568, including building, full, queued, lob, pause and serve states. Performance results are retained as JSON. On Apple M2, paired Chromium samples had identical 16.7 ms median / 33.4 ms p95 frame intervals. WebKit reload-to-reload samples varied with run order and adaptive resolution. A fixed-resolution, same-session six-sample check measured a 17 ms median with the readout both enabled and disabled; p95 was 26–31 ms enabled and 24–38 ms disabled. This does not show a consistent added regression, and is not proof of steady 60 fps or long-session phone performance. Redundant visibility writes to the native meter were removed before the final measurements.

Both Chromium and WebKit live checks passed: actual drive and lob returns, pause, Analyze Swing serve-phase selection, portrait replay layout, return to live canvas focus, movement input, exit to the club, and reachable result actions at 640×240 and 320×568. Both reported zero console/page errors. Final browser layout matrix: 35 states passed. Release synchronization: 133 artifacts match with valid compiled imports.

## Limits

The amount shows the input hold while preparing and the planned spin amount once contact quality is known; a defensive return can show less than the original hold. This is feedback for the existing arcade model, not a physical spin measurement. Physical iPhone hardware and uncoached player understanding were not evaluated. No production deployment is authorized by this pass.
