import { afterEach, expect, it, vi } from "vitest";
import { InMemoryTraceStore } from "@/lib/reasonos/core/store";
import { FixedClock, RandomIdGenerator, SequenceIdGenerator } from "@/lib/reasonos/core/runtime";
import { causalAncestors, replay } from "@/lib/reasonos/core/replay";
import { evaluateKernelConstraints, scoreExpansionPaths } from "@/lib/reasonos/core/constraints";
import { buildExpansionEvaluation, ECG_PLUGIN } from "@/lib/reasonos/reference-ecg-plugin";
import { createWorkspaceTrace, workspaceStates } from "@/lib/reasonos/workspace";
import type {
  Actor, DomainConstraint, ExpansionEvaluation, ProvenanceId, State, StateId,
  Trace, TransformationDraft, TransformationId,
} from "@/lib/reasonos/core/types";

const [original] = workspaceStates(createWorkspaceTrace("synthetic", {}));
const actor: Actor = { id: original.provenance.actorId, label: "Learner", kind: "learner", version: "1", authority: null };
const stateId = (id: string) => id as StateId;
function state(id: string): State {
  return {
    ...original, id: stateId(id), domainId: ECG_PLUGIN.id,
    provenance: { ...original.provenance, id: ("state-" + id) as ProvenanceId,
      domainId: ECG_PLUGIN.id, domainVersion: ECG_PLUGIN.version },
  };
}
function draft(id: string, ...inputs: string[]): TransformationDraft {
  const outputState = { ...state(id), causalStage: "observation" as const };
  return {
    outputState, id: id as TransformationId, actorId: actor.id, inputStateIds: inputs.map(stateId),
    operator: "Observe", attemptedAt: original.createdAt, payload: {},
    provenance: { ...outputState.provenance, id: ("attempt-" + id) as ProvenanceId },
    expansionEvaluation: null,
  };
}
function fixture() {
  const store = new InMemoryTraceStore({ clock: new FixedClock(original.createdAt), ids: new SequenceIdGenerator() });
  const registered = store.registerActor(store.createTrace(), actor);
  const source = store.seedState(registered, state("input"));
  const trace = store.seedState(source, state("compression"));
  return { store, trace };
}

afterEach(() => vi.unstubAllGlobals());

it.each([true, false])("generates UUID-shaped local identifiers without randomUUID, random bytes available %s", bytes => {
  vi.stubGlobal("crypto", bytes ? { getRandomValues: (array: Uint8Array) => array.fill(255) } : undefined);
  const ids = new RandomIdGenerator();
  for (const value of [ids.traceId(), ids.eventId()]) {
    expect(value).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  }
});

it("requires a registered actor and unique provenance across seeds, drafts and outputs", () => {
  const { store, trace } = fixture();
  const item = state("input");
  expect(() => store.seedState(store.createTrace(), item)).toThrow(/unknown actor/);
  expect(() => store.registerActor(trace, actor)).toThrow(/already exists/);
  expect(() => store.seedState(trace, item)).toThrow(/already exists/);
  expect(() => store.seedState(trace, { ...item, id: stateId("copy") })).toThrow(/provenance/);
  const proposal = draft("next", "input");
  const append = (patch: Partial<TransformationDraft>) => store.append(trace, { ...proposal, ...patch }, null);
  expect(() => append({ provenance: item.provenance })).toThrow(/Transformation provenance/);
  expect(() => append({ outputState: item })).toThrow(/Output provenance/);
  expect(() => append({ provenance: proposal.outputState.provenance })).toThrow(/distinct provenance/);
  const receipt = append({});
  expect(() => store.append(receipt.trace, proposal, null)).toThrow(/Transformation .* already exists/);
  expect(receipt.entry.recordedAt).toEqual(original.createdAt);
  expect(receipt.entry.sequence).toBe(trace.entries.length + 1);
});

it("checks imported trace identity, ordering, event uniqueness and predecessor continuity", () => {
  const { trace, store } = fixture();
  const [first, second, third] = trace.entries;
  expect(() => store.verify({ ...trace, id: store.createTrace().id })).toThrow(/another trace/);
  const verify = (entries: Trace["entries"]) => store.verify({ ...trace, entries });
  expect(() => verify([first, first])).toThrow(/Duplicate event/);
  expect(() => verify([first, third])).toThrow(/discontinuity/);
  expect(() => verify([first, { ...second, previousHash: null }])).toThrow(/predecessor/);
  expect(() => verify([first, { ...second, event: third.event }])).toThrow(/hash mismatch/);
});

it("rejects mismatched plugins, inconsistent evaluation and incorrect result labels", () => {
  const { trace, store } = fixture();
  const proposal = draft("result", "input");
  expect(() => store.append(trace, proposal, { ...ECG_PLUGIN, version: "wrong" })).toThrow(/identity/);
  const rule = ECG_PLUGIN.constraints.find(c => c.code === "ECG.ReferencePathValidated")!;
  const append = (evaluate: DomainConstraint["evaluate"]) =>
    store.append(trace, proposal, { ...ECG_PLUGIN, constraints: [{ ...rule, evaluate }] });
  let counter = 0;
  expect(() => append(ctx => ({ ...rule.evaluate(ctx), reason: String(++counter) }))).toThrow(/non-deterministic/);
  expect(() => append(ctx => ({ ...rule.evaluate(ctx), code: "other" }))).toThrow(/identity envelope/);
});

