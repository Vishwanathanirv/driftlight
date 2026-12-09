import { describe, expect, it } from "vitest";
import { Craft, V_CRUISE, V_MIN } from "../src/craft";

const air = { pull: 1, gust: 0 };
const run = (c: Craft, secs: number, inp: { steer: number; pitch: number; boost: boolean; slow: boolean }): void => {
  for (let i = 0; i < secs * 60; i++) c.update(1 / 60, inp, air, 0, i / 60);
};
const idle = { steer: 0, pitch: 0, boost: false, slow: false };
const fresh = (): Craft => {
  const c = new Craft();
  c.reset(0, 400, 0, 0);
  return c;
};

describe("flight model", () => {
  it("settles near cruise speed in level flight", () => {
    const c = fresh();
    run(c, 20, idle);
    expect(c.speed).toBeGreaterThan(V_CRUISE * 0.8);
    expect(c.speed).toBeLessThan(V_CRUISE * 1.35);
  });
  it("gains speed in a dive and loses it in a climb, bounded", () => {
    const d = fresh();
    run(d, 4, { ...idle, pitch: -1 });
    expect(d.speed).toBeGreaterThan(V_CRUISE);
    const u = fresh();
    run(u, 30, { ...idle, pitch: 1 });
    expect(u.speed).toBeGreaterThanOrEqual(V_MIN);
    expect(Number.isFinite(u.pos.y)).toBe(true);
  });
  it("lets the nose drop on its own near stall speed", () => {
    const u = fresh();
    run(u, 40, { ...idle, pitch: 1 });
    run(u, 6, idle);
    expect(u.pitch).toBeLessThan(0.4);
  });
  it("banks into a turn and turns tighter when slow", () => {
    const fast = fresh();
    fast.speed = 120;
    run(fast, 2, { ...idle, steer: 1 });
    const slow = fresh();
    slow.speed = 40;
    run(slow, 2, { ...idle, steer: 1, slow: true });
    expect(Math.abs(fast.roll)).toBeGreaterThan(0.3);
    expect(Math.abs(slow.yaw)).toBeGreaterThan(Math.abs(fast.yaw));
  });
  it("eases bank in and out without snapping", () => {
    const c = fresh();
    let last = 0;
    let worst = 0;
    for (let i = 0; i < 180; i++) {
      c.update(1 / 60, { ...idle, steer: i < 90 ? 1 : 0 }, air, 0, i / 60);
      worst = Math.max(worst, Math.abs(c.roll - last));
      last = c.roll;
    }
    expect(worst).toBeLessThan(0.04);
    expect(Math.abs(c.roll)).toBeLessThan(0.1);
  });
});

import { groundHeight, PLACES } from "../src/places";
describe("terrain clearance", () => {
  it("never touches the ground, even diving into a ridge in every world", () => {
    for (const p of PLACES) {
      const c = new Craft();
      c.reset(p.x, groundHeight(p.x, p.z) + 120, p.z, 0.7);
      let min = Infinity;
      for (let i = 0; i < 60 * 40; i++) {
        c.update(1 / 60, { steer: Math.sin(i / 200) * 0.6, pitch: -0.8, boost: false, slow: false }, air, 0, i / 60);
        min = Math.min(min, c.pos.y - Math.max(groundHeight(c.pos.x, c.pos.z), 0));
      }
      expect(min).toBeGreaterThan(5);
    }
  });
});
