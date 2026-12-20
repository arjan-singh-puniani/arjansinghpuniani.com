import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { RallyHouseFeature } from "@/components/RallyHouseFeature";
import { siteUrl } from "@/lib/site";
import OrthoShowcase, { orthoPreview } from "./OrthoShowcase";
import styles from "./playground.module.css";

export const metadata: Metadata = {
  title: "Playground",
  description: "Play a point of tennis, run a hospital or follow blood through an artery in Arjan Singh Puniani’s interactive projects.",
  alternates: { canonical: "/playground" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/playground`,
    title: "Playground | Arjan Singh Puniani",
    description: "Play a point of tennis, run a hospital or follow blood through an artery. These are a few of the things I’ve built for fun.",
    images: [orthoPreview],
  },
  twitter: {
    card: "summary_large_image",
    title: "Playground | Arjan Singh Puniani",
    description: "Play a point of tennis, run a hospital or follow blood through an artery. These are a few of the things I’ve built for fun.",
    images: [orthoPreview],
  },
};

const cards = [
  {
    title: "HoloAnatomy",
    description: "Rotate and inspect 3D models of the head and neck, shoulder, and heart.",
    href: "/playground/holoanatomy",
    button: "Open HoloAnatomy",
    image: "/images/playground/anatomy-learner.webp",
    alt: "Detailed anatomical heart cutaway used as the Anatomy Learner project thumbnail",
  },
  {
    title: "Vector Tennis",
    description: "Keep a rally going with a single button.",
    href: "/playground/vector-tennis",
    button: "Play Vector Tennis",
    image: "/images/playground/endless-rally.webp",
    alt: "Tennis racket and ball in motion for the Endless Rally game",
  },
  {
    title: "Pit Stop Lab",
    description: "Replay a lap with synchronized telemetry, watch a pit stop in slow motion, and compare race strategies.",
    href: "/playground/pit-stop",
    button: "Open Pit Stop Lab",
    image: "/images/playground/pit-stop-simulator.webp",
    alt: "Original racing car and circuit with synchronized historical telemetry",
  },
  {
    title: "Carotid Flow Visualizer",
    description: "See how blood speeds up as a simulated carotid artery narrows.",
    href: "/playground/hemodynamic-observatory",
    button: "Open Carotid Flow Visualizer",
    image: "/images/playground/cardio-visualizer.webp",
    alt: "Heart with red and blue computational flow streamlines",
  },
] as const;

export default function Playground() {
  return <>
    <header className={`page-hero ${styles.hero}`}>
      <div className="shell">
        <h1>Playground</h1>
      </div>
    </header>

    <RallyHouseFeature />

    <section className={styles.stack} id="more-experiments" aria-label="More experiments">
      <div className="shell">
        <OrthoShowcase clinicHref="/playground/hospitalsim#clinic" />
        {cards.map((card) => (
          <article className={`project-tile ${styles.card} ${styles.dark}`} key={card.href}>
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
