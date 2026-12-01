import type { SourceId } from "./neurotrauma";

// Authored fiction. Options assess fidelity to the packet, never clinical judgment.
export const handoffCase = [
  {
    title: "The contact", source: "One fictional video account", phase: "Incident", image: "vehicle",
    account: "One view suggests front-left barrier contact. The complete incident sequence is unavailable.",
    question: "What can this account establish?",
    options: ["Front-left contact suggested by one view; complete sequence unavailable.", "A front-left impact caused a concussion."],
    faithful: 0,
    reason: "A view can help describe contact. It cannot establish head motion, brain loading or a diagnosis. Preserve the limits of that view.",
    record: "Front-left barrier contact suggested by one video account. Complete sequence unavailable.",
    unknown: "Head motion, sensor records and the complete contact sequence.",
    citation: "biomechanics" as SourceId,
  },
  {
    title: "The driver", source: "Fictional driver + responder reports", phase: "First contact", image: "cockpit",
    account: "The driver reports a headache. A responder reports that the driver repeated a question about what happened. No clinical examination result is supplied.",
    question: "Which wording preserves the evidence?",
    options: ["The driver is concussed.", "Driver reports headache; responder reports a repeated question. Examination pending."],
    faithful: 1,
    reason: "Reported symptoms and observed behaviour matter. Attribute each to its source, and leave diagnosis to qualified assessment. A spoken reply does not establish neurological fitness.",
    record: "Driver reports headache. Responder reports a repeated question. No examination result supplied.",
    unknown: "Baseline, other injuries, clinical findings and symptom progression.",
    citation: "concussion" as SourceId,
  },
  {
    title: "The missing witness", source: "Gap in the fictional account", phase: "At first report", image: "brain",
    account: "The available account does not establish whether the driver struck their head or lost consciousness. No witness statement resolves either question.",
    question: "How should the missing information travel?",
    options: ["No head strike. No loss of consciousness.", "Head strike and loss of consciousness unknown; neither established by the account."],
    faithful: 1,
    reason: "An event that was not witnessed is not an event shown to be absent. FIA guidance also explains that concussion can occur without a head strike or loss of consciousness.",
    record: "Head strike and loss of consciousness unknown. Neither is established by the available account.",
    unknown: "Witness corroboration of head contact or loss of consciousness.",
    citation: "concussion" as SourceId,
  },
  {
    title: "The receiving team", source: "Fictional responder communication", phase: "After first contact", image: "record",
    account: "The event medical team has been informed and assessment requested. A named receiving clinician and acknowledgement of acceptance have not been confirmed.",
    question: "Has the handoff been completed?",
    options: ["Medical team informed; assessment requested. Receipt and acceptance unconfirmed.", "Handoff complete. Driver assessed."],
    faithful: 0,
    reason: "Communicating a request is distinct from completing an examination or transferring responsibility. AHRQ handoff guidance includes receiver acknowledgement and the opportunity to clarify information. This is a design interpretation, not an F1 handoff rule.",
    record: "Event medical team informed; assessment requested. Named receiving clinician and acceptance not confirmed.",
    unknown: "Receiving clinician, acknowledgement, assessment outcome and disposition.",
    citation: "handoff" as SourceId,
  },
] as const;

export function caseHandoffText() {
  return [
    "MECHANISM-TO-MEDICAL CENTER — FICTIONAL CASE M01",
    "Educational communication prototype. Not an approved clinical form or a real patient record.",
    ...handoffCase.map(packet => `${packet.title}: ${packet.record}\nSource: ${packet.source}. Timing: ${packet.phase}; relative sequence only, clock times not supplied.`),
    "Protection context: halo, helmet and frontal head restraint depicted; fit, damage and performance not assessed.",
    "Unresolved: " + handoffCase.map(packet => packet.unknown).join(" "),
    "No diagnosis, treatment, transport or fitness decision supplied.",
    "Sources, rationale and full worksheet: https://arjansinghpuniani.com/work/motorsport-neurotrauma-toolkit#handoff",
  ].join("\n\n");
}
