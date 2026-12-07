import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { profile } from "@/content/profile";
import { links } from "@/content/links";
import { scienceWriting } from "@/content/publications";
import { siteUrl } from "@/lib/site";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About Arjan Singh Puniani",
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

const interests = [
  "Tennis",
  "Formula 1",
  "Buffalo Bills",
  "Cooking",
  "Virtual reality",
  "Sketching",
] as const;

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
            <p className="eyebrow">About</p>
            <h1>Arjan Singh Puniani</h1>
            <p>{profile.headline}</p>
            <p>{profile.location}</p>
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
            <figcaption>Arjan Singh Puniani</figcaption>
          </figure>
        </div>
      </header>

      <section className="section">
        <div className="shell bio-grid">
          <h2>Background</h2>
          <div>
            {profile.biography.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            <p>I co-produced and co-directed a <a className="text-link" href={links.myelinatedFilms}>Myelinated Films documentary project</a> exploring Parkinson’s disease and agricultural pesticide exposure in California’s Central Valley.</p>
            <Link className="text-link" href="/cv">View my CV →</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <div>
              <p className="eyebrow">Personal projects</p>
              <h2>Tennis, motorsport, and interactive models.</h2>
            </div>
            <p>Some of my independent projects grew out of tennis and motorsport.</p>
          </div>
          <div className="directions">
            <article className="direction project-tile">
              <span>01 / Tennis</span>
              <h3>Tennis</h3>
              <p>I play and teach tennis. I also built a small arcade tennis game.</p>
              <p><Link href="/playground/vector-tennis">Open Vector Tennis →</Link></p>
            </article>
            <article className="direction project-tile">
              <span>02 / Motorsport</span>
              <h3>Motorsport</h3>
              <p>I follow motorsport closely. That led to work on crash mechanics, neurological assessment, emergency operations, and medical handoff.</p>
              <p><Link href="/work/motorsport-neurotrauma-toolkit">Open the neurotrauma work →</Link></p>
            </article>
            <article className="direction project-tile">
              <span>03 / Interactive models</span>
              <h3>Interactive models</h3>
              <p>The Playground uses interactive models for anatomy, physiology, mechanical systems, and games.</p>
              <p><Link href="/playground">Explore the Playground →</Link></p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <div>
              <p className="eyebrow">Science writing</p>
              <h2>Selected writing for Physics World</h2>
            </div>
            <p>I wrote reported features for <em>Physics World</em> on neural engineering, brain–computer interfaces, and neuroimaging research.</p>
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
              <figcaption>Photography</figcaption>
            </figure>
            <figure className={styles.photoWide}>
              <Image
                src="/images/about/arjan-dog-2026.jpg"
                alt="Arjan Singh Puniani relaxing on grass with a dog"
                width={1350}
                height={1800}
                sizes="(max-width: 560px) calc(100vw - 48px), (max-width: 900px) 44vw, 25vw"
              />
              <figcaption>Outside work</figcaption>
            </figure>
          </div>
          <div className={styles.personalCopy}>
            <p className="eyebrow">Outside work</p>
            <h2>Mostly tennis, cooking, sports, and making things.</h2>
            <div className={styles.personalProse}>
              <p>I play and teach tennis, cook often, follow Formula 1 and the Buffalo Bills, and spend a lot of time with interactive media and VR.</p>
              <p>I also sketch and keep a camera around.</p>
            </div>
            <div className={styles.interests}>
              <h3>Also into</h3>
              <ul className={styles.interestList}>
                {interests.map((interest, index) => (
                  <li key={interest}>
                    <span className={styles.interestNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <span>{interest}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
