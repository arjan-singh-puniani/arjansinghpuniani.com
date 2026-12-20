import { afterEach, expect, it, vi } from "vitest";
import {
  createArcadeBall, createBall, ensureArcadeNetClearance, fillTrajectory,
  predictTrajectory, resolveRacketContact, stepArcadeBallInPlace, stepBall,
} from "@/lib/vector-tennis";
import { TennisAudio } from "@/lib/tennis/audio";
import {
  applyContactToScore, coachObservation, createRunResult, createRunScore,
  endRun, meanAbsoluteTimingError, transitionEndlessRally,
} from "@/lib/tennis/endless-rally-machine";

afterEach(() => vi.unstubAllGlobals());

it("predicts the same flight in the preview and reusable drawing buffer without changing play", () => {
  const ball = createBall();
  const path = predictTrajectory(ball);
  const buffer = new Float32Array(19).fill(-1);
  expect(fillTrajectory(ball, buffer)).toBe(9);
  expect(buffer[18]).toBe(-1);
  expect(path[0]).toMatchObject({ x: stepBall(ball, 1 / 60).x, y: stepBall(ball, 1 / 60).y });
  for (const [index, point] of path.slice(0, 9).entries()) {
    expect(buffer[index * 2]).toBeCloseTo(point.x, 6);
    expect(buffer[index * 2 + 1]).toBeCloseTo(point.y, 6);
  }
  expect(ball).toEqual(createBall());
  const expiring = { ...ball, age: 7 };
  expect(predictTrajectory(expiring)).toHaveLength(1);
  expect(fillTrajectory(expiring, buffer)).toBe(1);
  expect(predictTrajectory({ ...ball, active: false })).toEqual([]);
});

it("rejects spurious collisions, including invalid racket geometry", () => {
  const ball = createBall();
  const racket = { x: ball.x, y: ball.y, headSpeed: 1, angle: 0, mode: "flat" as const };
  for (const patch of [{ x: 0 }, { x: NaN }, { y: Infinity }, { angle: NaN }, { headSpeed: NaN }, { headSpeed: 0 }]) {
    expect(resolveRacketContact(ball, { ...racket, ...patch })).toBeNull();
  }
  for (const patch of [{ active: false }, { vx: 2 }, { vy: NaN }]) {
    expect(resolveRacketContact({ ...ball, ...patch }, racket)).toBeNull();
  }
  expect(resolveRacketContact(ball, racket)?.quality).toBe("Sweet spot");
  expect(resolveRacketContact(ball, { ...racket, y: ball.y + 0.04, mode: "slice" })?.quality).toBe("Off-center");
  expect(resolveRacketContact(ball, { ...racket, y: ball.y - 0.07 })?.quality).toBe("Frame");
});

it("leaves stopped and distant shots alone and recovers after invalid simulation steps", () => {
  const stopped = { ...createArcadeBall(), active: false };
  expect(stepArcadeBallInPlace(stopped, 1)).toBe(stopped);
  const slow = { ...createArcadeBall(), vz: 0.1, vy: -1 };
  expect(ensureArcadeNetClearance(slow)).toEqual(slow);
  for (const dt of [0, NaN, -1]) {
    expect(stepArcadeBallInPlace(createArcadeBall("player"), dt)).toEqual(createArcadeBall());
  }
  const huge = Number.MAX_VALUE;
  expect(stepBall({ ...createBall(), spin: huge, vx: huge }, 1)).toEqual(createBall());
  expect(stepArcadeBallInPlace({ ...createArcadeBall(), topspin: huge }, 10)).toEqual(createArcadeBall());
});

it("excludes unmeasured failure timing from averages and freezes finished scores", () => {
  const score = createRunScore();
  const contact = { label: "DEFENSIVE" as const, timingErrorMs: -25, successful: true,
    restitution: 1, spinTransfer: 1, paceScale: 1, directionalControl: 1 };
  expect(meanAbsoluteTimingError(score)).toBe(0);
  expect(createRunResult(score, "unreachable", "UNREACHABLE", NaN).meanTimingErrorMs).toBe(0);
  const first = applyContactToScore(score, contact);
  const second = applyContactToScore(first, { ...contact, label: "SCRAMBLE", timingErrorMs: 5 });
  expect(second.precisionScore).toBe(125);
  expect(meanAbsoluteTimingError(second)).toBe(15);
  expect(createRunResult(second, "long", "LONG", NaN).meanTimingErrorMs).toBe(15);
  const ended = endRun(second);
  expect(applyContactToScore(ended, contact)).toBe(ended);
  expect(endRun(ended)).toBe(ended);
  expect(transitionEndlessRally("PAUSED", "CONTACT")).toBe("PAUSED");
  expect(transitionEndlessRally("RESULTS", "RESET")).toBe("READY");
});

