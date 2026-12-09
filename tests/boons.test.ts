import { describe, expect, it } from "vitest";
import { BOONS, Boons, MAX_STACK } from "../src/boons";

describe("boons", () => {
  it("offers three different boons", () => {
    const b = new Boons();
    const o = b.offer(Math.random);
    expect(o).toHaveLength(3);
    expect(new Set(o.map((x) => x.id)).size).toBe(3);
  });
  it("stacks to a limit and stops offering a maxed boon", () => {
    const b = new Boons();
    for (let i = 0; i < 10; i++) b.add("tail");
    expect(b.stack("tail")).toBe(MAX_STACK);
    for (let i = 0; i < 50; i++) expect(b.offer(Math.random).some((x) => x.id === "tail")).toBe(false);
  });
  it("changes the numbers it promises", () => {
    const b = new Boons();
    b.add("tail");
    b.add("hull");
    expect(b.cruiseMul()).toBeCloseTo(1.08);
    expect(b.aegisMul()).toBeLessThan(1);
    expect(BOONS.length).toBeGreaterThanOrEqual(5);
  });
  it("clears for a new journey", () => {
    const b = new Boons();
    b.add("tank");
    b.clear();
    expect(b.total).toBe(0);
  });
});
