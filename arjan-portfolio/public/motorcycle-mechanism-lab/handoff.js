export function sceneObservations(assemblies) {
  const observations = [];
  for (const part of assemblies) {
    if (part.deformed || part.contacted) observations.push(`${part.name}: ${part.response}.`);
    if (part.released) observations.push(`${part.name}: visual connection released; this does not establish a real fracture.`);
  }
  return observations.length ? observations : ["Original artist reconstruction; no deformation or released connection captured."];
}

export function handoffText(capture, riderReport) {
  const report = riderReport ? "Fictional rider reports headache and dizziness at first contact. No examination result supplied. This authored report is independent of the model edits." : "No rider report supplied. Symptoms, head contact and loss of consciousness remain unknown.";
  return [
    "MECHANISM-TO-MEDICAL CENTER · MOTORCYCLE STUDY",
    "EDUCATIONAL PROTOTYPE · VIRTUAL SCENE · NOT AN APPROVED CLINICAL FORM",
    "MECHANISM / SCENE OBSERVATIONS\n" + capture.observations.join("\n"),
    "SOURCE / TIME\nVisitor-created 3D scene, captured " + capture.capturedAt + ". Study elapsed " + (capture.elapsedMs / 1000).toFixed(1) + " s since module initialization; this is not an incident time. Contact coordinates, when present, are uncalibrated model coordinates.",
    "RIDER / SEPARATE SOURCE\n" + report,
    "ACTIONS / RECEIVING TEAM\nThis browser capture is the only action documented. Medical assessment, treatment, transport, receiving clinician and acceptance are not supplied.",
    "UNRESOLVED\nReal incident sequence, speed, physical force, rider/head motion, protection condition, other injuries, clinical findings, symptom progression, diagnosis and fitness to compete.",
    "The scene demonstrates evidence provenance. It does not predict injury or recovery. Motorcycle procedures and clinical decisions require the responsible medical team and applicable event guidance.",
    "Design rationale: AHRQ TeamSTEPPS Tool: Handoff (May 2023), https://www.ahrq.gov/teamstepps-program/curriculum/communication/tools/handoff.html",
    "Symptom context: FIA Concussion in Motorsports leaflet (2024), https://www.fia.com/sites/default/files/concussion_leaflet_12062024_1.pdf · awareness guidance, not a motorcycle event protocol.",
    "Model: (FREE) Honda CRF 450 by Jacobdesigns · CC BY 4.0 · https://sketchfab.com/3d-models/free-honda-crf-450-c80f0e732e844580af412958c9d67315 · authored deformation, not manufacturer CAD.",
  ].join("\n\n");
}
