import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import ProjectPage, { generateMetadata, generateStaticParams } from "@/app/work/[slug]/page";
import ReasonPage from "@/app/work/vector-ekg-reasonos/page";
import Belmont from "@/app/work/belmont-motorsport-systems/page";
import { projects } from "@/content/projects";

function checkPage(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.querySelectorAll("h1")).toHaveLength(1);
  expect(doc.querySelector("h1")!.textContent?.trim()).toBeTruthy();
  const ids = Array.from(doc.querySelectorAll("[id]"), node => node.id);
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  for (const link of doc.querySelectorAll('a[href^="#"]')) {
    const id = link.getAttribute("href")!.slice(1);
    expect(doc.getElementById(id), id).toBeTruthy();
  }
}

it("allocates each project to exactly one route", () => {
  const dedicated = ["motorsport-neurotrauma-toolkit", "belmont-motorsport-systems", "vector-ekg-reasonos"];
  const generated = generateStaticParams().map(({slug}) => slug);
  expect([...generated, ...dedicated].sort()).toEqual(projects.map(p => p.slug).sort());
});

it.each(generateStaticParams())("serves readable initial HTML and consistent share metadata for $slug", async ({slug}) => {
  const params = Promise.resolve({ slug });
  const meta = await generateMetadata({ params });
  expect(meta.alternates?.canonical).toBe("/work/" + slug);
  expect(meta.openGraph?.url).toBe("https://arjansinghpuniani.com/work/" + slug);
  expect(meta.openGraph?.description).toBe(meta.description);
  expect(meta.twitter?.images).toBeTruthy();
  checkPage(renderToStaticMarkup(await ProjectPage({ params })));
});

it("rejects missing projects without emitting share metadata", async () => {
  const params = Promise.resolve({ slug: "this-project-does-not-exist" });
  expect(await generateMetadata({ params })).toEqual({});
  await expect(ProjectPage({ params })).rejects.toThrow();
});

it("keeps dedicated project headings and local links available before hydration", () => {
  checkPage(renderToStaticMarkup(<ReasonPage />));
  checkPage(renderToStaticMarkup(<Belmont />));
});
