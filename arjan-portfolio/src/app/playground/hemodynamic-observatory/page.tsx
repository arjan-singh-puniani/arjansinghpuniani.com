import type { Metadata } from "next";
import Link from "next/link";
import { siteUrl } from "@/lib/site";
import styles from "./hemodynamic-observatory.module.css";

export const metadata: Metadata = {
  title: "Hemodynamic Observatory — Carotid Flow",
  description:
    "See how a narrowing changes blood flow in a simulated carotid artery. The model uses synthetic anatomy and simplified flow equations.",
  alternates: { canonical: "/playground/hemodynamic-observatory" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/playground/hemodynamic-observatory`,
    title: "Hemodynamic Observatory | Arjan Singh Puniani",
    description:
      "Follow blood through a simulated narrowing in the carotid artery. Compare speed, pressure and shear along the vessel wall.",
    images: [
      {
        url: "/hemodynamic-observatory/preview.png",
        width: 1440,
        height: 1200,
        alt: "Hemodynamic Observatory showing synthetic reduced-order flow through a stenosed carotid artery",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hemodynamic Observatory | Arjan Singh Puniani",
    description: "See where blood speeds up and circles back in a simplified model of a narrowed carotid artery.",
    images: ["/hemodynamic-observatory/preview.png"],
  },
};

export default function HemodynamicObservatoryPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Hemodynamic Observatory",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    url: `${siteUrl}/playground/hemodynamic-observatory`,
    description:
      "This simplified model shows how blood moves through a narrowed carotid artery. The artery and flow data are synthetic.",
    author: {
      "@type": "Person",
      "@id": `${siteUrl}/#arjan-singh-puniani`,
      name: "Arjan Singh Puniani",
      url: siteUrl,
    },
    isAccessibleForFree: true,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />

      <header className={styles.hero}>
        <div className={`shell ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <Link className={styles.backLink} href="/playground">
              ← Playground
            </Link>
            <p className="eyebrow">Hemodynamic Observatory · Cardiovascular mechanics</p>
            <h1>Hemodynamic Observatory</h1>
            <p className={styles.deck}>What happens to blood as it squeezes through a narrow stretch of artery? Rotate the model, pause the heartbeat and look inside.</p>
            <div className={styles.actions}>
              <a
                className="button"
                href="/hemodynamic-observatory/index.html"
                target="_blank"
                rel="noreferrer"
              >
                Open full-screen observatory ↗
              </a>
              <a className={styles.textLink} href="#observatory">
                Inspect the model ↓
              </a>
            </div>
          </div>

          <aside className={styles.heroAside} aria-label="Model status">
            <div className={styles.signal} aria-hidden="true">
              <span />
              <i />
              <b />
            </div>
            <span className="status">SCIENTIFIC VISUALIZATION</span>
            <dl>
              <div><dt>Case</dt><dd>Idealized carotid stenosis</dd></div>
              <div><dt>Model</dt><dd>Deterministic reduced-order field</dd></div>
              <div><dt>Basis</dt><dd>Synthetic geometry · reduced-order mechanics</dd></div>
            </dl>
          </aside>
        </div>
      </header>

      <section className={styles.instrumentSection} id="observatory" aria-label="Interactive hemodynamic observatory">
        <div className="shell">
          <div className={styles.instrumentHead}>
            <div>
              <p className={styles.index}>01 / INTERACTIVE MODEL</p>
              <h2>Flow field</h2>
            </div>
            <p>
              Explore acceleration through the narrowing and the modeled post-stenotic flow. Use the full-screen view for more room to inspect the vessel.
            </p>
          </div>

          <div className={styles.modelRail} aria-label="Model provenance summary">
            <span><b>GEOMETRY</b> synthetic</span>
            <span><b>VELOCITY</b> analytic / flux-conserving</span>
            <span><b>PRESSURE</b> reduced-order approximation</span>
            <span><b>USE</b> educational</span>
          </div>

          <div className={styles.frameShell}>
            <iframe
              className={styles.simFrame}
              src="/hemodynamic-observatory/index.html?embed=1"
              title="Interactive hemodynamic observatory for an idealized stenosed carotid artery"
              loading="eager"
              allow="fullscreen"
            />
          </div>
        </div>
      </section>

      <section className={styles.explainSection}>
        <div className={`shell ${styles.explainGrid}`}>
          <div>
            <p className={styles.index}>02 / MODEL BASIS</p>
            <h2>Model assumptions and limitations</h2>
          </div>
          <div className={styles.explainCopy}>
            <p>I used a synthetic artery and simplified flow equations so you can trace each number back to an assumption. This teaching model skips the full Navier–Stokes calculation and can’t predict blood flow in an individual patient.</p>
            <p>Slice the artery lengthwise or across it. Follow the flow as it speeds up through the narrowing, then check the pressure and shear along the wall.</p>
          </div>
        </div>
      </section>

      <section className={styles.modelChain} aria-label="Model chain">
        <div className="shell">
          <p className={styles.index}>03 / MODEL CHAIN</p>
          <div className={styles.chainGrid}>
            <div><span>01</span><b>Geometry</b><p>The model narrows the artery by a specified percentage.</p></div>
            <div><span>02</span><b>Field</b><p>The model conserves flow and calculates radial motion from changes in axial flow.</p></div>
            <div><span>03</span><b>Derive</b><p>Reynolds, Womersley, vorticity, wall shear, and modeled pressure.</p></div>
            <div><span>04</span><b>Render</b><p>See what each color means, the units it uses and where the numbers came from.</p></div>
          </div>
        </div>
      </section>
    </>
  );
}
