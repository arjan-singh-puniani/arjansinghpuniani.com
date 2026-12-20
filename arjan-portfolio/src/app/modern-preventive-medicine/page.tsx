import { pageMetadata } from "@/lib/page-metadata";
import Laboratory from "./Laboratory";

const title = "Modern Preventive Medicine";
const description = "Work through cases on incretin drugs, addiction and lung health, with the studies behind each lesson.";

export const metadata = pageMetadata("/modern-preventive-medicine", title, description);

export default function ModernPreventiveMedicine() {
  return <Laboratory/>;
}
