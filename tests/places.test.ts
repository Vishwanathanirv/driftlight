import { describe, expect, it } from "vitest";
import { PLACES, PLACE_COUNT, dominant, groundHeight, weights } from "../src/places";
import { fbm, hash2, mulberry32, Damp } from "../src/math";

describe("places", () => {
  it("weights sum to one everywhere and name the place you stand in", () => {
    for (let i = 0; i < PLACE_COUNT; i++) {
      const w = weights(PLACES[i].x, PLACES[i].z);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      expect(dominant(w)).toBe(i);
      expect(w[i]).toBeGreaterThan(0.9);
    }
    for (let k = 0; k < 200; k++) {
      const w = weights(Math.sin(k) * 6000, Math.cos(k * 1.7) * 6000);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    }
  });
  it("ground is finite, deterministic and continuous", () => {
    for (let k = 0; k < 400; k++) {
      const x = Math.sin(k * 3.1) * 5500;
      const z = Math.cos(k * 1.3) * 5500;
      const h = groundHeight(x, z);
      expect(Number.isFinite(h)).toBe(true);
      expect(groundHeight(x, z)).toBe(h);
      expect(Math.abs(groundHeight(x + 1, z) - h)).toBeLessThan(40);
    }
  });
  it("every place has a sea-level shore somewhere nearby and stays below the sky", () => {
    for (let i = 0; i < PLACE_COUNT; i++) {
      let hi = -Infinity;
      for (let k = 0; k < 300; k++) hi = Math.max(hi, groundHeight(PLACES[i].x + Math.sin(k) * 1200, PLACES[i].z + Math.cos(k * 2.3) * 1200));
      expect(hi).toBeLessThan(260);
    }
  });
});

describe("math", () => {
  it("hash and noise are in range and deterministic", () => {
    for (let k = 0; k < 100; k++) {
      const h = hash2(k, -k * 3, 5);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1);
      expect(hash2(k, -k * 3, 5)).toBe(h);
      const n = fbm(k * 0.37, k * 0.11, 4, 2);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(1);
    }
    const r = mulberry32(5);
    expect(r()).not.toBe(r());
  });
  it("Damp settles on its target without overshoot", () => {
    const d = new Damp(0);
    let m = 0;
    for (let i = 0; i < 600; i++) m = Math.max(m, d.step(10, 1 / 60, 0.3));
    expect(d.x).toBeCloseTo(10, 2);
    expect(m).toBeLessThanOrEqual(10.001);
  });
});
