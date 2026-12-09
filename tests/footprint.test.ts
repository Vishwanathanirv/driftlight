import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { footprint, type Def } from "../src/props";

const def = (geo: THREE.BufferGeometry, opacity?: number): Def => ({ place: 0, parts: [{ geo, opacity }], density: 1, size: [1, 1], height: [1, 1], palette: [0xffffff] });

describe("collider footprints", () => {
  it("narrows with a cone, so its tip is not a wall", () => {
    const fp = footprint(def(new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0)))!;
    expect(fp.reach[0]).toBeGreaterThan(fp.reach[3]);
    expect(fp.reach[3]).toBeGreaterThan(fp.reach[7]);
    expect(fp.reach[7]).toBeLessThan(0.15);
  });
  it("stays full width for a tower", () => {
    const fp = footprint(def(new THREE.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0)))!;
    expect(fp.reach[0]).toBeCloseTo(fp.reach[7], 2);
  });
  it("never collides for a hollow arch or a light shaft", () => {
    expect(footprint(def(new THREE.TorusGeometry(0.5, 0.05, 6, 16, Math.PI)))).toBeNull();
    expect(footprint(def(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true), 0.22))).toBeNull();
  });
  it("a box is about its inscribed circle", () => {
    const fp = footprint(def(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)))!;
    expect(fp.reach[3]).toBeGreaterThan(0.45);
    expect(fp.reach[3]).toBeLessThan(0.56);
  });
});
