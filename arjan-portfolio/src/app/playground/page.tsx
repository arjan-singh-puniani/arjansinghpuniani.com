import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { siteUrl } from "@/lib/site";
import OrthoShowcase, { orthoPreview } from "./OrthoShowcase";
import styles from "./playground.module.css";

export const metadata: Metadata = {
  title: "Playground",
  description: "Small interactive experiments by Arjan Singh Puniani in hospital systems, anatomy, DNA replication, tennis, cozy games, motorsport, and cardiovascular flow.",
  alternates: { canonical: "/playground" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/playground`,
    title: "Playground | Arjan Singh Puniani",
    description: "Small interactive experiments in hospital systems, anatomy, DNA replication, tennis, cozy games, motorsport, and cardiovascular flow.",
    images: [orthoPreview],
  },
  twitter: {
    card: "summary_large_image",
    title: "Playground | Arjan Singh Puniani",
    description: "Small interactive experiments in hospital systems, anatomy, DNA replication, tennis, cozy games, motorsport, and cardiovascular flow.",
    images: [orthoPreview],
  },
};

const cards = [
  {
    title: "Rally House",
    description: "A browser tennis game with a clubhouse and a swing analysis view.",
    href: "/playground/rally-house",
    button: "Play Rally House",
    image: "/rally-house/media/guide-club-living.webp",
    alt: "Rally House clubhouse beside the tennis court",
    tone: "light",
  },
  {
    title: "HoloAnatomy",
    description: "Rotate and inspect 3D models of the head and neck, shoulder, and heart.",
    href: "/playground/holoanatomy",
    button: "Open HoloAnatomy",
    image: "/images/playground/anatomy-learner.webp",
    alt: "Detailed anatomical heart cutaway used as the Anatomy Learner project thumbnail",
    tone: "dark",
  },
  {
    title: "Vector Tennis",
    description: "Keep a rally going with a single button.",
    href: "/playground/vector-tennis",
    button: "Play Vector Tennis",
    image: "/images/playground/endless-rally.webp",
    alt: "Tennis racket and ball in motion for the Endless Rally game",
    tone: "dark",
  },
  {
    title: "Pit Stop Lab",
    description: "Replay a lap with synchronized telemetry, watch a pit stop in slow motion, and compare race strategies.",
    href: "/playground/pit-stop",
    button: "Open Pit Stop Lab",
    image: "/images/playground/pit-stop-simulator.webp",
    alt: "Original racing car and circuit with synchronized historical telemetry",
    tone: "dark",
  },
  {
    title: "Carotid Flow Visualizer",
    description: "Explore simulated blood flow through the carotid artery with a reduced-order model.",
    href: "/playground/hemodynamic-observatory",
    button: "Open Carotid Flow Visualizer",
    image: "/images/playground/cardio-visualizer.webp",
    alt: "Heart with red and blue computational flow streamlines",
    tone: "dark",
  },
] as const;

export default function Playground() {
  return <>
    <header className={`page-hero ${styles.hero}`}>
      <div className="shell">
        <h1>Playground</h1>
      </div>
    </header>

    <section className={styles.stack}>
      <div className="shell">
        <OrthoShowcase clinicHref="/playground/hospitalsim#clinic" />
        {cards.map((card) => (
          <article className={`project-tile ${styles.card} ${card.tone === "light" ? styles.light : styles.dark}`} key={card.href}>
            <div className={styles.copy}>
              <h2>{card.title}</h2>
              <p>{card.description}</p>
              <Link className="button" href={card.href}>{card.button}</Link>
            </div>
            <figure className={styles.preview}>
              <Image src={card.image} alt={card.alt} fill sizes="(max-width: 800px) 100vw, 55vw" />
            </figure>
          </article>
        ))}
      </div>
    </section>
  </>;
}
