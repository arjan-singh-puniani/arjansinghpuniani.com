# APEX • service, garage and mechanical inspection

**Draft, 30 December 2026. The independent release gate remains open.** Compare the [production audit](../APEX-2/README.md) with this iteration on 583d569f. Local Chrome 159 on Apple M2, ANGLE Metal. Review the [implementation and reproduction notes](../../../docs/apex.md). No new team assets, measurements or schedules.

## Inspect the changes

- [Prior crew](../APEX-2/after/service.png) · [Fitted uniforms](after/service.png) · [Approach](after/approach.png) · [Retreat](after/clear.png). Inspect shoulders, elbows, knees, soles and the incoming rear wheel. The [first fitting](before/first-fitting.json) left as much as 38.7 mm between hand centre and the proxy wheel. Revised reach and torso lean reduced that to [6.11 mm across 1,096 samples](after/crew-report.json). Outgoing maximum 8.02 mm over 2,592 samples. The test measures distance outside a cylinder, so a hand inside also reads zero. It cannot prove convincing fingers or exclude intersections. Seek, planted feet and limb lengths passed.
- [Garage before](before/07-garage.png) · [After](garage/07-garage.png) · [Panels off before](before/08-panels-hidden.png) · [After](garage/08-panels-hidden.png). Check the floor under the tires, cabinet edges and reflections. Repeated props and the uniform finish still look synthetic.
- [Teardown](after/1440-teardown.jpg) · [Separated crank](mechanical/1440-separated.jpg) · [Mobile](mechanical/390-crank.jpg). First inspection showed the flywheel below the floor and an empty damper close-up. Raised the assembly and revised framing. [Crank checks](engine.txt) and [restoration checks](assembly.txt) cover two dead centres, separation, picking and reset. The insert illustrates a mechanism, not a complete working engine.

## Verification

523 tests passed in 68 files. Production build generated 41 routes. [Embedded checks](integration.txt) cover four widths and the hold scenario. [Visual regression](regression.json) compared 27 captures with reviewed references from the same revision. Maximum mean absolute RGB channel difference 0.74 against a threshold of 5. No reported violations in 18 automated axe scans. Local unthrottled opening LCP was 120 ms desktop and 116 ms emulated phone. CLS was 0.0065 and 0.00042. Worst sampled event was 56 ms on both. These are local observations, not field INP.

## Quality gate

Engineering self-review only. No independent approval. Numbers reflect partial coverage.

|Area|/10|Evidence and reason to hold|
|---|---:|---|
|Geometry|7|[Front](after/desktop-Front.jpg), [side](after/desktop-Side.jpg), [rear](after/desktop-Rear.jpg), [dampers](mechanical/1440-springs.jpg). Missing complete plumbing, fasteners, interfaces and internal systems.|
|Materials|6|Smoked visors, fabric folds and rough floor are visible. Suits still look stiff.|
|Lighting|7|[Garage](garage/01-hero.png) has contact shadows and filtered floor reflection. No measured light rig or full indirect bounce.|
|Environment|6|Added context in the lane and workshop. Repeated equipment and clean edges lose realism.|
|Cinematography|7|[Film](film.json) covers moving cameras. Occlusion by crew persists in some shots.|
|Animation|6|Sampled pose and grip tests pass. Repeated poses and unsimulated finger contacts remain visible.|
|Interface|7|[Opening](after/desktop-opening.jpg) and reversible isolation work. Film still has dense small controls.|
|Storytelling|7|Eight chapter captures and tested service handoff. Abrupt visual shift between studio and legacy lab.|
|Science|7|Analytic slider-crank and dead centres tested. No physical validation of loads or motion.|
|Data|8|Preserved archive and scheduler, documented illustrative geometry. No fresh independent source audit.|
|Performance|7|Bounded overlap and matched traces below. Actual phone thermals and field metrics unverified.|
|Mobile|6|Emulated portrait and landscape checked. No device or Safari signoff.|
|Accessibility|6|18 axe scans and reduced-motion coverage. Manual screen reader, contrast and target audit incomplete.|
|Reliability|7|Build, replay handoff and reversal pass. Hosted acceptance and forced GPU recovery still open.|

## Service renderer comparison

The [garage challenge](garage/report.json) reached 60.17 fps and [chase camera](film.json) 60.11 fps. Neither represents pit service. For service, seek to 30%, wait 400 ms and count changes in the WebGL render counter over 3.5 s real time. All profiles used the same Mac. Phone layouts use touch, DPR 3 and 4× CPU throttling, with the desktop GPU. Desktop used DPR 1. One trace per profile per pass, rounded submissions per second.

|Layout|[Previous](service/previous.json)|[First fitting with final meshes](service/initial.json)|[Bounded overlap](service/overlap.json)|[Final layout](service/report.json)|
|---|---:|---:|---:|---:|
|[1440 × 1000](service/1440.jpg)|32.8|30.8|59.9|59.6|
|[390 × 844](service/390.jpg)|41.7|40.8|59.0|59.4|
|[844 × 390](service/844.jpg)|35.1|34.2|59.1|57.7|

First three passes used loopback gzip snapshots. Final layout used the local Next production server with landscape first. The [original overlap](service/clash.jpg) led to a separate transport area and an assertion that action, timer, scenario controls, clock and transport clear their neighbours. Before the spacing correction the scenario panel covered 15 px of the clock panel. The revised [landscape capture](service/844.jpg) passed. Very short windows can scroll. Test smaller landscape screens and physical device input latency before promotion. An extra queued frame can increase latency. These counts measure submissions, not scanout.
