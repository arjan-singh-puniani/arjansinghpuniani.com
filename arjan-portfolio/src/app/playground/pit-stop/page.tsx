import type { Metadata } from "next";
import Link from "next/link";
import { siteUrl } from "@/lib/site";
import styles from "./pit-stop.module.css";

export const metadata: Metadata = {
  title: "APEX — Formula Racing Engineering Lab",
  description:
    "Replay a lap with recorded racing data, slow down a simulated pit stop and compare strategies.",
  alternates: { canonical: "/playground/pit-stop" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/playground/pit-stop`,
    title: "APEX | Arjan Singh Puniani",
    description:
      "Follow a lap in 3D, watch a simulated pit stop and see how the model estimates race pace.",
    images: [
      {
        url: "/pit-stop-lab/show-preview.webp",
        width: 1440,
        height: 1000,
        alt: "Original illustrative racing car on a source-derived circuit, with recorded speed, pedals and a synchronized track map",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "APEX | Arjan Singh Puniani",
    description:
      "Replay a lap, slow down the pit stop and see what each strategy depends on.",
    images: ["/pit-stop-lab/show-preview.webp"],
  },
};

export default function PitStopLabPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "APEX — Formula Racing Engineering Lab",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    url: `${siteUrl}/playground/pit-stop`,
    description:
      "The lap uses recorded telemetry. Pit stops and strategy comparisons are simulations. You can test 36 scenarios and review how the pace model uses data available at each point in the race.",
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
      <header className={styles.labHeader}>
        <Link href="/playground">← Playground</Link>
        <h1>APEX · Formula Racing Engineering Lab</h1>
        <a href="/pit-stop-lab/apex.html" target="_blank" rel="noreferrer">Open full screen ↗</a>
      </header>

      <section className={styles.simSection} aria-label="Interactive pit stop laboratory">
        <div className={styles.frameShell}>
          <iframe
            className={styles.simFrame}
            src="/pit-stop-lab/apex.html"
            title="Interactive Formula-style pit stop engineering laboratory"
            loading="eager"
            allow="fullscreen"
          />
        </div>
      </section>

    </>
  );
}
