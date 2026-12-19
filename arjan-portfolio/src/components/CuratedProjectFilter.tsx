"use client";

import { useState } from "react";
import { categories, projects } from "@/content/projects";
import { ProjectCard } from "./ProjectCard";

const flagshipSlugs = [
  "bci-calibration",
  "seizefreeze",
  "body-atlas",
  "vector-ekg-reasonos",
  "rigetti-quantum-operations",
] as const;

export function CuratedProjectFilter() {
  const [active, setActive] = useState<(typeof categories)[number]>("All");

  const filtered =
    active === "All"
      ? projects
      : projects.filter((project) => project.category.includes(active));

  const flagship = flagshipSlugs.flatMap((slug) => {
    const project = filtered.find((item) => item.slug === slug);
    return project ? [project] : [];
  });

  const flagshipSet = new Set<string>(flagshipSlugs);
  const additional = filtered.filter((project) => !flagshipSet.has(project.slug));

  return (
    <>
      <div className="filters" role="group" aria-label="Filter projects">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={active === category}
            onClick={() => setActive(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <p role="status" className={active === "All" ? "sr-only" : "results-count"}>
        {filtered.length} project{filtered.length === 1 ? "" : "s"}
      </p>
      {active === "All" ? (
        <>
          <section className="work-tier" aria-labelledby="flagship-work-heading">
            <h2 id="flagship-work-heading">Selected projects</h2>
            <div className="project-grid">
              {flagship.map((project) => (
                <ProjectCard key={project.slug} project={project} />
              ))}
            </div>
          </section>

          <section
            className="work-tier work-tier-secondary"
            aria-labelledby="additional-work-heading"
          >
            <h2 id="additional-work-heading">More projects</h2>
            <div className="project-grid">
              {additional.map((project) => (
                <ProjectCard key={project.slug} project={project} />
              ))}
            </div>
          </section>
        </>
      ) : (
        <>
          <h2 className="sr-only">{active} projects</h2>
          <div className="project-grid">
            {filtered.map((project) => (
              <ProjectCard key={project.slug} project={project} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
