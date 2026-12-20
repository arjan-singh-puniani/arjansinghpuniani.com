import type { Metadata } from "next";
import styles from "./work.module.css";
import Link from "next/link";
import { CuratedProjectFilter } from "@/components/CuratedProjectFilter";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Engineering & Research Projects",
  description:
    "Arjan Singh Puniani’s projects in neural engineering, research software, medical education and motorsport safety.",
  alternates: { canonical: "/work" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/work`,
    title: "Engineering & Research Projects | Arjan Singh Puniani",
    description:
      "See what I built, how I tested it and what I still want to know.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Engineering & Research Projects | Arjan Singh Puniani",
    description:
      "See what I built, how I tested it and what I still want to know.",
    images: ["/og.png"],
  },
};

export default function Work() {
  return <>
    <header className="page-hero work-hero">
      <div className="shell">
        <h1>Work</h1>
        <p>Some of these started in a lab. Others started with me wondering if I could build the thing myself.</p>
        <p><Link className="text-link" href="/notes">Read project notes</Link></p>
      </div>
    </header>
    <section className={`section work-index ${styles.index}`}><div className="shell"><CuratedProjectFilter/></div></section>
  </>;
}
