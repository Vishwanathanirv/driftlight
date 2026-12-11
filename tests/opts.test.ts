import { describe, expect, it } from "vitest";
import { defaults, loadOpts } from "../src/opts";

describe("options", () => {
  it("fall back to sane defaults without storage", () => {
    const o = loadOpts();
    expect(o.vol).toBeGreaterThan(0);
    expect(o.vol).toBeLessThanOrEqual(1);
    expect(o).toEqual({ ...defaults() });
  });
  it("starts with free flight off and keeps it only as a real boolean", () => {
    expect(defaults().zen).toBe(false);
    const store: Record<string, string> = { "driftlight.opts": JSON.stringify({ zen: "yes" }) };
    (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: () => {} };
    expect(loadOpts().zen).toBe(false);
    store["driftlight.opts"] = JSON.stringify({ zen: true });
    expect(loadOpts().zen).toBe(true);
  });
});
