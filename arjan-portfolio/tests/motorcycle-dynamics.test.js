import {describe,it,expect} from "vitest";
import {AssemblyDynamics,massFactors} from "../public/motorcycle-mechanism-lab/dynamics.js";
const box = (id,mass,center=[0,2,0],half=[.15,.2,.25]) => ({id,mass,center,quaternion:[0,0,0,1],originOffset:[0,0,0],dynamic:true,shapes:[{kind:"box",half,offset:[0,0,0],quaternion:[0,0,0,1]}]});
const advance = (simulation,seconds,hz=120) => {for(let i=0;i<seconds*hz;i++)simulation.step(1/hz);};

describe("motorcycle rigid body interaction",()=>{
  it("gives a heavy assembly more grab lag without making gravity mass-dependent",()=>{
    const light=new AssemblyDynamics(),heavy=new AssemblyDynamics();light.rebuild([box("part",.5)]);heavy.rebuild([box("part",16)]);
    advance(light,.1);advance(heavy,.1);expect(light.pose("part").position[1]).toBeCloseTo(heavy.pose("part").position[1],5);
    for(const sim of [light,heavy]){const point=sim.pose("part").position;sim.startGrab("part",point);sim.moveGrab([point[0]+.7,point[1],point[2]]);advance(sim,.12);}
    expect(light.pose("part").position[0]).toBeGreaterThan(heavy.pose("part").position[0]*2);
  });
  it("rotates an off-centre grab under gravity rather than assigning a landing angle",()=>{
    const sim=new AssemblyDynamics();sim.rebuild([box("part",2)]);sim.startGrab("part",[.15,2.2,0]);sim.moveGrab([.45,2.2,0]);advance(sim,.5);
    expect(Math.abs(sim.pose("part").quaternion[2])).toBeGreaterThan(.03);
    const previous=sim.pose("part").quaternion;sim.drop();advance(sim,.1);expect(sim.pose("part").quaternion).not.toEqual(previous);
  });
  it("drops under gravity, lands on collision geometry and loses motion through friction",()=>{
    const sim=new AssemblyDynamics();sim.rebuild([box("part",3)]);sim.entries.get("part").body.velocity.set(1,0,0);advance(sim,4);
    const state=sim.pose("part");expect(state.position[1]).toBeGreaterThan(.14);expect(state.position[1]).toBeLessThan(.27);expect(sim.entries.get("part").body.velocity.length()).toBeLessThan(.08);expect(state.moving).toBe(false);
  });
  it("preserves a compound island's origin when its centre of mass is offset",()=>{
    const sim=new AssemblyDynamics();sim.rebuild([{...box("fork",10),originOffset:[0,-.3,.1]}]);
    expect(sim.pose("fork").position).toEqual([0,2.3,-.1]);expect(sim.entries.get("fork").body.inertia.length()).toBeGreaterThan(0);
  });
  it("keeps two free bodies from passing through one another on the ground",()=>{
    const sim=new AssemblyDynamics();sim.rebuild([box("a",2,[0,.2,0]),box("b",2,[.6,.2,0])]);sim.entries.get("a").body.velocity.set(2,0,0);advance(sim,1);
    expect(sim.pose("b").position[0]-sim.pose("a").position[0]).toBeGreaterThan(.28);
  });
  it("has consistent settled results at 30 and 120 displayed frames per second",()=>{
    const a=new AssemblyDynamics(),b=new AssemblyDynamics();for(const sim of [a,b])sim.rebuild([box("part",2)]);advance(a,3,30);advance(b,3,120);
    a.pose("part").position.forEach((value,i)=>expect(value).toBeCloseTo(b.pose("part").position[i],3));
  });
  it("uses the same solver for an immediate reduced-motion resting state",()=>{
    const sim=new AssemblyDynamics();sim.rebuild([box("part",2)]);sim.settle();expect(sim.pose("part").moving).toBe(false);expect(sim.pose("part").position[1]).toBeGreaterThan(.19);
  });
  it("ignores nonfinite grab input and restores finite solver state on rebuild",()=>{
    const sim=new AssemblyDynamics();sim.rebuild([box("part",2)]);sim.startGrab("part",[0,2,0]);sim.moveGrab([NaN,0,0]);advance(sim,.1);expect(sim.pose("part").position.every(Number.isFinite)).toBe(true);
    sim.rebuild([{...box("part",2),dynamic:false}]);expect(sim.grabPoints()).toBe(null);expect(sim.entries.get("part").body.mass).toBe(0);
    expect(massFactors.engine).toBeGreaterThan(massFactors["front-fender"]);
  });
});
