import { describe, expect, it } from "vitest";
import { Missions } from "../src/missions";
import { fresh } from "../src/save";

describe("missions", () => {
  it("keeps three gigs on the board", () => {
    const s = fresh();
    const m = new Missions(s, () => undefined);
    expect(m.list).toHaveLength(3);
    expect(new Set(m.list.map((g) => g.kind)).size).toBe(3);
  });
  it("pays shine and refills when a gig completes", () => {
    const s = fresh();
    s.gigs = [{ kind: "rift", t: 1, n: 0, r: 5 }];
    let done = 0;
    const m = new Missions(s, () => done++);
    m.notify("rift");
    expect(done).toBe(1);
    expect(s.shine).toBe(5);
    expect(s.done).toBe(1);
    expect(m.list).toHaveLength(3);
  });
  it("keeps the best value for max gigs", () => {
    const s = fresh();
    s.gigs = [{ kind: "chain", t: 8, n: 0, r: 8 }];
    const m = new Missions(s, () => undefined);
    m.notify("chain", 5);
    m.notify("chain", 3);
    expect(s.gigs.find((g) => g.kind === "chain")?.n).toBe(5);
  });
});
