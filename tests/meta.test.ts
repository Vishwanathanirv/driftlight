import { describe, expect, it } from "vitest";
import { clean, fresh } from "../src/save";
import { UPGRADES, buy, level, price, aegisRecharge, rewindRecharge } from "../src/upgrades";
import { MARKS } from "../src/marks";

describe("workshop", () => {
  it("starts with a free Aegis and charges for the rest", () => {
    const s = fresh();
    expect(level(s, "aegis")).toBe(1);
    s.shine = 59;
    expect(buy(s, "aegis")).toBe(false);
    s.shine = 60;
    expect(buy(s, "aegis")).toBe(true);
    expect(s.shine).toBe(0);
    expect(level(s, "aegis")).toBe(2);
  });
  it("tops out and never goes negative", () => {
    const s = fresh();
    s.shine = 99999;
    for (let i = 0; i < 20; i++) for (const u of UPGRADES) buy(s, u.id);
    for (const u of UPGRADES) {
      expect(price(s, u.id)).toBeNull();
      expect(level(s, u.id)).toBe(u.cost.length);
      expect(u.note).toHaveLength(u.cost.length + 1);
    }
    expect(s.shine).toBeGreaterThan(0);
    expect(aegisRecharge(3)).toBeLessThan(aegisRecharge(1));
    expect(rewindRecharge(3)).toBeLessThan(rewindRecharge(0));
  });
  it("survives a damaged save", () => {
    const s = clean({ up: { aegis: 99, x: "no", gust: 2 }, marks: ["first", 5, "first"], medals: { hoops: 9, race: 2 } });
    expect(s.up).toEqual({ gust: 2 });
    expect(s.marks).toEqual(["first"]);
    expect(s.medals).toEqual({ race: 2 });
  });
});

describe("marks", () => {
  it("have unique ids and none is earned on a fresh save", () => {
    const s = fresh();
    expect(new Set(MARKS.map((m) => m.id)).size).toBe(MARKS.length);
    for (const m of MARKS) expect(m.test(s)).toBe(false);
  });
  it("are earned by playing", () => {
    const s = fresh();
    s.lit[0] = true;
    s.stats.smash = 30;
    s.shine = 300;
    const got = MARKS.filter((m) => m.test(s)).map((m) => m.id);
    expect(got).toEqual(expect.arrayContaining(["first", "wreck", "rich"]));
  });
});

import { dailySeed, today, useSlot, load, store } from "../src/save";

describe("daily journey", () => {
  it("has a stable seed per day and a valid date", () => {
    expect(dailySeed("2026-12-06")).toBe(dailySeed("2026-12-06"));
    expect(dailySeed("2026-12-06")).not.toBe(dailySeed("2026-12-07"));
    expect(dailySeed("2026-12-06")).toBeLessThan(2 ** 31);
    expect(today()).toMatch(/^\d{4}-\d\d-\d\d$/);
  });
  it("keeps a daily slot apart from the main one", () => {
    const mem = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) } as Storage;
    useSlot(null);
    const a = fresh();
    a.shine = 11;
    store(a);
    useSlot("2026-12-06");
    const b = fresh();
    b.shine = 99;
    b.daily = "2026-12-06";
    store(b);
    expect(load().shine).toBe(99);
    useSlot(null);
    expect(load().shine).toBe(11);
    expect(load().daily).toBe("");
  });
  it("keeps a large seed instead of throwing it away", () => {
    const s = clean({ seed: 1_900_000_000 });
    expect(s.seed).toBe(1_900_000_000);
  });
});

import { CAUSES, causeOf } from "../src/cause";
describe("game over reasons", () => {
  it("explains every lethal kind", () => {
    for (const k of ["spire", "orbit", "mine", "curtain", "wall", "hush", "caught", "drone", "bolt", "light", "colossus", "champion"]) {
      expect(CAUSES[k].what.length).toBeGreaterThan(5);
      expect(CAUSES[k].tip.length).toBeGreaterThan(5);
    }
    expect(causeOf("nope").what).toBeTruthy();
  });
});

import { PLACES, PLACE_COUNT, STILL, groundHeight as gh, SEA as SEALEVEL } from "../src/places";
import { VERSES as V } from "../src/verses";
import { LORE as L } from "../src/story";
import { NEED as N } from "../src/game";

