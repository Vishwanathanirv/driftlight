import { describe, expect, it } from "vitest";
import { COMBINATIONS, LENSES, variantsFor } from "../src/director";
import { PLACE_COUNT } from "../src/places";

describe("director", () => {
  it("is deterministic per seed and different across seeds", () => {
    expect(variantsFor(42)).toEqual(variantsFor(42));
    expect(variantsFor(42)).not.toEqual(variantsFor(43));
  });
  it("gives each world its own lens in a journey", () => {
    const v = variantsFor(7);
    expect(v).toHaveLength(PLACE_COUNT);
    expect(new Set(v.map((x) => x.lens)).size).toBe(PLACE_COUNT);
    for (const x of v) {
      expect(x.lens).toBeLessThan(LENSES.length);
      expect(new Set(x.cuts).size).toBe(x.cuts.length);
    }
  });
  it("has a large space of looks", () => {
    expect(COMBINATIONS).toBeGreaterThan(100);
  });
});
