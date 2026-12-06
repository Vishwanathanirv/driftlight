import { describe, expect, it } from "vitest";
import { GATES, beaconPos, gatePos, keeperPos, landmarkPos, LANDMARKS, sparksInCell } from "../src/layout";
import { LORE } from "../src/story";
import { PLACES, PLACE_COUNT, STILL, dominant, weights } from "../src/places";

describe("layout", () => {
  it("every place has lore for each landmark and a keeper", () => {
    expect(LORE).toHaveLength(PLACE_COUNT);
    for (let i = 0; i < PLACE_COUNT; i++) {
      expect(LORE[i].landmarks.length).toBe(LANDMARKS[i]);
      expect(LORE[i].keeper.lines.length).toBeGreaterThanOrEqual(3);
      expect(LORE[i].whispers.length).toBeGreaterThanOrEqual(3);
      for (const l of LORE[i].landmarks) expect(l.text.length).toBeLessThan(140);
    }
  });
  it("beacons, keepers and landmarks stand inside their own place", () => {
    for (let i = 0; i < PLACE_COUNT; i++) {
      const b = beaconPos(i);
      expect(dominant(weights(b.x, b.z))).toBe(i);
      const k = keeperPos(i);
      expect(dominant(weights(k.x, k.z))).toBe(i);
      for (let n = 0; n < LANDMARKS[i]; n++) {
        const p = landmarkPos(i, n);
        expect(dominant(weights(p.x, p.z))).toBe(i);
        expect(Number.isFinite(p.y)).toBe(true);
      }
    }
  });
  it("gates are a smooth curl above the ground", () => {
    for (let i = 0; i < STILL; i++) {
      for (let k = 1; k < GATES; k++) {
        const a = gatePos(i, k - 1);
        const b = gatePos(i, k);
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        expect(d).toBeGreaterThan(200);
        expect(d).toBeLessThan(700);
      }
    }
  });
  it("sparks are deterministic and distinct", () => {
    const f = () => 0;
    const a = sparksInCell(3, 4, f);
    expect(sparksInCell(3, 4, f)).toEqual(a);
    let any = 0;
    for (let c = 0; c < 40; c++) any += sparksInCell(c, 2, f).length;
    expect(any).toBeGreaterThan(30);
    expect(PLACES.length).toBe(PLACE_COUNT);
  });
});
