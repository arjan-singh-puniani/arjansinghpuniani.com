# Interrupted crew correction restored on current main

Base: `42709da8730a27fc743852b1282774e572f4017c` (GitHub main fetched 6 December 2026). Restored source: `d7a95d678e3a462dec23663d34879774b7bef4a1`, cherry-picked without conflicts as `70643da8a65df930fbb93e1d68cf59a1bdd35d66` on `codex/pit-crew-finish-20261206`.

Neither main nor the public production assets contained the interrupted correction. Production `crew.js` SHA-256 was `927e56ac9d6a6a11ec8bd8a0f70c23e63ce5a57e0ed1d88e29dafcf2989589a1`; `world.js` was `3c86fc7a2e0412ef94fae43fbf09e67b6b56271de36673a43f7a3e6e9da25fa1`. Both matched the fetched main files exactly. The isolated correction changes those hashes to `4bf5710e2aa9876392a739577225b978b1202ecaba9d0b9a10a0ad5e6e02d917` and `74ba960869572204af5106d8a19800e470f9fe8d746f5dd562a80f1703e21e76` respectively. Subsequent main styling changes were preserved.

The correction coordinates support transfer, elbow hinges, tire lifting and handler rise, body-relative hand release, stride-sized foot lift, and jack engagement. It adds no dependencies or product controls. The desktop checkout and production were left untouched; no branch was pushed or released.

## Crew animation verification

- Fresh rendered-matrix scan: 3,504 frames at 120 Hz over coordinated, gun-delay, position-error and unsecured-wheel cases. All four pass the existing capsule clearance and discontinuity assertions. No crew/crew or non-grip limb/tire intersections exceed the 5 mm tolerance.
- Seven crew checks pass, including fixed link lengths, tire grip contact, planted feet and repeatable seeking. Maximum measured planted-foot drift is below `1e-15 m`.
- Reviewed all three 4 fps filmstrips from a fresh 11.896-second uninterrupted direct-canvas recording. The recorded sequence reaches `RELEASED`, then stops with Auto sequence disabled.
- Separate evidence-only motion review: **ship within the supplied desktop evidence scope**. No observable material correction was requested. This is not certification of realistic human movement or every video frame.
- Reduced-motion before/after images retain the same pose; the source clock remains zero and playback remains paused. The idle renderer emitted no video frames, so the 110-byte reduced recording is not a playable review artifact. Still images and the automated idle-render check establish this behavior.

## Site build verification

- Clean lockfile install, 334 tests across 41 files, targeted ESLint with `--no-ignore`, and the Next.js production build pass.
- All 33 cinematic browser checks pass against the built Next.js site, including recorded telemetry, retention safety hold, camera continuity, viewport overflow at 320/390 px, automated WCAG checks, reduced-motion startup, offscreen GPU suspension and unavailable-resource recovery.
- Five wheel-alignment, 13 exterior pit-lane and 54 portfolio/engineering integration checks pass. Together with the crew and cinema suites, this is 112 successful browser checks, with no application exceptions in those reports.
- Early concurrent browser runs had a loading timeout and replay-clock assertion failure. A subsequent static-server run reached 28 cinematic checks but timed out on a fresh reduced-motion context. The complete cinematic run passed against the built Next.js server; the unsuccessful runs are documented here and are not counted as passes.

## Remaining gates

Publishing remains a separate step: rebase/check the exact branch against main at release time, run deployment preview checks, then verify production asset hashes after an authorized release. No deployment occurred in this pass.

The crew remains procedural and stylized. Capsule proxies do not prove triangle-level or self-collision clearance. The visual reviewer sampled at 4 fps; brief defects between samples can escape that review. Physical-phone performance, professional pit-crew review and manual screen-reader testing were not checked. No admissions outcome or objective “11/10” rating is claimed.
