import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Guardian, GUARDIAN_HP } from "../src/guardian";
import { coinTrail } from "../src/coins";
import { Craft } from "../src/craft";

describe("guardian", () => {
  it("takes twelve pulses and wakes only when spawned", () => {
    const g = new Guardian();
    expect(g.active).toBe(false);
    g.spawn(0, 0, 0, new THREE.Color(1, 0, 0));
    expect(g.active).toBe(true);
    let done = false;
    for (let i = 0; i < GUARDIAN_HP; i++) done = g.hit();
    expect(done).toBe(true);
    expect(g.active).toBe(false);
  });
  it("throws mines on a timer and gets faster as it weakens", () => {
    const g = new Guardian();
    g.spawn(0, 0, 0, new THREE.Color(1, 1, 1));
    const c = new Craft();
    c.reset(100, 120, 100, 0);
    let thrown = 0;
    for (let i = 0; i < 60 * 12; i++) g.update(1 / 60, c, i / 60, () => thrown++);
    expect(thrown).toBeGreaterThan(2);
    for (let i = 0; i < 9; i++) g.hit();
    expect(g.phase).toBe(3);
  });
  it("sees what is in front of the craft and nothing behind", () => {
    const g = new Guardian();
    g.spawn(0, 0, 400, new THREE.Color(1, 1, 1));
    const c = new Craft();
    c.reset(0, 120, 0, 0);
    c.place(0, 120, 0, 0, 80);
    expect(g.inSights(c, 800, 0.5)).toBe(true);
    c.place(0, 120, 0, Math.PI, 80);
    expect(g.inSights(c, 800, 0.5)).toBe(false);
  });
});

describe("coin trails", () => {
  it("stay above the ground and run forward", () => {
    const ground = (x: number) => 40 + 30 * Math.sin(x / 60);
    for (let s = 0; s < 40; s++) {
      const t = coinTrail(Math.random, 0, 0, 0, ground);
      expect(t.length).toBeGreaterThanOrEqual(8);
      for (const p of t) expect(p.y).toBeGreaterThanOrEqual(Math.max(ground(p.x), 0) + 24 - 1e-6);
      expect(t[t.length - 1].z).toBeGreaterThan(t[0].z);
    }
  });
});
