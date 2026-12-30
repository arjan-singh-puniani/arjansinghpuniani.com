# APEX 5 · Installed systems

Review on the feature branch at /playground/pit-stop. The [previous inspection](../APEX-4/README.md) documents the baseline at 11b10a5e. See also the [architecture and physics](../../../docs/apex.md), [source registry](../../../public/pit-stop-lab/apex-sources.json) and [asset record](../../../public/pit-stop-lab/assets/provenance.json). New geometry is authored for this project. No reference meshes or constructor files were imported.

### Follow the assembly

1. Compare the [previous separation](../APEX-4/after/desktop-exploded.jpg) with the [current separation](after/desktop-exploded.jpg). From the opening select Explode and Body off for the [exposed systems](systems/1440-bare.jpg). Move to zero for [installed locations](systems/1440-installed.jpg) and back to separate them again.
2. Select Systems. Compare the [installed cockpit](systems/1440-driver.jpg) to the [seat and restraints](systems/1440-0.jpg) and [steering controls](systems/1440-1.jpg). Select an individual group, then Isolate. The shift lights and display are unpowered.
3. Follow [electrical runs](systems/1440-2.jpg) into the [electronics](systems/1440-detail-13.jpg). Select a line by both endpoints. The two banks and two pickups have independent labels. Compare the [brake lines](systems/1440-3.jpg) with a [master cylinder](systems/1440-detail-19.jpg) and [transducers](systems/1440-detail-42.jpg). Neither model supplies historical pressure data.
4. Inspect the [fuel path](systems/1440-4.jpg), [hydraulic actuation](systems/1440-5.jpg) and [oil and coolant circuits](systems/1440-6.jpg). The first [filler angle](filler-before.jpg) hid the valve. The [revised camera](systems/1440-detail-43.jpg) looks into the section.
5. In [Fasteners](systems/1440-7.jpg), filter by family, select a location and choose Inspect stack. Compare the [retaining stack](systems/1440-bolt.jpg), [union](systems/1440-union.jpg) and [collar](systems/1440-collar.jpg). Download the [catalog](assembly-index.json) from the same panel. Select Locate on car to return.

### Scope of the hardware check

The index has 668 unique datums. The 520 mounting and retention entries include 142 installation points, 72 attachments, 64 closed-model references, 44 front structure points, 70 driveline points and 128 sectional wheel references. The other 148 are the two ends of 74 routes. These counts span alternative representations. They do not establish an installed bolt count. The [tests](../../../tests/apex-systems.test.js) check identity, coordinates, axes, GLB node references, typed buffer equality, finite geometry, three separation states per record, disposal and restoration. They cannot establish mechanical completeness from the catalog itself.

The section views are illustrations. They use shared joint profiles. Threads, seals, board traces, harness connections and internal mechanisms are schematic. The closed skin and sectioned components are different levels of detail. No manufacturing drawings, physical fit study, hose bend or clearance validation, electrical continuity, pressure, preload or fastening specification is available. Distributed systems float apart deliberately during inspection. The service scene retains its lighter car and original timing. No historical data, strategy code or portfolio routes were changed.

### Reproduce

From arjan-portfolio run npm test, npm run build and node_modules/.bin/next start -H 127.0.0.1 -p 8855. In a second shell run the following with Chrome available.

```sh
export PIT_STOP_URL=http://127.0.0.1:8855
export APEX_URL="$PIT_STOP_URL/pit-stop-lab/apex.html"
for task in section-bench systems-qa teardown-qa corner-qa engine-qa apex-integration apex-qa
do
  APEX_OUT="/tmp/review-$task" node "tools/pit-stop/$task.mjs" || exit 1
done
```

The standalone regression uses 1280×820 and 390×844, plus a rotated view. [Previous image differences](previous.json) are mean absolute RGB channel changes after resizing to 256×160, on a scale of 0–255. Changes above one were confined to the machine views. The current reference images were captured separately using APEX_RECORD=1. Leave the flag unset to compare. The check fails at five or higher. These numeric comparisons catch regressions but cannot grade mechanical authenticity.

For review, push the branch to the existing PR and wait for the isolated Vercel preview. Verify /playground/pit-stop, /pit-stop-lab/apex.html and /pit-stop-lab/index.html under preview authentication. Production promotion remains separate. For rollback redeploy the preceding known-good deployment or revert the installation commit and rebuild. The APEX-4 reference is preserved. No data migrations apply.

### Motion and browser checks

The [initial run](first-motion.json) recorded a 115.9 ms maximum interval on the first separation at 390 px. After moving bounding sphere calculation into the geometry builders, the [repeat](motion.json) recorded 101.6 ms. Desktop moved from 43.3 to 55.1 ms. The [prior revision](../APEX-4/motion.json) recorded 90.0 and 47.7 ms. These single-run differences include noise. The new model has a first-use cost and the measurements do not establish a consistent speedup.

