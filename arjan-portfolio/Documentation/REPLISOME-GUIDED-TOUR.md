# REPLISOME guided tour

Prepared locally from main `42709da8730a27fc743852b1282774e572f4017c`.
The live build manifest matched that commit before this work. REPLISOME had not
received the interrupted guided-tour change; its last functional release was
`548a583e` (PR #18), followed by the styling cleanup `7bbd7dc4`.

## Result

Watch now starts still with an orientation to the fork. One primary action
starts a seven-checkpoint sequence: orientation, opening DNA, making the starter,
loading PCNA, extending the fragment, processing the primer, and sealing the nick.
Each reaction stops at the fixed-step engine boundary. The explanation and
result stay on the same step until the student continues. Back and replay are
available; Explore and Play can be entered at any time.

The molecule and instruction panel occupy separate regions. The large in-scene
hero and persistent counters were removed. Counters remain in Settings. On
phones the current instruction sits below the molecule and its primary action
stays visible while long text scrolls. Entering a new step resets that scroll.
The camera follows the relevant enzyme; only the proteins needed for that handoff remain visible during the tour.
Decorative particles are hidden. Protein colors and structural provenance remain.

Explore retains running enzyme removal, physical dragging, docking and causal
consequences. It names the selected molecule and its role, rather than changing
the heading to an unrelated reaction. Replay controls are disclosed on request.
Play retains all primer/clamp/polymerase/base-pair/processing/ligation actions.
The MCAT lens is still available, including in the phone Settings panel.

## Implementation and scope

The simulation engine and its biological state transitions are unchanged.
`src/guide/chapters.ts` bounds playback against its existing reaction times.
The guided scene follows fragment 1 through maturation, even when the ordinary
continuous simulation has spawned a subsequent fragment. Settings, sources and
the reasoning studio pause playback and preserve its previous state on return.
Changing modes does not carry an old panel's pause into a new game.

The model remains a structure-informed educational illustration. Paths and
timing are authored, not measured atomic trajectories. The tour does not measure
MCAT readiness or student learning outcomes.

No dependencies were added. Portfolio changes are limited to REPLISOME copy,
its static bundle, and the REPLISOME QA tools. Existing dirty checkouts
were preserved. No remote branch was pushed, no PR opened, and no deployment
requested.

## Validation

Passed: 41 simulation/unit tests; the 28-case Chrome/WebKit source suite;
10 subsequent tour/motion cases; two Settings-to-game regression cases; and
two inspector/focus/context-restoration cases. The rebuilt static bundle also
passed six reasoning-studio cases and four complete-tour cases, including
WCAG scans, with no runtime or HTTP errors. Static asset hashes match the
build manifest. The companion delivery report records the evidence paths.
Before any future release, run the full portfolio verification against its exact
current dependencies, review the embedded result, and deploy only after approval.
Physical iPhone GPU/thermal behavior, VoiceOver, and student usability remain
unverified. Browser automation demonstrates function and layout, not learning.
