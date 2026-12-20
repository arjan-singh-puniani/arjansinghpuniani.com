import { expect, it } from "vitest";
import { createWorkspaceTrace, workspaceStates } from "@/lib/reasonos/workspace";
import { buildExpansionEvaluation } from "@/lib/reasonos/reference-ecg-plugin";
import { validateDraft, validateProvenance, validateState, ValidationError } from "@/lib/reasonos/core/validation";
import type { ActorId, ExpansionPathModel, TransformationDraft, TransformationId } from "@/lib/reasonos/core/types";

const [source] = workspaceStates(createWorkspaceTrace("fixture", {}));
const { provenance } = source;
const evaluation = buildExpansionEvaluation({
  patternId: "normal intervals", available: [], selectedStateIds: [], compressionStateId: source.id,
});
const graph = evaluation.referenceGraph;
const path = graph.paths[0];
const draft: TransformationDraft = {
  id: "example" as TransformationId, operator: "Expand", actorId: provenance.actorId,
  inputStateIds: [source.id], outputState: source, attemptedAt: source.createdAt,
  provenance, payload: {}, expansionEvaluation: evaluation,
};
const withGraph = (referenceGraph: typeof graph) => ({
  ...draft, expansionEvaluation: { ...evaluation, referenceGraph },
});

it("accepts confidence boundaries with an explicit basis and rejects invalid confidence", () => {
  const rated = { ...provenance, confidenceBasis: "fixture rating" };
  for (const confidence of [0, 1]) expect(() => validateProvenance({ ...rated, confidence })).not.toThrow();
  for (const confidence of [NaN, Infinity, -0.1, 1.1]) {
    expect(() => validateProvenance({ ...rated, confidence })).toThrow(/confidence/);
  }
  expect(() => validateProvenance({ ...provenance, confidence: 0 })).toThrow(/confidenceBasis/);
});

it("checks nested values, actor attribution and unique inputs", () => {
  expect(() => validateDraft(draft)).not.toThrow();
  expect(() => validateState({ ...source, domainId: "different" })).toThrow(/domainId/);
  expect(() => validateDraft({ ...draft, payload: { list: [null, { value: Infinity }] } })).toThrow(/non-finite/);
  expect(() => validateDraft({ ...draft, actorId: "other" as ActorId })).toThrow(/actorId/);
  expect(() => validateDraft({ ...draft, inputStateIds: [source.id, source.id] })).toThrow(/duplicates/);
  expect(() => validateDraft({ ...draft, operator: " " })).toThrow(/non-empty/);
});

it("rejects duplicate path identities and dangling transitions", () => {
  const other = { ...path, id: "alternative" };
  const transition = { fromPathId: path.id, toPathId: other.id, requiresExplanation: true, explanationOperators: ["Revise"] };
  const connected = { ...graph, paths: [path, other], transitions: [transition] };
  expect(() => validateDraft(withGraph(connected))).not.toThrow();
  expect(() => validateDraft(withGraph({ ...connected, paths: [path] }))).toThrow(/existing paths/);
  expect(() => validateDraft(withGraph({ ...connected, paths: [other] }))).toThrow(/existing paths/);
  expect(() => validateDraft(withGraph({ ...connected, paths: [path, path] }))).toThrow(/unique/);
  expect(() => validateDraft(withGraph({ ...graph, paths: [] }))).toThrow(/empty/);
});

it("keeps invalid expert counts, priors and consensus weights out of expansion scoring", () => {
  const invalid: Partial<ExpansionPathModel>[] = [
    { priorProbability: -1 }, { priorProbability: 1.01 }, { expertCount: 1.5 },
    { validationStatus: "validated", expertCount: 0 }, { modelProvenanceRefs: [] },
    { consensusFields: [{ id: "test", weight: 2, evidenceStateIds: [] }] },
  ];
  for (const patch of invalid) {
    const model = { ...graph, paths: [{ ...path, ...patch }] };
    expect(() => validateDraft(withGraph(model))).toThrow(ValidationError);
  }
  expect(() => validateDraft({ ...draft, expansionEvaluation: { ...evaluation, minimumScore: 2 } })).toThrow(/minimumScore/);
});
