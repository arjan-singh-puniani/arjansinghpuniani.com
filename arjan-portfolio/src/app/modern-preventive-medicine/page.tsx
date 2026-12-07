import type { Metadata } from "next";
import Laboratory from "./Laboratory";

const title = "Modern Preventive Medicine";
const description = "Interactive laboratories in incretin physiology, pharmacology, clinical evidence, addiction neuroscience and pulmonary toxicology.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/modern-preventive-medicine" },
  openGraph: { title, description, url: "/modern-preventive-medicine", type: "website" },
  twitter: { title, description, card: "summary" },
};

export default function ModernPreventiveMedicine() {
  return <Laboratory/>;
}
