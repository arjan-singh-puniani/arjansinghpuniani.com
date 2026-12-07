import type { Metadata } from 'next';
import { atlasPath } from '@/lib/deployment';
import TremorLab from './TremorLab';
import './tremor.css';

export const metadata: Metadata = {
  title:'Essential tremor learning lab | BODY//ATLAS',
  description:'Explore thalamic anatomy, compare stimulation and ablation, and appraise dated original FDA and trial evidence.',
};

export default function TremorPage() {
  return <div className="learning-lab">
    <a className="skip-link" href="#lab-content">Skip to content</a>
    <header className="lab-nav"><a className="lab-brand" href={atlasPath('/')}>BODY<span>//</span>ATLAS</a>
      <nav aria-label="Learning navigation"><a href={atlasPath('/')}>Explore Atlas</a><a href={atlasPath('/pilot')}>Evidence workbench</a></nav>
    </header>
    <main id="lab-content">
      <header className="lab-intro"><h1>Essential tremor: one target, two mechanisms.</h1>
        <p>Explore where the thalamus sits, distinguish an implanted stimulator from focused ultrasound, and decide what the original evidence can actually support.</p>
        <details><summary>What you’ll practice</summary><ul><li>Separate the intended target from the hardware’s physical placement.</li><li>Interpret original FDA decisions, later supplements and trial comparators.</li><li>Take an unanswered question into a source-linked evidence worksheet.</li></ul></details>
        <p className="lab-limit">Formative learning for students, educators and researchers. No patient-specific advice.</p>
      </header>
      <TremorLab />
      <noscript><section className="lab-section"><h2>Read the original evidence without JavaScript</h2><p>The interactive lab requires JavaScript. You can still inspect the primary sources and download the existing workbench example.</p>
        <ul><li><a href="https://www.accessdata.fda.gov/cdrh_docs/pdf/P960009B.pdf">Activa original FDA summary</a></li><li><a href="https://www.accessdata.fda.gov/cdrh_docs/pdf15/p150038b.pdf">ExAblate original FDA summary</a></li><li><a href="https://pubmed.ncbi.nlm.nih.gov/27557301/">Elias et al. original study</a></li><li><a href={atlasPath('/pilot#example')}>Source-linked workbench example</a></li></ul>
      </section></noscript>
    </main>
  </div>;
}
