import { pageMetadata } from "@/lib/page-metadata";
import { ECGSignalOrigin } from "@/components/ECGSignalOrigin";

export const metadata = pageMetadata(
  "/work/vector-ekg-reasonos/signal",
  "How an ECG forms · Vector EKG",
  "Explore membrane currents, cardiac source vectors, body potentials and differential ECG measurements in a linked, explicitly idealized forward model.",
);

export default function SignalPage() {
  return <div className="shell" style={{ paddingTop: 32, paddingBottom: 60 }}><ECGSignalOrigin standalone /></div>;
}
