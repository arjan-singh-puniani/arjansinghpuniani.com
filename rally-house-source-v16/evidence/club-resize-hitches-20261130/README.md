# Club resize hitches · November 30, 2026

Baseline: `8ea46525`. Branch: `fix/rally-house-club-frame-pacing-20261130`. Local candidate; production unchanged.

## Defect and retained fix

A two-minute installed-Chrome camera-orbit test found 19 drawing-buffer resizes. Individual calls took 14–83 ms, and all eight recorded browser long tasks began during those resizes. Adaptive repeatedly restored detail after six smooth windows, then reduced it again under load. This created occasional whole-scene hitches even with a nearly 60 fps average.

Detail recovery now requires an idle player, a settled camera, and no active championship or Analyze Swing. Slow-frame relief still works immediately in every mode. Full-detail preference is unchanged. The camera's settled check accounts for pending targets and spring velocity; reduced-motion snapping clears that velocity. No ball, input, scoring, opponent or character-animation code changed.

Tradeoff: a reduced render scale can persist throughout a match or continuous navigation. It recovers after six quiet, smooth club windows rather than sharpening during active controls. Downgrades and actual viewport resizes can still hitch.

## Measured result

Same 1728×1000 viewport at DPR 2, installed Chrome headless with ANGLE Metal on Apple M2, same sinusoidal camera orbit, two minutes per run after a five-second warmup. Separate runs on a working Mac; NPC behavior and competing workload were not identical. Browser frame measurements are not physical-iPhone results.

| Metric | Before | After |
| --- | --- | --- |
| Sampled frames | 7,084 | 7,156 |
| Mean frame interval | 16.94 ms | 16.77 ms |
| p95 frame interval | 16.8 ms | 16.7 ms |
| Longest frame | 133.4 ms | 83.4 ms |
| Drawing-buffer resizes | 19 | 3 |
| Mean render scale | .896 | .815 |
| Recorded browser long tasks | 8 | 3 |
| Frames above 40 ms | 9 | 3 |

All three remaining resizes in the revised run lowered resolution. No upward probes interrupted the moving camera. Both reports contain zero page/GL errors. The improvement is fewer intermittent hitches, not a claimed tenfold FPS increase or complete elimination of stalls.

Raw reports include resize times, long tasks, expensive frames and heap samples. Start/end heap values alone do not establish a leak or sustained memory stability. Reproduce using `qa/club-frame-profile.mjs` with `QA_WIDTH=1728 QA_HEIGHT=1000 QA_DPR=2 QA_ORBIT=1 QA_SECONDS=120` and the installed Chrome executable via `CHROMIUM_EXECUTABLE`.

## Validation

The focused studio suite covers adaptive bounds, isolated stalls, recovery hysteresis, blocked upgrades during walking/camera motion/matches/replay, continued downscaling under load, camera settling, reduced-motion pinning, gameplay/contact regressions and phone framing.

Matched café-walking captures use the prior Game module (`before.Game.js`) and the revised module, with the same input sequence and camera. Recorded video is visual continuity evidence, not high-refresh frame-pacing proof. Installed Chrome and WebKit both passed live drive/lob returns, replay phase selection, return-to-live controls and narrow/short layouts, with zero reported browser errors (`live-chromium/report.json`, `live-webkit/report.json`). Normal and reduced-motion café captures passed with zero GL/page errors; the reduced-motion camera settled after dragging.

An experimental shortcut for unlit shading was removed: the alternating Chrome rendering test measured 1.82 ms before versus 1.84 ms after, which did not support retaining it. The final renderer shader is unchanged from the baseline.

## Remaining limits

Canvas reallocations are still costly when reducing resolution under load or changing viewport size. Higher detail returns later in Adaptive mode. WebKit smoothness and the user's own Chrome tab still require confirmation; no physical iPhone, heat or battery test was performed. No deployment is recommended solely from these automated results.
