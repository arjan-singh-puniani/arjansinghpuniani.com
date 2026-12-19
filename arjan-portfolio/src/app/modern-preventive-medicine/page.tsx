import { pageMetadata } from "@/lib/page-metadata";
import Laboratory from "./Laboratory";

const title = "Modern Preventive Medicine";
const description = "Interactive laboratories in incretin physiology, pharmacology, clinical evidence, addiction neuroscience and pulmonary toxicology.";

export const metadata = pageMetadata("/modern-preventive-medicine", title, description);

export default function ModernPreventiveMedicine() {
  return <Laboratory/>;
}
