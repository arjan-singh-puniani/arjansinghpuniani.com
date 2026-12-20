export function AtlasResearchCaseStudy() {
  return <>
    <section aria-labelledby="atlas-investigation"><h2 id="atlas-investigation">An investigation, from anatomy to evidence</h2>
      <p>How do two treatments for essential tremor differ? In this lesson, you’ll find the thalamus, compare electrical stimulation with focused ultrasound and check the original FDA records for Activa and ExAblate. Each practice question includes an explanation.</p>
      <p>You can open the same FDA records in a research worksheet. I made that a separate step so you won’t lose a comparison you’ve already started. Compare the original decisions with later changes, save open questions and export your sources.</p>
      <p><a className="text-link" href="/atlas/learn/tremor">Try the essential-tremor lab</a> · <a className="text-link" href="/atlas/pilot">Open the evidence workbench</a></p>
    </section>
    <section><h2>Engineering decisions that protect interpretation</h2><ul>
      <li>I keep a dated record of each claim and quiz explanation, with the source passage and its limits. A file check flags changes without overwriting the earlier copy.</li>
      <li>The lab reuses the licensed HRA brain. Optional loading avoids fetching the approximately 12 MB geometry before a learner requests it. Camera presets and isolation reveal depth; a 2D relationship diagram remains usable when WebGL or geometry fails.</li>
      <li>The worksheet has its own search and draft recovery. Your answers stay on your device, out of shared links. You can download them separately.</li>
      <li>The Atlas application and portfolio use separate Next.js builds. A checked static export and explicit route rewrite integrate the learning route while preserving the standalone app and hosted source endpoints.</li>
    </ul></section>
    <section><h2>Claims deliberately rejected</h2><ul>
      <li>The model shows the thalamus. It doesn’t distinguish the VIM nucleus, so I left out the target marker and surgical path.</li>
      <li>The selected randomized ultrasound study used a sham comparator. It does not establish superiority to DBS.</li>
      <li>P150038/S037 concerns Parkinson’s disease and pallidothalamic tractotomy. Its later date does not turn it into an updated essential-tremor VIM indication.</li>
      <li>A correct answer here doesn’t establish clinical competence. The opening and closing questions differ, so a change in score can’t tell us how much someone learned.</li>
    </ul><p><a className="text-link" href="/atlas/learning/tremor-sources.json">Inspect the versioned primary-source ledger</a></p></section>
    <section><h2>What remains to be measured</h2>
      <p>Engineering checks exercise claim traceability, source identity, exports, draft preservation, keyboard access and geometry failure. They are not independent clinical adjudication or evidence of learning effectiveness. Development and test authoring use AI assistance; source inspection and automated review do not substitute for an independent specialist.</p>
      <p>Next I’d like to watch a learner and an educator use the lab. Can they finish without help and verify the sources? I’ll track time, errors and accuracy. I also want to ask an R&amp;D team whether the export helps with a real review and whether they’d pay for a brief. I have no learning outcomes, paying customers or clinical results to report.</p>
    </section>
  </>;
}
