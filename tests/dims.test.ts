import { describe, expect, it } from "vitest";
import { DIMS, DIM_IDS, GATE_DIM } from "../src/dims";
import { clean, fresh } from "../src/save";
import { PLACE_COUNT } from "../src/places";

const input = () => ({ keys: new Set<string>(), pressed: new Set<string>(), px: 0, py: 0, down: false, taps: [] as { x: number; y: number }[] });

describe("dimensions", () => {
  it("has five genres and a gateway for every world", () => {
    expect(DIM_IDS).toHaveLength(5);
    expect(GATE_DIM).toHaveLength(PLACE_COUNT);
    for (const id of GATE_DIM) expect(DIM_IDS).toContain(id);
  });
  for (const id of DIM_IDS) {
    it(`${id} runs for two minutes of play without throwing and always ends or stays valid`, () => {
      const g = DIMS[id]();
      const sounds: string[] = [];
      g.start(960, 540, (k) => sounds.push(k), 12345);
      const i = input();
      for (let n = 0; n < 7500 && !g.done; n++) {
        i.pressed.clear();
        if (n % 40 === 0) i.pressed.add(["KeyD", "KeyF", "KeyJ", "KeyK", "Space"][(n / 40) % 5 | 0]);
        g.update(1 / 60, i);
      }
      expect(Number.isFinite(g.score)).toBe(true);
      expect(typeof g.label()).toBe("string");
    });
  }
  it("the maze can always be finished: the exit is reachable", () => {
    const g = DIMS.hollow() as unknown as { start(w: number, h: number, fx: () => void, s: number): void; cellPath(a: number, b: number, c: number, d: number): unknown[] };
    for (let seed = 1; seed < 20; seed++) {
      const h = DIMS.hollow() as unknown as typeof g;
      h.start(800, 600, () => undefined, seed);
      expect(h.cellPath(60, 60, 11.5 * 120, 7.5 * 120).length).toBeGreaterThan(2);
    }
    void g;
  });
});

describe("save", () => {
  it("keeps sigils and drops junk", () => {
    const s = clean({ sigils: ["stage", "stage", 5, "x".repeat(40), "orbit"] });
    expect(s.sigils).toEqual(["stage", "orbit"]);
    expect(fresh().sigils).toEqual([]);
  });
});
