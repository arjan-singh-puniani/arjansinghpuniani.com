import { categories, projects } from "@/content/projects";
import { ProjectFilter } from "./ProjectFilter";

// Only the fields rendered in the index cross the client boundary.
export function CuratedProjectFilter() {
  const cards = projects.map(({ slug, title, shortDescription, category, status, role, results }) => ({
    slug, title, shortDescription, category, status, role, output: results[0],
  }));
  return <ProjectFilter categories={categories} projects={cards} />;
}
