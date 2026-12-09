import { describe, expect, it } from "vitest";
import { WAYS_PER_WORLD, wayPos } from "../src/waystones";

describe("waystones", () => {
  it("stand in the same place every time", () => {
    for (let w = 0; w < 13; w++) for (let k = 0; k < WAYS_PER_WORLD; k++) expect(wayPos(100, -50, w, k)).toEqual(wayPos(100, -50, w, k));
  });
  it("spread around the lantern at growing distances, none on top of another", () => {
    for (let w = 0; w < 13; w++) {
      const pts = Array.from({ length: WAYS_PER_WORLD }, (_, k) => wayPos(0, 0, w, k));
      const radii = pts.map((p) => Math.hypot(p.x, p.z));
      expect(radii[0]).toBeGreaterThan(700);
      for (let k = 1; k < radii.length; k++) expect(radii[k]).toBeGreaterThan(radii[k - 1]);
      for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) expect(Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z)).toBeGreaterThan(400);
    }
  });
});