it("bases coaching on observed frame, clearance and reachability failures", () => {
  const score = createRunScore();
  const telemetry = {
    ballX: -0.75, racketX: 0.5, ballZ: 0, racketZ: 0, ballHeight: 0.2, racketHeight: 0.2,
    racketFaceNormalZ: 1, racketHeadSpeed: 1, stringBedOffset: -0.94, incomingSpeed: 1,
    incomingSpin: 0, difficultyTier: 1, reachabilityPassed: false,
  };
  expect(coachObservation("frame", 0, score, telemetry)).toContain("94%");
  expect(coachObservation("frame", 0, score, { ...telemetry, racketFaceNormalZ: 0 })).toContain("90°");
  expect(coachObservation("frame", 0, score)).toContain("frame contact");
  expect(coachObservation("net", 0, score)).toContain("clearance");
  expect(coachObservation("long", 0, score)).toContain("long");
  expect(coachObservation("unreachable", 0, score, telemetry)).toContain("1.25 court units");
  expect(coachObservation("unreachable", 0, score)).toContain("center");
  expect(coachObservation("unreachable", 0, { ...score, rally: 8 })).toContain("placement");
});

function audioNode() {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  return {
    gain: param(), frequency: param(), delayTime: param(), Q: param(), threshold: param(),
    knee: param(), ratio: param(), attack: param(), release: param(),
    connect: (other: AudioNode) => other, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    onended: null as (() => void) | null,
  };
}

class TestContext {
  state = "running";
  currentTime = 5;
  sampleRate = 8000;
  destination = audioNode();
  sources: ReturnType<typeof audioNode>[] = [];
  createGain = audioNode;
  createBiquadFilter = audioNode;
  createDelay = audioNode;
  createDynamicsCompressor = audioNode;
  createBuffer = () => ({ getChannelData: () => new Float32Array(100) });
  createOscillator() {
    const node = audioNode();
    this.sources.push(node);
    return node;
  }
  createBufferSource = this.createOscillator;
  close = vi.fn(async () => { this.state = "closed"; });
}

it("closes partially initialized audio contexts and can retry after failure", () => {
  const broken = new TestContext();
  broken.createGain = () => { throw new Error("denied"); };
  const working = new TestContext();
  const audio = new TennisAudio(() => (broken.state === "closed" ? working : broken) as unknown as AudioContext);
  audio.unlock();
  expect(broken.close).toHaveBeenCalledOnce();
  expect(audio.debugSnapshot().hasContext).toBe(false);
  audio.unlock();
  audio.cuePulse();
  expect(working.sources).toHaveLength(1);
  audio.dispose();
  audio.dispose();
  expect(working.close).toHaveBeenCalledOnce();
});

it("schedules each court sound, deduplicates milestones and releases completed voices", () => {
  const context = new TestContext();
  vi.stubGlobal("AudioContext", class { constructor() { return context; } });
  const audio = new TennisAudio();
  audio.unlock();
  const sounds = [
    () => audio.opponentImpact(), () => audio.bounce(), () => audio.cuePulse(), () => audio.net(),
    () => audio.result(true), () => audio.result(false), () => audio.personalBestMilestone("TIED BEST"),
    () => audio.personalBestMilestone("NEW BEST"),
    ...(["FRAME", "CLEAN", "SCRAMBLE", "DEFENSIVE", "PERFECT"] as const).map(label => () => audio.impact(label)),
  ];
  for (const sound of sounds) {
    const start = context.sources.length;
    sound();
    const sources = context.sources.slice(start);
    expect(sources.length).toBeGreaterThan(0);
    expect(audio.debugSnapshot().activeVoices).toBe(sources.length);
    for (const voice of sources) {
      expect(voice.start.mock.calls[0][0]).toBeGreaterThan(context.currentTime);
      expect(voice.stop.mock.calls[0][0]).toBeGreaterThan(voice.start.mock.calls[0][0]);
      voice.onended!();
      expect(voice.disconnect).toHaveBeenCalledOnce();
    }
    expect(audio.debugSnapshot().activeVoices).toBe(0);
  }
  expect(audio.personalBestMilestone("NEW BEST")).toBe(false);
  expect(audio.debugSnapshot().emittedEvents).toBe(sounds.length);
  audio.dispose();
});
