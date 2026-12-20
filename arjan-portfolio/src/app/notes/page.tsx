import type { Metadata } from "next";
import Link from "next/link";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Engineering and Research Notes",
  description:
    "Four design decisions I made while testing touch, building ECG software, drafting a crash handoff and teaching shoulder anatomy.",
  alternates: { canonical: "/notes" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/notes`,
    title: "Notes | Arjan Singh Puniani",
    description:
      "How I designed a touch experiment, kept track of ECG edits and made sense of a shoulder in 3D.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Notes | Arjan Singh Puniani",
    description:
      "How I designed a touch experiment, kept track of ECG edits and made sense of a shoulder in 3D.",
    images: ["/og.png"],
  },
};

const notes = [
  {
    id: "interface-is-part-of-measurement",
    meta: "Neural engineering · Experimental design",
    title: "What can you change in a touch test?",
    body: [
      "Picking between two intervals is easy to explain. Getting somebody to care which interval it was after you’ve asked them a hundred times is a different problem.",
      "At Pitt, I turned the test into a game. I changed the cues and feedback but kept the same two choices. Three people tried both versions, so our findings are preliminary.",
    ],
    takeaway: "If the game gave away when the pulse happened, we’d be measuring how good people were at the game.",
    href: "/work/bci-calibration",
    linkLabel: "Open the BCI calibration case study",
  },
  {
    id: "preserve-rejected-reasoning",
    meta: "Research software · Reasoning",
    title: "Why I keep the answers I ruled out",
    body: [
      "Move a marker on an ECG and the interval changes. What happens to the note you wrote using the old measurement?",
      "I built ReasonOS to flag that note for review. You can still see the original measurement and the explanation you ruled out.",
    ],
    takeaway: "If I rule something out twice, I’d like to know whether I had the same reason both times.",
    href: "/work/vector-ekg-reasonos",
    linkLabel: "Open Vector EKG + ReasonOS",
  },
  {
    id: "handoff-is-a-data-structure",
    meta: "Motorsport safety · Human factors",
    title: "Who makes the next call after a crash?",
    body: [
      "A description of a crash tells you what happened to the car. The next person caring for the driver also needs to know what the medical team saw.",
      "In my draft, I gave the crash details, protective equipment and exam findings their own spaces. I also spelled out which decisions belong to the medical team and which belong to Race Control.",
    ],
    takeaway: "Someone picking up the record should be able to tell what happened and who makes the next call.",
    href: "/work/motorsport-neurotrauma-toolkit",
    linkLabel: "Open the neurotrauma toolkit",
  },
  {
    id: "spatial-learning-needs-relationships",
    meta: "Interactive anatomy · Spatial interfaces",
    title: "Finding the same muscle from another angle",
    body: [
      "It’s easy to spot a muscle when it’s the only thing left on the screen. Put everything back and rotate the shoulder a quarter turn. Can you still find it?",
      "In HoloAnatomy, you can peel back a layer, rotate the shoulder and put the layer back. I haven’t tested whether that helps people learn.",
    ],
    takeaway: "Try it with the supraspinatus.",
    href: "/playground/holoanatomy",
    linkLabel: "Explore HoloAnatomy",
  },
] as const;

export default function Notes() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${siteUrl}/notes#field-notes`,
    url: `${siteUrl}/notes`,
    name: "Notes by Arjan Singh Puniani",
    description: metadata.description,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: notes.map((note, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteUrl}/notes#${note.id}`,
        name: note.title,
      })),
    },
  };

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <header className="page-hero"><div className="shell"><h1>Project notes</h1><p>A few things that took some figuring out.</p></div></header>
    <section className="section"><div className="shell">
      {notes.map((note) => (
        <article className="publication" id={note.id} key={note.id} style={{ scrollMarginTop: "96px" }}>
          <p className="publication-meta">{note.meta}</p>
          <h2>{note.title}</h2>
          {note.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <p>{note.takeaway}</p>
          <p><Link className="text-link" href={note.href}>{note.linkLabel} →</Link></p>
        </article>
      ))}
    </div></section>
    <section className="section"><div className="shell bio-grid"><h2>Project limitations</h2><div><p>The touch study involved three people. I haven’t tested whether ReasonOS or HoloAnatomy improves learning, and the motorsport toolkit still needs clinical validation.</p><p><Link className="text-link" href="/work">Browse the projects</Link></p></div></div></section>
  </>;
}