it("deduplicates accepted ancestors and keeps rejected downstream attention out of replay", () => {
  const { trace, store } = fixture();
  const a = store.append(trace, draft("a", "input"), null);
  const b = store.append(a.trace, draft("b", "input"), null);
  const c = store.append(b.trace, draft("combined", "a", "b"), null);
  const late = draft("late", "combined");
  const denied = store.append(c.trace, { ...late, outputState: { ...late.outputState, causalStage: "attention" } }, null);
  const view = replay(denied.trace);
  expect(view.rejectedTransformations).toEqual([denied.transformation]);
  expect(view.states.has(late.outputState.id)).toBe(false);
  expect(causalAncestors(view, stateId("combined")).map(s => s.id).sort()).toEqual(["a", "b", "input"]);
  expect(causalAncestors(view, late.outputState.id)).toEqual([]);
  const cycle = store.append(c.trace, { ...late, outputState: { ...late.outputState, id: stateId("input") } }, null);
  expect(cycle.transformation.constraints).toContainEqual(expect.objectContaining({ code: "AcyclicCausation", passed: false }));
});

function axis() {
  return buildExpansionEvaluation({
    patternId: "normal axis", compressionStateId: stateId("compression"),
    available: [{ stateId: stateId("input"), assertions: [{ conceptId: "axis-angle", polarity: "present" }] }],
    selectedStateIds: [stateId("input")],
  });
}

it("checks expansion inputs, evidence, graph consistency, provenance and warning status independently", () => {
  const { trace } = fixture();
  const view = replay(trace);
  const model = axis();
  const proposal = { ...draft("out", "compression", "input"), operator: "Expand", expansionEvaluation: model };
  const evaluate = (patch: Partial<ExpansionEvaluation>) => evaluateKernelConstraints(view,
    { ...proposal, expansionEvaluation: { ...model, ...patch } }).find(c => c.code === "CompressExpandInverse")!;
  expect(evaluate({})).toMatchObject({ passed: true, details: { score: 1, matchedPathId: "vector-angle-method" } });
  expect(evaluate({ evaluatorPluginVersion: "old" })).toMatchObject({ passed: false, details: { identityMatches: false } });
  expect(evaluate({ compressionStateId: stateId("missing") }).details.referencesExist).toBe(false);
  expect(evaluate({ selectedEvidenceIds: [stateId("missing")] }).details.structurallyLinked).toBe(false);
  expect(evaluate({ selectedEvidenceIds: [] }).passed).toBe(false);
  expect(evaluate({ availableEvidenceIds: [stateId("input"), stateId("input")] }).details.referenceGraphValid).toBe(false);
  const graph = model.referenceGraph;
  const [first, second] = graph.paths;
  const invalid = [
    { ...graph, paths: [first, { ...second, priorProbability: 1 }] },
    { ...graph, paths: [first, { ...second, consensusFields: [] }] },
    { ...graph, paths: [first, { ...second, modelProvenanceRefs: [] }] },
    { ...graph, transitions: [{ ...graph.transitions[0], explanationOperators: [] }] },
    { ...graph, transitions: [{ ...graph.transitions[0], toPathId: first.id }] },
  ];
  for (const referenceGraph of invalid) expect(evaluate({ referenceGraph }).details.referenceGraphValid).toBe(false);
  const warning = ECG_PLUGIN.constraints.find(c => c.code === "ECG.ReferencePathValidated")!;
  expect(warning.evaluate({ trace: view, draft: proposal })).toMatchObject({ passed: false, severity: "warning" });
  const validated = { ...graph, paths: [first, { ...second, validationStatus: "validated" as const, expertCount: 2 }] };
  expect(warning.evaluate({ trace: view, draft: { ...proposal, expansionEvaluation: { ...model, referenceGraph: validated } } }).passed).toBe(true);
  expect(scoreExpansionPaths({ ...model, referenceGraph: { ...graph, paths: [] } })).toMatchObject({ score: 0, matchedPathId: null });
});

it("requires an explanation from the same recording when switching between axis methods", () => {
  const { trace, store } = fixture();
  const payload = { patternId: "NORMAL AXIS", recordingId: "A", matchedPathId: "quadrant-method" };
  const prior = store.append(trace, { ...draft("prior", "input"), operator: "Compress", payload }, null);
  const current = { ...draft("next", "prior"), operator: "Expand", payload: { ...payload, matchedPathId: "vector-angle-method" } };
  const rule = ECG_PLUGIN.constraints.find(c => c.code === "ECG.PathTransitionExplained")!;
  const evaluate = (history: Trace) => rule.evaluate({ trace: replay(history), draft: current });
  expect(evaluate(trace).passed).toBe(true);
  expect(evaluate(prior.trace).passed).toBe(false);
  const revision = (recordingId: string) => store.append(prior.trace, {
    ...draft("revision", "input"), operator: "Revise", payload: { recordingId },
  }, null).trace;
  expect(evaluate(revision("B")).passed).toBe(false);
  expect(evaluate(revision("A"))).toMatchObject({ passed: true, details: { explanationOperator: "Revise" } });
});
