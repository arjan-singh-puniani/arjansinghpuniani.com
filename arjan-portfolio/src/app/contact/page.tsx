import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { profile } from "@/content/profile";
import { links } from "@/content/links";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with Arjan Singh Puniani about his research or a project you’d like to work on together.",
  alternates: { canonical: "/contact" },
  openGraph: {
    type: "website",
    url: `${siteUrl}/contact`,
    title: "Contact Arjan Singh Puniani",
    description: "Have a question about my work or an idea for a project? Send me an email.",
    images: [{ url: "/og.png", alt: "Arjan Singh Puniani" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact Arjan Singh Puniani",
    description: "Have a question about my work or an idea for a project? Send me an email.",
    images: ["/og.png"],
  },
};

export default function Contact() {
  return <>
    <header className="page-hero">
      <div className="shell">
        <h1>Contact</h1>
        <p>Email is the easiest way to reach me.</p>
      </div>
    </header>
    <section className="section">
      <div className="shell contact-grid">
        <div className="contact-direct-links">
          <h2>Email</h2>
          <a className="text-link" href={links.email}>{profile.email}</a>
          <a className="text-link" href={links.resume} download>Download résumé (PDF)</a>
          <a className="text-link" href={links.github} target="_blank" rel="noreferrer">GitHub</a>
        </div>
        <ContactForm/>
      </div>
    </section>
  </>;
}
