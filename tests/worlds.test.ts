import { describe, expect, it } from "vitest";
import { PLACES, PLACE_COUNT, STILL } from "../src/places";
import { LORE, ARRIVALS, CHAPTERS } from "../src/story";
import { VERSES } from "../src/verses";
import { CONTRACTS, PER_WORLD } from "../src/contracts";
import { NEED } from "../src/game";
import { MOOD } from "../src/music";

describe("every world has all its parts", () => {
  it("keeps every table the same length as the worlds", () => {
    expect(PLACE_COUNT).toBe(13);
    expect(STILL).toBe(PLACE_COUNT - 1);
    for (const t of [LORE, ARRIVALS, CHAPTERS, VERSES, CONTRACTS, NEED, MOOD]) expect(t.length).toBe(PLACE_COUNT);
  });
  it("gives each ring world a keeper, six landmarks and a secret, four contracts and jobs", () => {
    for (let i = 0; i < STILL; i++) {
      expect(LORE[i].landmarks).toHaveLength(7);
      expect(LORE[i].whispers.length).toBeGreaterThan(2);
      expect(CONTRACTS[i]).toHaveLength(PER_WORLD);
      for (const c of CONTRACTS[i]) expect(VERSES[i].jobs).toContain(c.job);
      expect(NEED[i]).toBe(7);
    }
  });
  it("places every world apart", () => {
    for (let i = 0; i < PLACES.length; i++) for (let j = i + 1; j < PLACES.length; j++) expect(Math.hypot(PLACES[i].x - PLACES[j].x, PLACES[i].z - PLACES[j].z)).toBeGreaterThan(1500);
  });
});
