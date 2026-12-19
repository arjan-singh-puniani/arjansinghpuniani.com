import { expect, it } from "vitest";
import {
  ECG_PLUGIN,
  buildExpansionEvaluation,
  evidenceConceptAssertions,
  evidenceConcepts,
  matchEvidencePath,
} from "@/lib/reasonos/reference-ecg-plugin";
import type {
  DomainConstraintContext,
  StateId,
} from "@/lib/reasonos/core/browser";

// Supply just the state and draft fields read by the domain validators.
type Payload = Record<string, unknown>;
function evaluate(
  code: string,
  operator: string,
  payload: Payload,
  inputs: Payload[] = [],
  output: Payload = {},
) {
  const constraint = ECG_PLUGIN.constraints.find(
    (c) => c.code === "ECG." + code,
  )!;
  const context = {
    draft: {
      operator,
      payload,
      inputStateIds: inputs.map((_, index) => String(index)),
      outputState: { payload: output, provenance: { revisionOf: null } },
      provenance: { revisionOf: null },
      expansionEvaluation: null,
    },
    trace: {
      states: new Map(inputs.map((input, index) => [String(index), input])),
      acceptedTransformations: [],
    },
  } as unknown as DomainConstraintContext;
  return constraint.evaluate(context);
}

const rawOperation = { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } };

it("binds measurements to the referenced calibration, including optional recording identity", () => {
  const ready = (input: Payload, output: Payload) =>
    evaluate(
      "MeasurementReady",
      "Measure",
      { calibrationId: "a", rawOperation },
      [{ role: "calibration", payload: input }],
      output,
    ).passed;
  expect(
    ready({ calibrationId: "a", recordingId: "r" }, { recordingId: "r" }),
  ).toBe(true);
  expect(ready({ calibrationId: "b" }, {})).toBe(false);
  const calibration = [
    { role: "calibration", payload: { calibrationId: "a", recordingId: "r" } },
  ];
  const draft = { calibrationId: "a", recordingId: "s", rawOperation };
  expect(
    evaluate("MeasurementReady", "Measure", draft, calibration, {
      recordingId: "r",
    }).passed,
  ).toBe(false);
  expect(
    evaluate(
      "MeasurementReady",
      "Measure",
      { ...draft, recordingId: "r" },
      calibration,
    ).passed,
  ).toBe(true);
  expect(
    ready({ calibrationId: "b", recordingId: "r" }, { recordingId: "r" }),
  ).toBe(false);
  expect(
    ready({ calibrationId: "a", recordingId: "s" }, { recordingId: "r" }),
  ).toBe(false);
});

it.each([
  null,
  [],
  { a: rawOperation.a, b: rawOperation.a },
  { a: rawOperation.a, b: { x: NaN, y: 4 } },
])("rejects invalid or coincident calipers %j", (operation) => {
  expect(
    evaluate(
      "MeasurementReady",
      "Measure",
      { calibrationId: "a", rawOperation: operation },
      [
        {
          role: "calibration",
          payload: { calibrationId: "a", recordingId: "r" },
        },
      ],
      { recordingId: "r" },
    ).passed,
  ).toBe(false);
});

it("distinguishes lead I from II and III and preserves explicit negation", () => {
  for (const label of ["Lead II", "Lead III", "I measured QRS duration in lead II."]) {
    expect(evidenceConcepts(label, "", [])).not.toContain("lead-i-polarity");
  }
  expect(
    evidenceConceptAssertions("Lead I not assessed", "", []),
  ).toContainEqual({
    conceptId: "lead-i-polarity",
    polarity: "absent",
  });
  expect(evidenceConcepts("Lead I positive", "", [])).toContain("lead-i-polarity");
  expect(evidenceConcepts("", "", ["I"])).toContain("lead-i-polarity");
});

