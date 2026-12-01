import { describe, expect, it } from "vitest";
import { responseFor, responseWeight } from "../public/motorcycle-mechanism-lab/mechanics.js";
import { sceneObservations, handoffText } from "../public/motorcycle-mechanism-lab/handoff.js";

describe("authored motorcycle response and handoff",() => {
  it("holds a beam's upper region while increasing displacement toward its free end",() => {
    const profile = responseFor("fork");
    expect(responseWeight([0,1,0],[0,0,0],profile,1,1,1)).toBe(0);
    expect(responseWeight([0,.5,0],[0,0,0],profile,1,1,1)).toBeCloseTo(.25);
    expect(responseWeight([0,0,0],[0,0,0],profile,1,1,1)).toBe(1);
    expect(responseWeight([0,-10,0],[0,0,0],profile,1,1,1)).toBe(1);
  });
  it("keeps a panel's held end fixed, bounds its bend and leaves remote surfaces unchanged",() => {
    const profile = responseFor("front-fender");
    expect(responseWeight([0,0,0],[0,0,1],profile,2,0,1)).toBe(0);
    expect(responseWeight([0,0,1],[0,0,1],profile,2,0,1)).toBe(1);
    expect(responseWeight([4,0,1],[0,0,1],profile,2,0,1)).toBe(0);
    expect(responseWeight([0,0,10],[0,0,1],profile,2,0,1)).toBe(1);
  });
  it("does not turn engine contact into soft deformation or clinical findings",() => {
    const profile = responseFor("engine");
    expect(profile.depth).toBe(0);
    expect(responseWeight([0,0,0],[0,0,0],profile,1,1,1)).toBe(0);
    const observation = sceneObservations([{name:"Engine",contacted:true,deformed:false,released:false,response:profile.description}]);
    expect(observation[0]).toContain("internal or structural failure is not modelled");
  });
  it("keeps an independently supplied rider report identical when machine observations change",() => {
    const capture = {capturedAt:"2026-12-01T04:00:00Z",elapsedMs:1000,observations:["Front fender folded."]};
    const first = handoffText(capture,true);
    const second = handoffText({...capture,observations:["Wheel surfaces flattened."]},true);
    expect(first.split("RIDER / SEPARATE SOURCE")[1]).toBe(second.split("RIDER / SEPARATE SOURCE")[1]);
    expect(handoffText(capture,false)).toContain("No rider report supplied");
    expect(first).toContain("this is not an incident time");
    expect(first).toContain("EDUCATIONAL PROTOTYPE");
    expect(first).toContain("acceptance are not supplied");
    expect(first).not.toMatch(/concussion confirmed|days to recover|fit to race/i);
  });
});
