import { describe, expect, it } from "vitest";
import { Craft } from "../src/craft";
import { Police } from "../src/police";
import { Props } from "../src/props";
import { PLACES } from "../src/places";

const bursts = { burst() {}, spawn() {} } as never;

describe("wardens", () => {
  it("send two per star, up to eight", () => {
    const p = new Police(bursts);
    const c = new Craft();
    c.reset(0, 300, -3000, 0);
    p.add(3.2);
    p.update(0.016, c, 0, false, false);
    expect(p.stars).toBe(3);
    expect(p.count).toBe(6);
    p.add(5);
    p.update(0.016, c, 0, false, false);
    expect(p.count).toBe(8);
  });
  it("stay away while the world is calm", () => {
    const p = new Police(bursts);
    const c = new Craft();
    p.add(2);
    p.update(0.016, c, 0, false, true);
    expect(p.count).toBe(0);
  });
  it("catch you if you stay in the net, and a lantern's glow lifts it", () => {
    const p = new Police(bursts);
    const c = new Craft();
    c.reset(0, 300, -3000, 0);
    p.add(1.2);
    p.update(0.016, c, 0, false, false);
    const cop = p.nearest(c);
    expect(cop).not.toBeNull();
    let caught = false;
    for (let i = 0; i < 200 && !caught; i++) {
      p.nearest(c)?.copy(c.pos).add({ x: 5, y: 0, z: 0 } as never);
      caught = p.update(0.016, c, i / 60, false, false) === "caught";
    }
    expect(caught).toBe(true);
    const q = new Police(bursts);
    q.add(1.2);
    q.update(0.016, c, 0, true, false);
    for (let i = 0; i < 400; i++) {
      q.nearest(c)?.copy(c.pos);
      expect(q.update(0.016, c, i / 60, true, false)).toBeNull();
    }
  });
  it("cool off when nobody is near", () => {
    const p = new Police(bursts);
    const c = new Craft();
    p.add(1.5);
    for (let i = 0; i < 60 * 12; i++) p.update(1 / 60, c, i / 60, true, false);
    expect(p.heat).toBeLessThan(0.1);
  });
});

describe("solid things", () => {
  it("have walls you can hit, and small things that break for good", () => {
    const pr = new Props();
    const p = PLACES[5];
    pr.update(p.x, p.z, 900, true);
    let solid: { x: number; z: number } | null = null;
    let soft: { key: number; x: number; z: number } | null = null;
    for (let a = -450; a < 450 && !(solid && soft); a += 6)
      for (let b = -450; b < 450; b += 6) {
        const h = pr.collide(p.x + a, 30, p.z + b, 2);
        if (h?.kind === 2) solid = h;
        else if (h?.kind === 1) soft = h;
      }
    expect(solid).not.toBeNull();
    if (soft) {
      const s = soft as { key: number; x: number; z: number };
      pr.smash(s.key);
      expect(pr.collide(s.x, 30, s.z, 0.5)?.key).not.toBe(s.key);
    }
    const s2 = solid as unknown as { x: number; z: number };
    expect(pr.solidAhead(s2.x - 80, 30, s2.z, 1, 0, 200)).toBeLessThan(200);
  });
});
