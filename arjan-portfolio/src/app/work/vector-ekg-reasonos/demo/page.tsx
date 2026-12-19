import { pageMetadata } from "@/lib/page-metadata";
import { ECGWorkspace } from "@/components/ECGWorkspace";

export const metadata = pageMetadata(
  "/work/vector-ekg-reasonos/demo",
  "ReasonOS | Evidence change review",
  "Revise an ECG endpoint and inspect the measurement, observation, and source lineage in a browser-based engineering demo.",
);

export default function EvidenceDemoPage() {
  return <ECGWorkspace fullScreen engineeringDemo />;
}
