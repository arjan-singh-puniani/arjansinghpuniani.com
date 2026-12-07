# Portfolio — Playground extension

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Visitors inspecting Arjan’s research, medical-school portfolio and interactive experiments.

## Product Purpose

Preserve the published homepage and current work while giving Rally House the main playable feature on the Playground. The December 7 request explicitly retains ORTHO Lab and all other current work and excludes the unfinished native Anatomy Motion app from promotion.

## Operating Context

This extension starts from published-source commit `5d7201dc62f7efac0fb8a274076afa43bc94cdb1`, rather than the older local draft. The homepage, its styles, project selection, ORTHO Lab, shared navigation, existing applications and game runtime stay unchanged. Only Playground placement and its new feature/media are in scope. Existing dirty work in the older checkout is preserved separately.

## Capabilities and Constraints

- Rally House uses real recorded game footage and loads the actual browser game only after Play.
- Wide desktop play is embedded; touch and compact viewports navigate directly to full-page play.
- The film offers pause/play and respects reduced motion and data saving. More experiments advances to the existing projects below it.
- ORTHO Lab and its hospitalSIM destination remain on the homepage and Playground. All current routes and assets are retained.
- The native Anatomy Motion app is unfinished and remains off the homepage and Playground. Its device calibration, accuracy and physical end-to-end operation are not established.
- The game’s internal simulated motion-analysis feature is distinct from validation of the native camera app.

## Evidence on Hand

Actual gameplay footage and poster provenance are recorded in `Documentation/Validation/RallyHousePlayground/media.json`. The film is an edit of automated runtime capture, not human playtesting. Homepage preservation, route checks, responsive captures and review are recorded with this extension. Physical-device performance and human gameplay evaluation are not established by local browser tests.
