import type { Metadata } from "next";

export function pageMetadata(path: string, title: string, description: string, image = "/og.png"): Metadata {
  const preview = { title: `${title} | Arjan Singh Puniani`, description, images: [image] };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...preview, type: "website", url: path },
    twitter: { ...preview, card: "summary_large_image" },
  };
}
