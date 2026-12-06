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