describe("eight worlds and the still point", () => {
  it("keeps every per-world table the same length", () => {
    expect(STILL).toBe(12);
    expect(PLACE_COUNT).toBe(13);
    expect(V).toHaveLength(PLACE_COUNT);
    expect(L).toHaveLength(PLACE_COUNT);
    expect(N).toHaveLength(PLACE_COUNT);
    expect(PLACES[STILL].id).toBe("still");
  });
  it("gives the space and dragon worlds dry, varied ground", () => {
    for (const i of [6, 7]) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let k = 0; k < 400; k++) {
        const h = gh(PLACES[i].x + Math.cos(k) * (k % 90) * 9, PLACES[i].z + Math.sin(k) * (k % 90) * 9);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      expect(hi - lo).toBeGreaterThan(18);
      expect(hi).toBeGreaterThan(SEALEVEL);
    }
  });
  it("moves an old seven-slot save so the Still Point stays last", () => {
    const old = clean({ got: [1, 2, 3, 4, 5, 6, 9], lit: [true, false, false, false, false, false, true], gates: [], keeper: [], found: ["6:1", "0:2"], at: { x: 1, y: 100, z: 2, yaw: 0 } });
    expect(old.got).toHaveLength(13);
    for (const i of [6, 7, 8, 9, 10, 11]) expect(old.got[i]).toBe(0);
    expect(old.got[12]).toBe(9);
    expect(old.lit[12]).toBe(true);
    expect(old.found).toContain("12:1");
    expect(old.at).toBeNull();
  });
});

it("moves a nine-slot save so the Still Point stays last", () => {
  const nine = clean({ got: [1, 2, 3, 4, 5, 6, 7, 8, 9], lit: [true, true, false, false, false, false, false, false, true], gates: [], keeper: [], contracts: [4, 0, 0, 0, 0, 0, 0, 0, 0], found: ["8:2", "3:1"], at: { x: 1, y: 100, z: 2, yaw: 0 } });
  expect(nine.got).toHaveLength(13);
  expect(nine.got[8]).toBe(0);
  expect(nine.got[11]).toBe(0);
  expect(nine.got[12]).toBe(9);
  expect(nine.lit[12]).toBe(true);
  expect(nine.found).toContain("12:2");
  expect(nine.contracts[0]).toBe(4);
  expect(nine.at).toBeNull();
});

import { MOOD } from "../src/music";
describe("score has a mood for every world", () => {
  it("covers every place", () => {
    expect(MOOD).toHaveLength(PLACE_COUNT);
  });
});

import { CONTRACTS, PER_WORLD } from "../src/contracts";
describe("contracts", () => {
  it("give every world four jobs its verse offers, each harder than the last", () => {
    for (let i = 0; i < STILL; i++) {
      expect(CONTRACTS[i]).toHaveLength(PER_WORLD);
      CONTRACTS[i].forEach((c, n) => {
        expect(V[i].jobs).toContain(c.job);
        if (n > 0) expect(c.diff).toBeGreaterThanOrEqual(CONTRACTS[i][n - 1].diff);
      });
    }
    expect(CONTRACTS[STILL]).toHaveLength(0);
  });
  it("keeps contract progress in range", () => {
    const s = clean({ contracts: [9, -3, 2] });
    expect(s.contracts).toHaveLength(PLACE_COUNT);
    expect(s.contracts[0]).toBe(4);
    expect(s.contracts[1]).toBe(0);
    expect(s.contracts[2]).toBe(2);
  });
});

import { wellPos, brazierPos, relicPos, WELLS, BRAZIERS, RELICS } from "../src/mech";
describe("world mechanics", () => {
  it("places wells, braziers and relics inside their own worlds on dry ground", () => {
    for (let k = 0; k < WELLS; k++) {
      const p = wellPos(k);
      expect(Math.hypot(p.x - PLACES[6].x, p.z - PLACES[6].z)).toBeLessThan(1800);
      expect(p.y).toBeGreaterThan(gh(p.x, p.z) + 100);
    }
    for (let k = 0; k < BRAZIERS; k++) {
      const p = brazierPos(k);
      expect(Math.hypot(p.x - PLACES[7].x, p.z - PLACES[7].z)).toBeLessThan(1500);
      expect(p.y).toBeGreaterThan(SEALEVEL);
    }
    for (let i = 0; i < STILL; i++) for (let k = 0; k < RELICS; k++) {
      const r = relicPos(i, k);
      expect(Math.hypot(r.x - PLACES[i].x, r.z - PLACES[i].z)).toBeLessThan(1300);
    }
  });
  it("keeps deeds well formed", () => {
    const s = clean({ deeds: ["b:3", "r:2:5", "x:1", 7, "b:3"] });
    expect(s.deeds).toEqual(["b:3", "r:2:5"]);
  });
});

import { destPos, DEST } from "../src/mech";
describe("destinations", () => {
  it("sets three checkpoints per world inside the world", () => {
    for (let i = 0; i < STILL; i++) for (let k = 0; k < DEST; k++) {
      const p = destPos(i, k);
      expect(Math.hypot(p.x - PLACES[i].x, p.z - PLACES[i].z)).toBeLessThan(1500);
    }
  });
  it("accepts destination deeds", () => {
    expect(clean({ deeds: ["d:2:1", "d:x"] }).deeds).toEqual(["d:2:1"]);
  });
});
