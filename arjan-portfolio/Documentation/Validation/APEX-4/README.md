# APEX • mechanical separation review

Draft iteration on 158c4d3d. [Earlier gate](../APEX-3/README.md) · [Architecture and equations](../../../docs/apex.md) · [Source registry](../../../public/pit-stop-lab/apex-sources.json)

## Visual comparison

|View|Previous|Revised|
|---|---|---|
|Full assembly|[Body panels and wheels](../APEX-3/after/1440-teardown.jpg)|[Staged teardown](studies/1440-teardown.jpg)|
|Powertrain|[Basic insert](../APEX-2/embedded/1440-powertrain.jpg)|[Separated driveline](studies/1440-powertrain.jpg)|
|Wheel corner|[Closed](studies/1440-closed.jpg)|[Twelve groups](studies/1440-corner.jpg) · [Rotor](studies/1440-rotor.jpg)|
|Transmission|[Together](studies/1440-Gearbox-closed.jpg)|[Clutch and shafts](studies/1440-Gearbox.jpg) · [Pair 8](studies/1440-pair.jpg)|
|Valve gear|[Together](studies/1440-Valve-closed.jpg)|[Two banks](studies/1440-Valve.jpg)|
|Small displays|[390 px](studies/390-teardown.jpg)|[320 px](studies/320-teardown.jpg) · [Corner](studies/390-corner.jpg) · [Gears](studies/390-pair.jpg)|

Full separation reveals the Wheel corner shortcut. In The machine, select a component from the list to examine the driveline, camshafts or gear pairs. In Gearbox and clutch, reassemble and select Isolate pair, then change the input angle. With 27 driving teeth and 17 driven teeth, 180° produces −285.9°. The static exploded layout preserves this ideal angular relationship.

## Review loop and checks

Initial inspection showed the brake travelling in one piece. The first revision replaced it with a common detailed corner. The rotor then touched the camera controls and a cooling core was clipped in the isolated powertrain. Changed the camera fit, replaced the block insert with the crank and valve assembly, separated rims from tires and added the transmission. Close inspection showed square teeth and retention pins crossing the swept rotor. Replaced the squares with sampled involute profiles and moved the pins above the rotor. The 320 px shortcut covered part of the figure caption. Removed the secondary caption at that width while fully separated and added a bounding-box assertion.

- Local production build, Apple M2 and Chrome 159 with Metal. See [regression results](regression.json) for local timings, viewport profiles, 27 image comparisons and 18 automated accessibility scans. These scans cover chapter entry states. They do not certify every subview. The previous front screenshot exceeded the original RGB threshold after adding the inspection control. [Cross-version differences](previous.json) show the changes concentrated in the machine chapter. References were renewed after inspection and the threshold stayed at 5.
- The corner browser test exercises all twelve group selections, pixel restoration after seeking, separated and closed views and all eight gear ratios at 1440 and 390 CSS pixels. Teardown tests cover full reassembly and keyboard input at 1440, 390 and 320. Embedded checks cover four widths, selection, archived telemetry and the safety-hold handoff.
- Unit checks cover gear pitch, tooth count, angular ratios, pin radius, group displacement, return transforms and shaft spacing. A pointwise geometry check cannot guarantee collision-free motion.

## Release decision

Still short of the benchmark. Mechanical detail is uneven. The wheel corner and transmission have independently inspectable interfaces. The cockpit, fuel system, hydraulics, fastener inventory and wiring are incomplete. Shells and multiple surfaces remain batched. The sectional renderer substitutes a generic front corner at all four mounts and uses a fixed separated crank pose. Its paths illustrate relationships and do not constitute build instructions. Gear roots, spring geometry, tolerances, oil galleries and material properties are schematic. There is no verified team CAD or independent engineering signoff. The racing film uses its lighter geometry. The extra generated geometry increases first-use work. Local desktop emulation cannot establish physical mobile performance. No production promotion.

The local production build passed. Vitest passed 526 tests across 69 files. The final browser run passed the comparison suite, the 18 axe scans, the corner and teardown checks, and a forced WebGL failure that exercised the rotor explanation and gear ratio at 180°.

### Motion follow-up

Run tools/pit-stop/section-bench.mjs against APEX_URL. Chrome 159, Apple M2, Metal, local Next production server. Wait 1.5 seconds after ready. Record animation frame intervals for 1.35 seconds from each click on Explode, Reassemble, Explode. Touch portrait 390 × 844 at DPR 3 uses 4× CPU throttling. Desktop 1440 × 844 uses DPR 1. Frame callbacks are a signal of main-thread stalls, not GPU presentation times. With synchronous construction, the largest first-run gaps were 183.9 and 85.8 ms respectively. With geometry prepared by a module worker, [one local trace](motion.json) recorded 90 and 47.7 ms. The first transition still stutters. The second explosion had maximum gaps of 23 and 21.3 ms. These are single observations, without device or thermal validation. The desktop test also picked the rotor by clicking its visible rim.

After the worker change, 22 matching study captures were byte-identical to their pre-worker references. The 390 px corner test explicitly disabled Worker. All 526 unit tests passed again.
