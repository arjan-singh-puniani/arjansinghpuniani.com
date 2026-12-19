import Link from "next/link";
import { statusLabels } from "@/content/statuses";
import type { Project } from "@/types/content";
export function ProjectCard({ project }: { project: Project }) {
  return <article className="project-card project-tile"><div className="project-top"><span className="eyebrow">{project.category[0]}</span></div><h3><Link href={`/work/${project.slug}`}>{project.title}</Link></h3><p>{project.shortDescription}</p><dl><div><dt>Status</dt><dd>{statusLabels[project.status]}</dd></div><div><dt>Role</dt><dd>{project.role}</dd></div><div><dt>Output</dt><dd>{project.results[0]}</dd></div></dl><Link className="text-link" href={`/work/${project.slug}`}>Read case study<span className="sr-only"> for {project.title}</span> <span aria-hidden="true">↗</span></Link></article>;
}
