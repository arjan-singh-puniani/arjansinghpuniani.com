# Motorcycle centerpiece — 30 November 2026

## Direction contract

THESIS: Let the visitor manipulate the machine and follow an actual scene capture into the handoff. The prior wording quiz is removed.

OWN-WORLD: Keep the portfolio identity and detailed local Honda reconstruction. The motorcycle occupies a navy inspection surface; mineral-green controls select modes, an orange point marks contact, and the handoff uses a pale paper surface. UI text stays outside the vehicle's contact region. Reuse the existing SIL OFL DM Sans assets.

STORY: Inspect, deform or pull a connected assembly; see the virtual observation; capture it with source/time; optionally add a separate fictional rider report; copy or print the record with unknowns intact.

FIRST VIEWPORT: Compact project introduction above a full-width motorcycle workspace. Desktop pairs the large object with a concise inspector and capture action. Mobile keeps the object first and puts its tool tray beneath it. The same application works full screen.

FORM: Experience for the scene; Operate for capture and handoff. seed: none (pinned): “make the motorcycle interaction the centerpiece with believable deformation and a clear connection to what information goes into the medical handoff.”

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Implementation and boundaries

Panel folds, held-region bends and wheel flattening have distinct authored shape fields. Connected children follow the bend at their attachment level. Rigid assemblies stay rigid. Single-contact editing avoids accumulating arbitrary mesh collapse; pulling/release remains separate. There is no material calibration, force sensor, fracture solver, rider loading or clinical inference.

Capture freezes real renderer output and provenance. Further edits make it stale; copying/printing require recapture. Rider information is a separate optional fictional report. The source ledger distinguishes motorcycle design, general handoff guidance and the retained F1-specific reference study. No data is transmitted or stored.

Existing raster/model provenance remains in the application, source license, MODEL.md and provenance.json. No generated motorcycle replacement, third-party dependency or external model service is added.

## Refinement and verification

The first visual pass found text over the mobile bike and the handoff action below the inspector's useful area. Controls were moved beneath the object and capture brought forward. Geometry review found and corrected a rear component classified as front-fork geometry from a material-name suffix. Browser checks measure actual vertex changes, a fixed held region, connected-wheel displacement, rigid engine preservation, captured provenance and independent rider information. Final results are recorded under `../Validation/Neurotrauma/2026-11-30/motorcycle-centerpiece/`.
