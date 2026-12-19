import { pageMetadata } from "@/lib/page-metadata";
import { ECGWorkspace } from "@/components/ECGWorkspace";

export const metadata = pageMetadata(
  "/work/vector-ekg-reasonos/workspace",
  "ReasonOS ECG workspace",
  "Inspect real ECG recordings, annotate source evidence and review your reasoning. Local PDF, image and digital waveform imports stay in your browser.",
);

export default function WorkspacePage() {
  return <ECGWorkspace fullScreen />;
}
