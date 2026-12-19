import "../../seizefreeze.css";
import "../../rigetti.css";
import "../../qai.css";
import "../../diagrams.css";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BciCalibrationCaseStudy } from "@/components/BciCalibrationCaseStudy";
import { SeizeFreezeCaseStudy } from "@/components/SeizeFreezeCaseStudy";
import { QuantumActiveInferenceCaseStudy } from "@/components/QuantumActiveInferenceCaseStudy";
import { RigettiQuantumCaseStudy } from "@/components/RigettiQuantumCaseStudy";
import { AtlasResearchCaseStudy } from "@/components/AtlasResearchCaseStudy";
import { projects, getProject } from "@/content/projects";
import { statusLabels } from "@/content/statuses";
import { siteUrl } from "@/lib/site";

const quantumKeywords = [
  "Conscious active inference",
  "Arjan Singh Puniani",
  "Michael C. Wiest",
  "active inference",
  "free energy principle",
  "quantum consciousness",
  "Orch OR",
  "microtubules",
  "quantum cognition",
  "Computational and Structural Biotechnology Journal",
];

export function generateStaticParams() {
  // These projects have dedicated static pages; generating them here shadows those pages.
  const dedicatedRoutes = new Set(["motorsport-neurotrauma-toolkit", "belmont-motorsport-systems", "vector-ekg-reasonos"]);
  return projects.filter((project) => !dedicatedRoutes.has(project.slug)).map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) return {};

  const image = project.media?.[0];
  const imageMetadata = image
    ? [{ url: image.src, alt: image.alt }]
    : [{ url: "/og.png", alt: `${project.title} — Arjan Singh Puniani` }];

  return {
    title: project.title,
    description: project.shortDescription,
    keywords: project.slug === "quantum-active-inference" ? quantumKeywords : undefined,
    alternates: { canonical: `/work/${project.slug}` },
    openGraph: {
      type: "article",
      url: `${siteUrl}/work/${project.slug}`,
      title: `${project.title} | Arjan Singh Puniani`,
      description: project.shortDescription,
      images: imageMetadata,
    },
    twitter: {
      card: "summary_large_image",
      title: `${project.title} | Arjan Singh Puniani`,
      description: project.shortDescription,
      images: [image?.src ?? "/og.png"],
    },
  };
}

function StructuredData({ slug }: { slug: string }) {
  const project = getProject(slug);
  if (!project) return null;

  const personId = `${siteUrl}/#arjan-singh-puniani`;
  const url = `${siteUrl}/work/${project.slug}`;
  const keywords = project.slug === "quantum-active-inference" ? quantumKeywords.join(", ") : project.category.join(", ");
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      "@id": `${url}#work`,
      name: project.title,
      description: project.shortDescription,
      url,
      author: { "@type": "Person", "@id": personId, name: "Arjan Singh Puniani" },
      keywords,
      isAccessibleForFree: true,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumbs`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Work", item: `${siteUrl}/work` },
        { "@type": "ListItem", position: 3, name: project.title, item: url },
      ],
    },
  ];

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />;
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  if (project.slug === "bci-calibration") {
    return <><StructuredData slug={slug} /><BciCalibrationCaseStudy /></>;
  }

  if (project.slug === "seizefreeze") {
    return <><StructuredData slug={slug} /><SeizeFreezeCaseStudy /></>;
  }

  if (project.slug === "rigetti-quantum-operations") {
    return <><StructuredData slug={slug} /><RigettiQuantumCaseStudy /></>;
  }

  if (project.slug === "quantum-active-inference") {
    return <><StructuredData slug={slug} /><QuantumActiveInferenceCaseStudy /></>;
  }

  const related = projects
    .filter((item) => item.slug !== project.slug && item.category.some((category) => project.category.includes(category)))
    .slice(0, 2);

  return <>
    <StructuredData slug={slug} />
    <header className="page-hero"><div className="shell"><p className="eyebrow">{project.category.join(" · ")}</p><h1>{project.title}</h1><p>{project.shortDescription}</p><p><span className="status">{statusLabels[project.status]}</span> · {project.role}</p>{project.slug === "body-atlas" && <p><a className="button" href="/atlas">Launch interactive atlas ↗</a></p>}</div></header>
    <section className="section"><div className="shell case-grid"><div className="case-main">
      {project.media?.[0] && <figure className="case-hero"><Image src={project.media[0].src} alt={project.media[0].alt} width={1400} height={900} priority /><figcaption>{project.media[0].caption}</figcaption></figure>}
      {project.validation && <section className="validation-panel"><p className="eyebrow">Validation status</p><h2>{project.validation.status}</h2><p>{project.validation.summary}</p><dl className="metric-grid">{project.validation.metrics.map((metric) => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl></section>}
      <section><h2>Problem</h2><p>{project.problem}</p></section>
      <section><h2>My contribution</h2><ul>{project.approach.map((item) => <li key={item}>{item}</li>)}</ul></section>
      {project.slug === "body-atlas" && <AtlasResearchCaseStudy />}
      {project.technicalHighlights && <section><h2>Technical highlights</h2><ul>{project.technicalHighlights.map((item) => <li key={item}>{item}</li>)}</ul></section>}
      {project.architecture && <section><h2>Architecture</h2><figure className="case-visual"><Image src={project.architecture.src} alt={project.architecture.alt} width={1800} height={900} /><figcaption>{project.architecture.caption}</figcaption></figure></section>}
      {project.drivetrainVisualization && <section><h2>Drivetrain visualization</h2><figure className="case-visual"><Image src={project.drivetrainVisualization.src} alt={project.drivetrainVisualization.alt} width={1600} height={900} /><figcaption>{project.drivetrainVisualization.caption}</figcaption></figure></section>}
      <section><h2>Results</h2><ul>{project.results.map((item) => <li key={item}>{item}</li>)}</ul></section>
      {project.limitations && <section><h2>Limitations</h2><ul>{project.limitations.map((item) => <li key={item}>{item}</li>)}</ul></section>}
      <section><h2>Sources</h2><div className="case-source-list">{project.evidence.map((source) => <p key={source.label}><strong>{source.label}</strong>{source.url ? <> · <a className="text-link" href={source.url} target="_blank" rel="noreferrer">Open source ↗</a></> : <span> · supporting project record</span>}</p>)}</div></section>
      {project.media && project.media.length > 1 && <section><h2>Gallery</h2><div className="media-grid">{project.media.slice(1).map((media) => <figure key={media.src}><Image src={media.src} alt={media.alt} width={1000} height={700} /><figcaption>{media.caption}</figcaption></figure>)}</div></section>}
      {related.length > 0 && <section><h2>Related work</h2>{related.map((item) => <p key={item.slug}><Link className="text-link" href={`/work/${item.slug}`}>{item.title} ↗</Link></p>)}</section>}
    </div><aside className="case-aside"><span className="status">{statusLabels[project.status]}</span><dl><dt>Role</dt><dd>{project.role}</dd><dt>Dates</dt><dd>{project.yearStart}{project.yearEnd && `–${project.yearEnd}`}</dd><dt>Categories</dt><dd>{project.category.join(", ")}</dd></dl>{project.links?.map((link) => <p key={link.href}><a className="text-link" href={link.href}>{link.label} ↗</a></p>)}</aside></div></section>
  </>;
}