On the Apple M2, Chrome 159 with Metal, section-bench waits 1.5 s after ready and samples requestAnimationFrame callbacks for 1.35 s per interaction. The 390×844 profile uses DPR 3, touch and 4× CPU slowdown. Desktop uses 1440×844 at DPR 1. The maximum intervals on close and repeat opening were 25.3 and 24.0 ms at 390 px and 18.9 and 22.7 ms on desktop. All trials reached the requested endpoint. These are callback intervals, not GPU frame times or measurements on a physical phone.

The [synthetic run](synthetic.json) reported shift totals of 0.122 and 0.247. A mobile PerformanceObserver trace identified changes to the panel content, inventory, connection list and selectors during scripted selectOption calls. Chrome did not mark those calls as recent user input. The [interactive run](regression.json) uses clicks on the Systems menu and keyboard selection to leave it. The observer still sums shifts without recent input over the entire visit. Both reports are retained. No layout shifts were filtered out by element. The two tests use different input methods, so the difference is not a rendering optimization.

Targets for local smoke testing are LCP below 2500 ms, event durations at or below 200 ms, shift at or below 0.1 and approximately 60 and 30 FPS respectively. Browser timings cover a local production server without network or CPU throttling in apex-qa. Worst event is the largest observed Event Timing interaction duration. It is not field INP. Callback frequency measures the first 1.5 seconds after ready. These figures do not establish public network performance or mobile GPU throughput.

### Acceptance review

The [coupling before](spline-before.jpg) faced the back of the flange. The [new view](systems/1440-detail-10.jpg) shows the splines and contacts together. After this last camera-only change the isolated steering view and exported catalog were checked again at four widths. All 46 desktop isolated views are under systems, numbered by the part ID in assembly-index.json.

These are internal review scores, not independent certification. No category is signed off at 10. The broader crew and garage work is documented in [APEX 3](../APEX-3/README.md).

|Category|Score|Evidence and outstanding check|
|---|---|---|
|Geometry|8/10|The [installed view](systems/1440-installed.jpg) and 46 isolates show internal structure. Common fastener profiles and schematic fittings remain. No tolerance study.|
|Materials|7/10|[Shaft and contacts](systems/1440-detail-10.jpg) separate metal, polymer and plated parts. Hoses, fabric and boards still have limited surface variation.|
|Lighting|7/10|Highlights and ground shadows in [actuation](systems/1440-5.jpg). Fine wires lose contrast at a distance.|
|Environment|6/10|The pale inspection stage separates dark parts. Garage realism was not reevaluated under different lights in this pass.|
|Cinematography|8/10|Two inspected camera corrections above. Whole-circuit framing naturally makes small fittings hard to see.|
|Animation|7/10|Repeatable endpoints and return checks. Service offsets are illustrative. No disassembly sequence or interference certification.|
|Interface|8/10|System shortcuts, group selection, isolation and reversible hardware navigation. The long index still benefits from filtering.|
|Storytelling|7/10|Named endpoints connect cockpit, controls and actuators. Cross-system tracing is manual.|
|Science|7/10|Explicit coordinate conventions and model limits. Sections explain topology and make no claim to simulate fluid or electrical transients.|
|Data|8/10|Source registry, JSON export and identity tests. Estimated hardware locations cannot be independently reconciled to constructor drawings.|
|Performance|7/10|Recorded local timings and first-use stall. No low-end device or field INP measurement.|
|Mobile|7/10|[320 portrait](systems/320-full.jpg), [390 portrait](systems/390-1.jpg) and [landscape](systems/844-4.jpg) exercised in Chrome. Physical phones remain untested.|
|Accessibility|7/10|Keyboard entry, component alternatives, reduced motion, disabled WebGL and 34 automated scans. Screen reader, switch control and manual contrast review still open.|
|Reliability|8/10|Worker fallback, missing GLB, script and archive, embedded handoff, export and reassembly tested. Long-session GPU recovery and authenticated preview acceptance remain open.|

### Final local run

Production build and scoped ESLint passed. [Vitest](tests.txt) passed 530 tests in 70 files. [Browser results](browser.txt) include four viewport sizes, every part, all 74 route selections at desktop width, hardware families, exact catalog export, the 320 px worker fallback, reassembly and archive handoff. 27 image comparisons passed with a maximum mean channel difference of 0.554. 34 axe scans returned zero violations under the selected tags.

|Chrome 159, local host|LCP ms|Observed shift sum|Worst event ms|Early callbacks per second|
|---|---|---|---|---|
|1280×820|144|0.00041|112|54.0|
|390×844|108|0.00059|80|54.0|

For the last camera check, select Steering controls, then Spline & contacts and Isolate. The exported JSON must equal assembly-index.json. The isolated [320 px](systems/320-detail-10.jpg), [390 px](systems/390-detail-10.jpg) and [landscape](systems/844-detail-10.jpg) captures include that change.
