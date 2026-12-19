import { IntervalFigure } from "@/components/IntervalFigure";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SeizeFreezeHomeFeature } from "@/components/SeizeFreezeHomeFeature";
import { links } from "@/content/links";
import { profile } from "@/content/profile";
import { siteUrl } from "@/lib/site";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: { absolute: "Arjan Singh Puniani | Neural Engineering & Research Software" },
  description: profile.intro,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    title: "Arjan Singh Puniani | Neural Engineering & Research Software",
    description: profile.intro,
    images: [
      {
        url: "/images/hero/arjan-headshot.webp",
        width: 1059,
        height: 1485,
        alt: "Portrait of Arjan Singh Puniani",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Arjan Singh Puniani | Neural Engineering & Research Software",
    description: profile.intro,
    images: ["/images/hero/arjan-headshot.webp"],
  },
};

export default function Home() {
  return (
    <div className={styles.home}>
      <section className={`${styles.wrap} ${styles.intro}`} aria-labelledby="intro-title">
        <div className={styles.introGrid}>
          <div>
            <h1 id="intro-title">Arjan Singh<br />Puniani</h1>
            <p className={styles.introLead}>I’m a neural engineer building tools for research and medical education.</p>
            <p className={styles.introBody}>At the University of Pittsburgh, I redesigned a <Link href="/work/bci-calibration">calibration task</Link> for implanted brain–computer interfaces. In <Link prefetch={false} href="/work/vector-ekg-reasonos/demo">ReasonOS</Link>, I built a way to trace an ECG interpretation back to the measurements behind it.</p>
            <nav className={styles.introLinks} aria-label="Introduction">
              <a className={styles.primaryLink} href="#selected-work" data-analytics-event="hero_project_click">Selected work</a>
              <Link href="/research#publications">Publications</Link>
              <Link href="/cv">View CV</Link>
            </nav>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/hero/arjan-headshot.webp" alt="Arjan Singh Puniani" width={1059} height={1485} priority sizes="(max-width: 600px) 92px, (max-width: 1000px) 240px, 280px" />
            <figcaption><span>American Canyon, CA</span><Link href="/about">About me</Link></figcaption>
          </figure>
        </div>
      </section>

      <section className={`${styles.wrap} ${styles.work}`} id="selected-work" aria-labelledby="work-heading">
        <header className={styles.sectionHead}>
          <h2 id="work-heading">Selected work</h2>
          <Link href="/work">All projects</Link>
        </header>

        <article className={styles.study} aria-labelledby="study-title">
          <Link href="/work/bci-calibration" aria-label="View the BCI calibration experiment">
            <Image src="/images/home/bci-calibration.webp" alt="Calibration game running on a monitor in the Pitt research lab" width={1200} height={676} decoding="sync" priority sizes="(max-width: 760px) 100vw, 48vw" />
          </Link>
          <div>
            <p className={styles.eyebrow}>Pitt RNEL · Working manuscript</p>
            <h3 id="study-title"><Link href="/work/bci-calibration">Gamified BCI calibration</Link></h3>
            <p>Could we make a repetitive sensory test more engaging without changing what it measures?</p>
            <p>Three participants tried both versions. Each reported higher engagement on at least two survey items. We found no significant overall change in detection thresholds, but the study could not establish equivalence.</p>
            <Link className={styles.textLink} href="/work/bci-calibration">Inspect the experiment and findings</Link>
          </div>
        </article>
        <SeizeFreezeHomeFeature />

        <article className={`${styles.study} ${styles.interval}`} aria-labelledby="interval-title">
          <IntervalFigure />
          <div>
            <p className={styles.eyebrow}>Research software · ECG measurement</p>
            <h3 id="interval-title"><Link href="/work/vector-ekg-reasonos">ReasonOS</Link></h3>
            <p>What happens to a note when someone edits the measurement behind it?</p>
            <p>Move one marker 60 milliseconds earlier and it misses the second peak. I built ReasonOS to keep both measurements and flag the original note for review. You can follow each change back to the recorded signal.</p>
            <Link prefetch={false} className={styles.textLink} href="/work/vector-ekg-reasonos/demo">Try the revision on this ECG</Link>
          </div>
        </article>

        <div className={styles.supportingGrid}>
          <article className={`${styles.supporting} project-tile`} aria-labelledby="atlas-home-title">
            <a className={styles.supportingImage} href="/atlas" aria-label="Open BODY//ATLAS">
              <Image src="/images/home/body-atlas-current.webp" alt="Current BODY//ATLAS interface showing the anatomical body surface, intervention locations, and original-source records" width={1600} height={1100} sizes="(max-width: 600px) 100vw, 48vw" />
            </a>
            <p className={styles.eyebrow}>Research software · Design &amp; development</p>
            <h3 id="atlas-home-title"><a href="/atlas">BODY//ATLAS</a></h3>
            <p>Explore medical interventions through anatomy, original FDA records, and linked research. Open an entry to inspect its evidence and limitations.</p>
            <Link className={styles.textLink} href="/work/body-atlas">How I linked anatomy to source records</Link>
          </article>
          <article className={styles.supporting} aria-labelledby="reviews-title">
            <p className={styles.eyebrow}>Computational neuroscience · 2025</p>
            <h3 id="reviews-title">Conscious active inference</h3>
            <p>Michael C. Wiest and I co-authored two theoretical reviews. We asked how a physical system might evaluate possible futures and how perception might unfold in discrete cycles.</p>
            <p>The papers propose quantum mechanisms. Neither demonstrates that neurons use them.</p>
            <Link className={styles.textLink} href="/research#publications">Read the papers and correction</Link>
          </article>
        </div>
        <article className={`${styles.ortho} project-tile`} aria-labelledby="ortho-home-title">
          <header className={styles.projectHeading}>
            <div><p className={styles.eyebrow}>hospitalSIM · Interactive medical education</p><h3 id="ortho-home-title"><a href="/hospitalsim/ortho/index.html">ORTHO Lab</a></h3></div>
            <a className={styles.primaryLink} href="/hospitalsim/ortho/index.html" data-analytics-event="view_project">Try the fracture case</a>
          </header>
          <figure className={styles.orthoImage}>
            <a href="/hospitalsim/ortho/index.html" aria-label="Open ORTHO Lab’s interactive fracture case">
              <Image src="/images/home/ortho-lab-capture.webp" alt="Actual ORTHO Lab interface: a clamp at a displaced femur fracture, with front and side views and alignment controls" width={2440} height={1618} sizes="(max-width: 1224px) 100vw, 1224px" />
            </a>
            <figcaption>Aligning a displaced femur fracture in ORTHO Lab</figcaption>
          </figure>
          <div className={styles.projectDetails}>
            <p className={styles.projectSummary}>An interactive 3D case for exploring fracture alignment, fixation, and imaging in two views.</p>
            <div><p>I built the case around a displaced femur fracture. Move and rotate the clamp, compare projections, seat the nail, and review the result.</p><p className={styles.scopeNote}>Educational simulation. Gestures and thresholds are game rules, not operative guidance.</p></div>
            <dl className={styles.facts}><div><dt>My work</dt><dd>Design &amp; development</dd></div><div><dt>Stage</dt><dd>Playable prototype</dd></div></dl>
          </div>
        </article>

        <nav className={styles.moreWork} aria-label="More of my work">
          <Link href="/research">Publications &amp; research</Link><Link href="/playground">Games &amp; experiments</Link><Link href="/cv">Curriculum vitae</Link>
        </nav>
      </section>

      <section className={styles.contact} aria-labelledby="contact-heading">
        <div className={`${styles.wrap} ${styles.contactGrid}`}>
          <h2 id="contact-heading">Contact</h2>
          <div className={styles.contactLinks}><a href={links.email}>{profile.email}</a><Link href="/contact">Contact form</Link><a href={links.resume} download>Download résumé (PDF)</a></div>
        </div>
      </section>
    </div>
  );
}
