import type { Metadata } from "next";
import Link from "next/link";
import { CuratedProjectFilter } from "@/components/CuratedProjectFilter";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Engineering & Research Projects",
  description:
    "Selected projects by Arjan Singh Puniani across neural engineering, brain-computer interfaces, neurotechnology, clinical research, medical education, motorsport safety, and software.",
  alternates: { canonical: "/work" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/work`,
    title: "Engineering & Research Projects | Arjan Singh Puniani",
    description:
      "Neural engineering, brain-computer interfaces, neurotechnology, clinical research, medical education, motorsport safety, and software.",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Engineering & Research Projects | Arjan Singh Puniani",
    description:
      "Neural engineering, brain-computer interfaces, neurotechnology, clinical research, medical education, motorsport safety, and software.",
    images: ["/og.png"],
  },
};

export default function Work() {
  return <>
    <header className="page-hero work-hero">
      <div className="shell">
        <h1>Work</h1>
        <p>Brain–computer interfaces, research software, medical education, and early-stage device concepts.</p>
        <p><Link className="text-link" href="/notes">Read project notes</Link></p>
      </div>
    </header>
    <section className="section work-index"><div className="shell"><CuratedProjectFilter/></div></section>
  </>;
}
