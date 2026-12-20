import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { profile } from "@/content/profile";
import { links } from "@/content/links";
import { scienceWriting } from "@/content/publications";
import { siteUrl } from "@/lib/site";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About",
  description: profile.intro,
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/about`,
    title: "About Arjan Singh Puniani",
    description: profile.intro,
    images: [
      {
        url: "/images/hero/arjan-portrait-2026.jpg",
        width: 1350,
        height: 1800,
        alt: "Arjan Singh Puniani smiling in a black polo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About Arjan Singh Puniani",
    description: profile.intro,
    images: ["/images/hero/arjan-portrait-2026.jpg"],
  },
};

export default function About() {
  const personId = `${siteUrl}/#arjan-singh-puniani`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${siteUrl}/about#profile`,
    url: `${siteUrl}/about`,
    name: "About Arjan Singh Puniani",
    mainEntity: {
      "@type": "Person",
      "@id": personId,
      name: profile.name,
      givenName: "Arjan",
      additionalName: "Singh",
      familyName: "Puniani",
      image: `${siteUrl}/images/hero/arjan-headshot.webp`,
      alternateName: ["Arjan Puniani", "Arjan Singh Puniani"],
      url: siteUrl,
      description: profile.intro,
      sameAs: [links.github, links.physicsWorldAuthor],
      alumniOf: [
        { "@type": "CollegeOrUniversity", name: "University of Pittsburgh" },
        { "@type": "CollegeOrUniversity", name: "University of California, Berkeley" },
      ],
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <header className={`page-hero ${styles.intro}`}>
        <div className={`shell ${styles.introGrid}`}>
          <div>
            <h1>Arjan Singh Puniani</h1>
            <p>{profile.headline}</p>
            <p>{profile.location}</p>
            <div className="cv-actions"><Link className="text-link" href="/cv">View CV</Link></div>
          </div>
          <figure className={styles.introPortrait}>
            <Image
              src="/images/hero/arjan-portrait-2026.jpg"
              alt="Arjan Singh Puniani smiling in a black polo"
              width={1350}
              height={1800}
              priority
              sizes="(max-width: 480px) calc(100vw - 48px), 360px"
            />
          </figure>
        </div>
      </header>

      <section className="section">
        <div className="shell bio-grid">
          <h2>How I got here</h2>
          <div className={styles.story}>
            {profile.biography.map((paragraph) =>
              typeof paragraph === "string" ? (
                <p key={paragraph}>{paragraph}</p>
              ) : (
                <p key={paragraph.thought}>{paragraph.lead} <em>{paragraph.thought}</em></p>
              )
            )}
            <div className="cv-actions">
              <Link className="text-link" href="/work/seizefreeze">Explore SeizeFreeze</Link>
              <Link className="text-link" href="/work/bci-calibration">See the calibration study</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <h2>Personal projects</h2>
          </div>
          <div className="directions">
            <article className="direction project-tile">
              <h3>Tennis</h3>
              <p>I built a one-button tennis rally game.</p>
              <p><Link href="/playground/vector-tennis">Play Vector Tennis</Link></p>
            </article>
            <article className="direction project-tile">
              <h3>Motorsport</h3>
              <p>I developed a draft tool for documenting crashes and handing off drivers to medical teams.</p>
              <p><Link href="/work/motorsport-neurotrauma-toolkit">View the neurotrauma toolkit</Link></p>
            </article>
            <article className="direction project-tile">
              <h3>Interactive models</h3>
              <p>My prototypes include rotatable anatomy models and a carotid blood flow visualizer.</p>
              <p><Link href="/playground">Browse the Playground</Link></p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <h2>Writing for Physics World</h2>
          </div>
          <p><a className="text-link" href={links.physicsWorldAuthor} target="_blank" rel="noreferrer">Physics World contributor archive <span aria-hidden="true">↗</span></a></p>
          <p><Link className="text-link" href="/research">See publications and research topics →</Link></p>
          {scienceWriting.map((article) => (
            <article className="publication" key={article.href}>
              <p className="publication-meta">By Arjan Singh Puniani · {article.venue} · {article.publishedAt}</p>
              <h3>{article.title}</h3>
              <p>{article.summary}</p>
              <a className="text-link" href={article.href} target="_blank" rel="noreferrer">Read at Physics World <span aria-hidden="true">↗</span><span className="sr-only">: {article.title}</span></a>
            </article>
          ))}
        </div>
      </section>
      <section className={`section outside-lab ${styles.personalSection}`}>
        <div className={`shell ${styles.personalGrid}`}>
          <div className={styles.photoStack}>
            <figure className={styles.photoWide}>
              <Image
                src="/images/about/arjan-camera-2026.jpg"
                alt="Arjan Singh Puniani holding a camera outdoors"
                width={1350}
                height={1800}
                sizes="(max-width: 560px) calc(100vw - 48px), (max-width: 900px) 48vw, 30vw"
              />
              <figcaption>Behind the camera for <a className="text-link" href={links.myelinatedFilms}>Myelinated Films</a>, our documentary project on Parkinson’s disease and pesticide exposure in California’s Central Valley.</figcaption>
            </figure>
            <figure className={styles.photoWide}>
              <Image
                src="/images/about/arjan-dog-2026.jpg"
                alt="Arjan Singh Puniani relaxing on grass with a dog"
                width={1350}
                height={1800}
                sizes="(max-width: 560px) calc(100vw - 48px), (max-width: 900px) 44vw, 25vw"
              />
            </figure>
          </div>
          <div className={styles.personalCopy}>
            <h2>Outside work</h2>
            <p>I’ve struggled with my weight my whole life. Pittsburgh was where I finally got serious about it. I lost more than 65 pounds in two years.</p>
            <p>I play and teach tennis, cook, and sketch. I follow Formula 1 and the Buffalo Bills and spend a lot of time with interactive media and VR.</p>
          </div>
        </div>
      </section>
    </>
  );
}
