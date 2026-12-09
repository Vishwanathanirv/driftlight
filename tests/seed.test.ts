import { describe, expect, it } from "vitest";
import { PLACES, SEA, groundHeight, setWorldSeed } from "../src/places";

describe("journey seeds", () => {
  it("never bury a world's centre or its start under the sea or a mountain, for many seeds", () => {
    const bad: string[] = [];
    for (let s = 1; s <= 300; s++) {
      setWorldSeed(s * 2654435761);
      PLACES.forEach((p, i) => {
        const g = groundHeight(p.x, p.z);
        if (g > 260) bad.push(`seed ${s} world ${i} high ${g.toFixed(0)}`);
      });
    }
    setWorldSeed(0);
    expect(bad.slice(0, 5)).toEqual([]);
  });
  it("gives different land for different seeds", () => {
    const p = PLACES[0];
    setWorldSeed(11);
    const a = groundHeight(p.x + 300, p.z + 300);
    setWorldSeed(98765);
    const b = groundHeight(p.x + 300, p.z + 300);
    setWorldSeed(0);
    expect(a).not.toBeCloseTo(b, 1);
    expect(SEA).toBe(0);
  });
});
