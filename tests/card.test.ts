import { describe, expect, it } from "vitest";
import { BreakPacer, commercial } from "../src/ads";
import { coverRect, wrap } from "../src/card";

describe("card layout", () => {
  it("crops a wide frame to a tall card from the middle, keeping the full height", () => {
    const r = coverRect(1920, 1080, 1080, 1920);
    expect(r.sh).toBe(1080);
    expect(r.sy).toBe(0);
    expect(r.sw / r.sh).toBeCloseTo(1080 / 1920, 5);
    expect(r.sx + r.sw / 2).toBeCloseTo(960, 5);
  });
  it("crops a tall frame to a wider card from the middle, keeping the full width", () => {
    const r = coverRect(600, 1600, 1080, 1080);
    expect(r.sw).toBe(600);
    expect(r.sx).toBe(0);
    expect(r.sh).toBe(600);
    expect(r.sy + r.sh / 2).toBeCloseTo(800, 5);
  });
  it("leaves a frame of the same shape whole", () => {
    expect(coverRect(540, 960, 1080, 1920)).toEqual({ sx: 0, sy: 0, sw: 540, sh: 960 });
  });
  it("wraps words to a width and never drops one", () => {
    const text = "Every book is true on exactly one page and false on all the rest";
    const lines = wrap((s) => s.length * 10, text, 200);
    expect(lines.join(" ")).toBe(text);
    for (const l of lines) expect(l.length * 10).toBeLessThanOrEqual(200);
  });
  it("gives a word wider than the line its own line, and no lines for no text", () => {
    expect(wrap((s) => s.length * 10, "a extraordinarily b", 100)).toEqual(["a", "extraordinarily", "b"]);
    expect(wrap((s) => s.length, "   ", 50)).toEqual([]);
  });
});

const surf = (p: BreakPacer, seconds: number): void => {
  for (let t = 0; t < seconds; t += 0.5) p.play(0.5);
};

describe("break pacing", () => {
  it("never shows a break in the first two journeys, however long they were", () => {
    const p = new BreakPacer();
    surf(p, 900);
    expect(p.restart()).toBe(false);
    expect(p.restart()).toBe(false);
    expect(p.restart()).toBe(true);
  });
  it("waits for three minutes of flying, not just three journeys", () => {
    const p = new BreakPacer();
    surf(p, 60);
    for (let i = 0; i < 5; i++) expect(p.restart()).toBe(false);
    surf(p, 125);
    expect(p.restart()).toBe(true);
  });
  it("starts counting again after a break", () => {
    const p = new BreakPacer();
    surf(p, 400);
    p.restart();
    p.restart();
    expect(p.restart()).toBe(true);
    surf(p, 400);
    expect(p.restart()).toBe(false);
    expect(p.restart()).toBe(false);
    expect(p.restart()).toBe(true);
  });
  it("does not count a hidden tab as flying", () => {
    const p = new BreakPacer();
    p.play(900);
    for (let i = 0; i < 3; i++) expect(p.restart()).toBe(false);
  });
});

describe("a mid-roll break", () => {
  it("resolves at once with no portal", async () => {
    await expect(commercial()).resolves.toBeUndefined();
  });
});
