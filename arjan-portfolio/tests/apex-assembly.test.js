import { describe, it, expect } from "vitest";
import {
  Group,
  Scene,
  Mesh,
  BoxGeometry,
} from "../public/pit-stop-lab/vendor/three.module.js";
import { explodedView, powertrain } from "../public/pit-stop-lab/assembly.js";

function fixture() {
  const scene = new Scene(),
    car = new Group();
  scene.add(car);
  function add(name, x) {
    const part = new Mesh(new BoxGeometry());
    part.name = name;
    part.position.set(x, 0.35, 1.65);
    car.add(part);
    return part;
  }
  const left = add("Wheel_FL", 0.8),
    right = add("Wheel_FR", -0.8),
    brake = add("Brake_FL", 0.67),
    pod = add("Sidepod_-1", 0);
  return {
    scene,
    car,
    left,
    right,
    brake,
    pod,
    seek: explodedView(car, scene),
  };
}
describe("APEX service diagram", () => {
  it("separates the wheel before brake and keeps both sides mirrored", () => {
    const { seek, left, right, brake, pod } = fixture();
    seek(0.2);
    expect(left.position.x).toBeGreaterThan(0.8);
    expect(right.position.x).toBe(-left.position.x);
    expect(brake.position.x).toBe(0.67);
    seek(1);
    expect(pod.position.x).toBeLessThan(0);
    expect(brake.position.x).toBeGreaterThan(0.67);
    expect(brake.position.x).toBeLessThan(left.position.x);
  });
  it("seeks absolutely, restores every matrix and hides guides on isolation", () => {
    const { seek, scene, car } = fixture();
    const positions = () => car.children.map((o) => o.matrixWorld.toArray());
    seek(0);
    const before = positions();
    seek(1, false, false);
    expect(scene.children.at(-1).visible).toBe(true);
    seek(1, false, true);
    expect(scene.children.at(-1).visible).toBe(false);
    for (let i = 0; i < 100; i++) seek(((i * 19) % 100) / 100, true);
    seek(0);
    expect(positions()).toEqual(before);
  });
  it("batches procedural powertrain in four finite indexed draws", () => {
    const car = new Group();
    powertrain(car);
    expect(car.children).toHaveLength(4);
    for (const { geometry } of car.children) {
      expect(geometry.index.count % 3).toBe(0);
      geometry.computeBoundingSphere();
      expect(geometry.boundingSphere.radius).toBeGreaterThan(0);
      expect(geometry.boundingSphere.radius).toBeLessThan(2);
    }
  });
});
