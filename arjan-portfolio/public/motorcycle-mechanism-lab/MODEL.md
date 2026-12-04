# Motorcycle Mechanism Lab

An independent component-interaction prototype by Arjan Singh Puniani for the Mechanism-to-Medical Center project. First implementation: 19 November 2026.

## Asset and rights

This work is based on **[(FREE) Honda CRF 450](https://sketchfab.com/3d-models/free-honda-crf-450-c80f0e732e844580af412958c9d67315)** by [Jacobdesigns](https://sketchfab.com/Jacobdesigns), published 20 March 2023, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The creator describes it as a rigged 2022 Honda CRF450 made in Blender. The creator's public model API and the asset's embedded license metadata agree on the author and license.

The editable package was obtained from the [public redistribution](https://github.com/qkrakswo/portfoli/tree/ff08d26dd538d6549cdd234e53a47c8312e72ec1/honda/honda_main/honda_sub/free_honda_crf_450) at immutable commit `ff08d26dd538d6549cdd234e53a47c8312e72ec1`. Its [license file](./model/license.txt) is retained. The package contains 81 mesh surfaces, a 49-joint source rig and nine texture images. Source rig joints are not physical joint specifications.

Changes: textures converted to WebP (color at quality 92; normal and metallic/roughness maps lossless), source pose baked into editable mesh coordinates at runtime, surfaces separated by source rig assignments and grouped into 15 authored assemblies, local mesh dents and visual assembly-release behavior added. The 81 source surfaces become 83 editable surfaces, retaining 179,747 triangles. This keeps front and rear bodywork independent even where the source shares a mesh/material. The preview is a render of this model. Material display roughness, metal response and studio lighting were adjusted for legibility; these are not measured finishes. The same-camera reference duplicates geometry locally and adds no model download. No generated replacement motorcycle was used. File hashes and source URLs are in [provenance.json](./provenance.json).

This is a Honda artist reconstruction, **not a DR650**, official manufacturer CAD, a service manual, a toleranced assembly or a validated structural model. The Suzuki DR650 candidates investigated were paid packages or viewing-only assets; simpler free generic candidates were rendered and rejected. No purchase was made. Honda and other depicted marks remain their owners' marks; no affiliation or endorsement is implied.

DR650 candidates reviewed: [yarankepang's 1993 SP43](https://sketchfab.com/3d-models/suzuki-1993-dr650-motorcycle-sp43-f381256deeca4872966ba0cd5460f457) has no public download/reuse license in its API metadata; [gonzo_3d's 2015 DR650SE](https://3dexport.com/3d-model-suzuki-dr650se-2015-113631) is a paid package whose listing describes named objects and detailed textures. Neither editable package was obtained or verified for this implementation. The Honda was selected because its licensed geometry, rig assignments and rendered result could be inspected directly.

## Interaction model

- **Orbit:** drag, pinch or scroll. On the focused canvas, arrow keys orbit and +/− zoom. Camera buttons provide a three-quarter view, side view, controls view and fit-to-assembly view.
- **Pull apart:** the fixed chassis is visibly supported on an authored inspection stand beneath the source bash guard. Raycast a surface and pull; attached travel is resisted, then 0.18 model units releases the illustrative connection. This is an interaction setting, not a fastener-failure threshold or service procedure. A spring acts at the actual grab point, with damping; the body is not teleported to the cursor. Off-centre grabs generate torque. Connected children contribute to a compound body's centre of mass and inertia. The slider and release button remain keyboard alternatives.
- **Contact studies:** front-end, side-panel and rear-wheel buttons demonstrate separate, replaceable contacts. Their 650 ms display transition is not a crash timescale. Reduced motion applies the final geometry immediately. The incoming arrow indicates direction, with a fixed display length that has no force scale.
- **Compare original:** switches to a separate intact copy of the same artist mesh at the same camera. Comparison leaves the edited vertices, action record and clinical report untouched; capture is disabled while the intact reference is showing.
- **Deform:** one contact study at a time. A new contact replaces prior deformation, while separate pull/release operations remain inspectable. Plastic/body surfaces receive a held-end fold; fork/swingarm geometry receives a bounded beam-shaped bend; wheels flatten locally, with less movement on rim surfaces than tire surfaces; seat/radiator surfaces compress locally. Engine, frame and rear shock remain rigid references. These are authored shape fields, not measured material properties or failure criteria. The front-wheel example also bends the fork; attached children follow the same field at their attachment level. Upper held geometry stays fixed. The source grouping now excludes a rear component whose `FORK` material suffix previously misclassified it as front-fork geometry.
- **Release:** cannon-es solves gravity, rotational inertia, contact friction and low restitution at 120 fixed simulation steps per second. Boxes derived from mesh bounds and wheel cylinders supply simplified collision proxies against the fixed bike, the stand, floor and other free assemblies. Momentum comes from the constrained grab, with bounded input and velocity for numerical stability; there is no scripted launch or prescribed landing angle. Reduced-motion release runs the same solver to its resting state before displaying it.
- **Assembly separation:** the slider moves assemblies along authored display directions to reveal their relationships. These directions are not a service disassembly procedure. Restore and Reset recover the original hierarchy, pose and vertex positions.

No measured or calibrated physical force, stress, strain, fracture threshold, rider loading, injury, imaging finding, clinical decision or recovery time is produced. Mouse and touch gestures are not force sensors. A convincing appearance does not validate the mechanical response. The source reconstruction has no supplied material laws, fastener specifications, load cases or calibration data.

## Information captured

The downloadable JSON contains asset credit, the latest 100 actions and their relative time, selected assembly, input source and pointer type, surface contact point and normal where available, coordinate frame, deformation setting, assembly separation and final positions in model coordinates. It is generated in the browser. It contains no patient fields and is not transmitted or saved to a server. The record is an interaction-design demonstration, not an accident data recorder or clinical form.

## Scene → medical handoff

The motorcycle is now the portfolio page's main interactive artifact, using the same local application in a same-origin iframe. A source-window/origin check and bounded height/scroll messages keep the embedded scene in the page's native scroll flow. Full-screen access remains available.

The scene inspector carries three distinct streams: observed virtual geometry, an independently supplied fictional rider report, and unresolved information. A capture moves keyboard focus and the page to the populated artifact; a return action goes back to the motorcycle.

A capture freezes the rendered scene, observed virtual changes, source, UTC capture time, elapsed study-module time and contact coordinates where present. The elapsed clock starts when this study module initializes, not at an incident or the parent portfolio page’s navigation. Capture is disabled during the authored transition, an active drag, released-part settling or original comparison. Later edits mark the capture stale and disable its copy/print actions until it is recaptured. An optional, pre-authored fictional rider report remains independent of geometry. There are no free-text patient fields, network submission, storage or clinical predictions. The structured record is copyable and printable on one A4 page; denied clipboard permission exposes selectable text.

The capture carries unresolved information rather than assigning clinical findings to visual damage. [AHRQ TeamSTEPPS Tool: Handoff](https://www.ahrq.gov/teamstepps-program/curriculum/communication/tools/handoff.html) (created/reviewed May 2023), under “How To Use a Handoff Effectively,” supports preserving uncertainty, responsibility and acknowledgement. [FIA Concussion in Motorsports](https://www.fia.com/sites/default/files/concussion_leaflet_12062024_1.pdf) (2024, pp. 2–3) provides symptom-awareness context; it is not used as a motorcycle event protocol. The optional report's headache/dizziness and all missing clinical information are authored fiction, not consequences calculated from a gesture. These sources do not validate this interface.

The [F1 reference study](../work/motorsport-neurotrauma-toolkit#incident) retains its own rules and fixed M01 worksheet. They do not govern this motorcycle illustration. The main source ledger distinguishes asset provenance, general communication guidance, F1 rules and authored design decisions.

## Implementation references

- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html): loading the licensed glTF scene and textures.
- [Three.js BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html): editable vertex attributes, normal updates and geometry bounds.
- [Three.js Object3D](https://threejs.org/docs/pages/Object3D.html): scene hierarchy and preserving world transforms during reparenting.
- [Three.js Raycaster](https://threejs.org/docs/pages/Raycaster.html): selecting a surface contact from a pointer.
- [Pointer Events](https://www.w3.org/TR/pointerevents3/): pointer capture and cancellation for mouse/touch interaction.

The implementation reuses the repository's MIT-licensed Three.js r186, GLTFLoader, OrbitControls and RoomEnvironment under `/hospitalsim/vendor/`. No npm dependency, hosted model service, tracking or external runtime API was added. WebGL or asset-loading failure leaves a local preview, native source links and methods available. Model behavior requires separate material, structural and biomechanical validation before any engineering or clinical use.

## Rigid-body interaction assumptions — 1 December 2026

The source asset supplies no verified masses, centres of mass, friction coefficients, inertia tensors or fastener data. `dynamics.js` therefore declares **relative interaction mass factors**, never measured Honda weights. They distinguish light trim from larger connected assemblies; the factors are not presented as kilograms. Assembly mass is combined, its proxy centre of mass is weighted across members and rotational inertia uses cannon-es’s aggregate bounding-box approximation over the compound collision geometry, not a measured tensor or an integration of each member’s material distribution. Colliders use bounds/cylinders rather than concave manufacturer CAD. The chassis and stand are fixed for this inspection study. Material deformation remains an independent authored shape field, not a consequence computed by the rigid-body engine.

The existing scripted translation, fixed 90-degree resting rotation and hand-coded bounce were removed after the user identified their lack of weight. This implementation computes free-body motion, but it does not establish real extraction paths, measured breakaway loads, calibrated crash dynamics or any rider/medical consequence.

Pinned engine: **cannon-es0.20.0**, [official repository](https://github.com/pmndrs/cannon-es), [Body documentation](https://pmndrs.github.io/cannon-es/docs/classes/Body.html), [World documentation](https://pmndrs.github.io/cannon-es/docs/classes/World.html). Official npm distribution is vendored locally with its unmodified [MIT license](./vendor/CANNON-LICENSE) and [download/hash/bundle ledger](./vendor/cannon-provenance.json). Module346,256bytes; gzip74,553bytes. No existing app engine provided rigid-body inertia/contact, so this replaces the incomplete hand-authored motion without a new npm dependency tree or external runtime service. It is scoped to this static application and does not enter the Next.js route bundle.

## Medical evidence bridge — 3 December 2026

An embedded captured scene may send its timestamp and authored model observations to the same-origin portfolio review workspace. The parent accepts only the expected iframe source and a bounded, validated payload. No image or clinical finding is transferred. Subsequent model edits mark the receipt stale. Clinical evidence statuses remain independent throughout. The standalone viewer links to the checklist without transferring its receipt. No storage or patient entry is added. This bridge is an information-design demonstration, not an injury model or clinical decision system.
