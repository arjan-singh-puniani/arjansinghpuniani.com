# Fresh independent review of weighted-pull correction

Disposition: **Ship**. The reviewer found that this correction materially addresses the hollow/weightless complaint; no mandatory fix batch. The preceding rejected visual verdict played no role.

Inspected final1440/1024/390/320 contact layouts, mobile capture, latest desktop/mobile weighted holds/resting states and sampled actual motion sequence, plus solver integration, disclosures and result files. Independently exercised an engine grab/release on the local production build: authored mass16,0.451model-unit held lag, off-centre rotational response, changing quaternion after release, eventual sleep with zero velocity and0pageerrors. Capture blocked movement, then preserved actual renderer output and motion-model provenance and focused the paper. These are authored-factor/model-coordinate traces, not Honda measurements.

Findings: spring force acts at the material point; connected children contribute aggregate mass and weighted proxy COM; release retains solver momentum; stand/floor/fixed-bike/free-part proxies collide; visible stand explains the fixed chassis; source/time/unknowns/rider independence and stale-copy protections remain intact. Native layouts and the Motion/Compound rigid body inspector are coherent.

Precision: cannon-es rotational inertia uses an aggregate bounding-box approximation. MODEL.md now names this explicitly; it is not per-member material integration or a measured tensor.

Limits: reviewed sampled frames, not real-time video playback; independently checked the live local build without rerunning the full build/test suite. No physical-device, calibrated mechanical or clinical validation. Simplified colliders/inertia can yield approximate contacts or resting poses. Automated design detector remains unavailable.
