import { describe, expect, it } from "vitest";
import { clean, fresh } from "../src/save";
import { PLACE_COUNT } from "../src/places";

describe("save", () => {
  it("cleans damaged data to a safe state", () => {
    expect({ ...clean(null), seed: 0 }).toEqual({ ...fresh(), seed: 0 });
    const s = clean({ taken: [1, "x", NaN, 3], got: [5, -2, "q"], lit: [true], found: ["1:2", "bad", "1:2"], cam: 42, at: { x: 1, y: 99999, z: 3, yaw: 0 } });
    expect(s.taken).toEqual([1, 3]);
    expect(s.got).toHaveLength(PLACE_COUNT);
    expect(s.got[1]).toBe(0);
    expect(s.lit[0]).toBe(true);
    expect(s.lit).toHaveLength(PLACE_COUNT);
    expect(s.found).toEqual(["1:2"]);
    expect(s.at!.y).toBe(900);
    expect(s.cam).toBe("chase");
  });
});
