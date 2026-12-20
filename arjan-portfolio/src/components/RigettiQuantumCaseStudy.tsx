import Link from "next/link";

const systemLayers = [
  {
    index: "01",
    title: "Room-temperature control",
    body: "Clocking, waveform generation, microwave synthesis, flux control, digitization, and field-programmable gate array logic coordinate the experiment.",
  },
  {
    index: "02",
    title: "Cryogenic chain",
    body: "Nested thermal stages, shielding, supports, feedthroughs, and wiring carry signals toward a millikelvin environment.",
  },
  {
    index: "03",
    title: "Processor interface",
    body: "An original processor close-up shows capacitive pads, Josephson junctions, a coupling bus, resonators, interconnects, and a cold package.",
  },
  {
    index: "04",
    title: "Drive and readout",
    body: "A complex-valued simulator links one to three qubits, exact gate matrices, Bloch geometry, compiled pulses, and seeded readout statistics.",
  },
];

export function RigettiQuantumCaseStudy() {
  return (
    <article className="rq-case">
      <header className="rq-hero">
        <div className="shell">
          <p className="rq-kicker">Rigetti Computing / 2013–2015</p>
          <h1>Quantum systems operations</h1>
          <p className="rq-deck">At Rigetti, I used to go to tech conferences looking for people who could use a quantum computer. Years later I built this model so you can follow a signal from a room-temperature instrument all the way down to a qubit and back.</p>
          <dl className="rq-facts">
            <div>
              <dt>Documented role</dt>
              <dd>Chief of Staff</dd>
            </div>
            <div>
              <dt>Company context</dt>
              <dd>Early-stage quantum computing</dd>
            </div>
            <div>
              <dt>Interactive artifact</dt>
              <dd>Independent educational model · 2026</dd>
            </div>
          </dl>
        </div>
      </header>

      <section className="rq-boundary">
        <div className="shell">
          <strong>Artifact context</strong>
          <p>I worked at Rigetti from 2013 to 2015. I built this model independently in 2026.</p>
        </div>
      </section>

      <section className="rq-lab rq-section" aria-labelledby="rq-lab-title">
        <div className="shell">
          <div className="rq-section-head">
            <div>
              <p className="rq-index">01 / Interactive system</p>
              <h2 id="rq-lab-title">
                Quantum computation laboratory
              </h2>
            </div>
            <p>Assemble the system in twelve steps, then run a Bell experiment or build your own circuit. Watch the state and control pulses change with each gate.</p>
          </div>
          <div className="rq-frame-shell">
            <iframe
              title="Interactive educational model of a superconducting quantum computer"
              src="/quantum-computer-lab/index.html"
              loading="eager"
              sandbox="allow-scripts allow-same-origin allow-top-navigation-by-user-activation"
              allow="fullscreen"
            />
          </div>
          <div className="rq-lab-actions">
            <p>You can use a keyboard or touchscreen, reduce motion or read the HTML cutaway. Full screen gives you more room.</p>
            <a
              href="/quantum-computer-lab/index.html"
              target="_blank"
              rel="noreferrer"
            >
              Open the full-screen laboratory ↗
            </a>
          </div>
        </div>
      </section>

      <section className="rq-section rq-context">
        <div className="shell rq-two-column">
          <p className="rq-index">00 / The operating role</p>
          <div>
            <h2>My operations role at Rigetti</h2>
            <p className="rq-lede">As chief of staff, I worked on company operations, investor communications and planning. I didn’t design Rigetti’s processors, cooling equipment or controls.</p>
            <p>I built this simulation independently. It contains no confidential designs and isn’t a Rigetti product.</p>
          </div>
        </div>
      </section>

      <section className="rq-section rq-system">
        <div className="shell">
          <p className="rq-index">02 / System anatomy</p>
          <h2>Components in the educational model</h2>
          <div className="rq-system-grid">
            {systemLayers.map((layer) => (
              <article key={layer.index}>
                <span>{layer.index}</span>
                <h3>{layer.title}</h3>
                <p>{layer.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="rq-section rq-record">
        <div className="shell rq-two-column">
          <div>
            <p className="rq-index">03 / Record</p>
            <h2>Evidence and limitations</h2>
          </div>
          <div className="rq-record-list">
            <article>
              <span>Documented</span>
              <h3>Company operations</h3>
              <p>
                Chief of Staff at Rigetti Computing from 2013 through 2015,
                focused on early-stage operations, investor communications, and
                strategic execution.
              </p>
            </article>
            <article>
              <span>Implemented later</span>
              <h3>Interactive explainer</h3>
              <p>In 2026 I built and tested this Three.js model so you can follow the signal path.</p>
            </article>
            <article>
              <span>Connection</span>
              <h3>Model scope</h3>
              <p>The tests cover the software. The readings can’t tell you how a real quantum processor performs.</p>
            </article>
          </div>
        </div>
      </section>

      <nav className="rq-footer-nav" aria-label="Case study navigation">
        <div className="shell">
          <Link href="/work">← All work</Link>
          <Link href="/cv">View documented experience →</Link>
        </div>
      </nav>
    </article>
  );
}
