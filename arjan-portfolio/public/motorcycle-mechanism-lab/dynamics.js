import * as C from "./vendor/cannon-es.js";

// Relative interaction masses, not weighed Honda components or SI calibration.
export const massFactors = { frame: 12, engine: 16, fork: 6, "front-wheel": 4, cockpit: 1.4, "front-fender": .45, "front-plate": .35, radiator: 1.5, shrouds: .7, seat: 1.6, "rear-body": .6, shock: 2.2, swingarm: 4, "rear-wheel": 5, exhaust: 2 };
const vector = a => new C.Vec3(...a);
const quaternion = a => new C.Quaternion(...a);
const limit = (v,max) => { const length = v.length(); if (length > max) v.scale(max / length,v); };

export class AssemblyDynamics {
  constructor() {
    this.world = new C.World({ gravity: new C.Vec3(0,-9.81,0), allowSleep: true });
    this.world.solver.iterations = 18;
    this.world.defaultContactMaterial.friction = .7;
    this.world.defaultContactMaterial.restitution = .025;
    this.world.defaultContactMaterial.contactEquationStiffness = 1e6;
    this.world.defaultContactMaterial.contactEquationRelaxation = 4;
    const floor = new C.Body({ mass: 0, shape: new C.Plane(), collisionFilterGroup: 1 });
    floor.quaternion.setFromEuler(-Math.PI/2,0,0);
    this.world.addBody(floor);
    this.entries = new Map();
    this.grab = null;
    this.world.addEventListener("preStep",() => this.applyGrab());
  }

  rebuild(specifications) {
    const previous = this.entries;
    this.drop();
    for (const {body} of previous.values()) this.world.removeBody(body);
    this.entries = new Map();
    for (const spec of specifications) {
      const body = new C.Body({ mass: spec.dynamic ? spec.mass : 0, position: vector(spec.center), quaternion: quaternion(spec.quaternion), linearDamping: .12, angularDamping: .32, sleepSpeedLimit: .065, sleepTimeLimit: .45, collisionFilterGroup: spec.dynamic ? 4 : 2 });
      for (const item of spec.shapes) {
        const shape = item.kind === "wheel" ? new C.Cylinder(item.radius,item.radius,item.width,20) : new C.Box(vector(item.half));
        body.addShape(shape,vector(item.offset),quaternion(item.quaternion));
      }
      const old = previous.get(spec.id) ?? previous.get(spec.inherits);
      if (spec.dynamic && old?.body.mass > 0) {
        old.body.getVelocityAtWorldPoint(body.position,body.velocity);
        body.angularVelocity.copy(old.body.angularVelocity);
      }
      body.updateMassProperties();
      this.world.addBody(body);
      this.entries.set(spec.id,{body,originOffset:vector(spec.originOffset)});
    }
  }

  startGrab(id,point) {
    const entry = this.entries.get(id);
    if (!entry?.body.mass) return false;
    entry.body.wakeUp();
    this.grab = {id,local:entry.body.pointToLocalFrame(vector(point)),target:vector(point)};
    return true;
  }

  moveGrab(point) {
    if (!this.grab || !point.every(Number.isFinite)) return;
    this.grab.target.copy(vector(point));
    this.entries.get(this.grab.id).body.wakeUp();
  }

  applyGrab() {
    if (!this.grab) return;
    const body = this.entries.get(this.grab.id).body;
    const point = body.pointToWorldFrame(this.grab.local);
    const force = this.grab.target.vsub(point);
    const stiffness = 800;
    force.scale(stiffness,force);
    const velocity = body.getVelocityAtWorldPoint(point,new C.Vec3());
    force.vsub(velocity.scale(1.7 * Math.sqrt(stiffness * body.mass)),force);
    limit(force,Math.min(500,80 * Math.sqrt(body.mass)));
    body.applyForce(force,point.vsub(body.position));
  }

  drop() {
    if (this.grab) this.entries.get(this.grab.id)?.body.wakeUp();
    this.grab = null;
  }

  step(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return false;
    const active = [...this.entries.values()].some(({body}) => body.mass && body.sleepState !== C.Body.SLEEPING);
    if (!active) return false;
    for (const {body} of this.entries.values()) { limit(body.velocity,4); limit(body.angularVelocity,10); }
    this.world.step(1/120,Math.max(0,Math.min(seconds,1/30)),6);
    return true;
  }

  pose(id) {
    const {body,originOffset} = this.entries.get(id);
    const origin = body.position.vsub(body.quaternion.vmult(originOffset));
    return { position:origin.toArray(), quaternion:body.quaternion.toArray(), moving:body.sleepState !== C.Body.SLEEPING };
  }

  grabPoints() {
    if (!this.grab) return null;
    return { anchor:this.entries.get(this.grab.id).body.pointToWorldFrame(this.grab.local).toArray(), target:this.grab.target.toArray() };
  }

  settle() {
    this.drop();
    for (let i=0;i<900;i++) if (!this.step(1/120)) break;
  }
}