it("excludes negated observations from positive pathway requirements", () => {
  const available = [
    {
      stateId: "pr" as StateId,
      assertions: evidenceConceptAssertions("PR not measured", "", []),
    },
    {
      stateId: "qrs" as StateId,
      assertions: evidenceConceptAssertions("QRS duration", "", []),
    },
    {
      stateId: "qt" as StateId,
      assertions: evidenceConceptAssertions("QT interval", "", []),
    },
  ];
  const args = {
    patternId: "NORMAL INTERVALS",
    available,
    selectedStateIds: available.map((a) => a.stateId),
  };
  const match = matchEvidencePath(args);
  expect(match.score).toBeLessThan(1);
  expect(match.score).toBeGreaterThan(0);
  const evaluation = buildExpansionEvaluation({
    ...args,
    compressionStateId: "c" as StateId,
  });
  expect(evaluation.patternId).toBe("normal intervals");
  expect(evaluation.minimumScore).toBe(0.85);
  expect(
    evaluation.referenceGraph.paths[0].consensusFields[0].evidenceStateIds,
  ).toEqual([]);
  expect(() => matchEvidencePath({ ...args, patternId: "unlisted" })).toThrow(
    /Unknown ECG expansion pattern/,
  );
});

it("requires location, a lead reference and a non-machine witness for observations", () => {
  const observation = {
    text: "Synthetic sample",
    location: "segment 4",
    leadOrLeads: ["aVF"],
  };
  const localized = (p: Payload) =>
    evaluate("ObservationLocalized", "Observe", p).passed;
  expect(localized(observation)).toBe(true);
  expect(localized({ ...observation, location: "  " })).toBe(false);
  expect(localized({ ...observation, leadOrLeads: [null] })).toBe(false);
  const machine = { provenance: { witnessType: "machine-derived" } };
  expect(
    evaluate("MachineNotTruth", "Observe", observation, [machine]).passed,
  ).toBe(false);
  expect(
    evaluate("MachineNotTruth", "Observe", observation, [
      machine,
      { provenance: { witnessType: "learner-derived" } },
    ]).passed,
  ).toBe(true);
});

it("checks pattern membership, grounding and explicit comparison classifications", () => {
  const known = (patternId: string) =>
    evaluate("CompressionKnown", "Compress", { patternId }).passed;
  expect(known("NORMAL AXIS")).toBe(true);
  expect(known("unlisted")).toBe(false);
  const observation = { role: "localized-observation" };
  expect(
    evaluate("CompressionGrounded", "Compress", {}, [observation]).passed,
  ).toBe(false);
  expect(
    evaluate("CompressionGrounded", "Compress", {}, [observation, observation])
      .passed,
  ).toBe(true);
  expect(
    evaluate("CompareClassified", "Compare", { classification: "stable" })
      .passed,
  ).toBe(true);
  expect(
    evaluate("CompareClassified", "Compare", {
      classification: "measurement-variability",
    }).passed,
  ).toBe(true);
  expect(
    evaluate("CompareClassified", "Compare", { classification: "other" })
      .passed,
  ).toBe(false);
  expect(evaluate("ReferencePathValidated", "Expand", {})).toMatchObject({
    passed: false,
    severity: "warning",
  });
});

it("blocks closure with outstanding checks, unsupported revisions or insufficient alternatives", () => {
  const observation = {
    role: "localized-observation",
    provenance: { witnessType: "learner-derived" },
    payload: {},
  };
  const payload = {
    stoppingRule: "Reviewed all evidence",
    rejectedAlternatives: "Changed acquisition scale",
  };
  expect(
    evaluate("DecisionClosure", "Decide", payload, [observation]).passed,
  ).toBe(true);
  expect(
    evaluate("DecisionClosure", "Decide", payload, [
      { ...observation, payload: { killCriterion: { status: "unexamined" } } },
    ]).passed,
  ).toBe(false);
  expect(
    evaluate(
      "DecisionClosure",
      "Decide",
      { ...payload, rejectedAlternatives: "" },
      [observation],
    ).passed,
  ).toBe(false);
  expect(
    evaluate("RevisionGrounded", "Revise", { reason: "Rechecked source" }, [
      observation,
    ]).passed,
  ).toBe(false);
  expect(
    evaluate(
      "ContradictionLinked",
      "DetectContradiction",
      { description: "Scale mismatch" },
      [observation, { role: "candidate-explanation" }],
    ).passed,
  ).toBe(true);
});
