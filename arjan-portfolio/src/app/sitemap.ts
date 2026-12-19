import type { MetadataRoute } from "next";
import { projects } from "@/content/projects";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/about",
    "/cv",
    "/work",
    "/atlas",
    "/research",
    "/work/vector-ekg-reasonos/demo",
    "/work/vector-ekg-reasonos/signal",
    "/work/vector-ekg-reasonos/workspace",
    "/modern-preventive-medicine",
    "/notes",
    "/contact",
    "/playground",
    "/playground/holoanatomy",
    "/playground/replisome",
    "/playground/hospitalsim",
    "/playground/vector-tennis",
    "/playground/pit-stop",
    "/playground/rally-house",
    "/playground/hemodynamic-observatory",
  ];

  return [
    ...routes.map((path) => ({
      url: `${siteUrl}${path}`,
    })),
    ...projects.map((project) => ({
      url: `${siteUrl}/work/${project.slug}`,
    })),
  ];
}
