import { describe, expect, it } from "vitest";
import { defaults, loadOpts } from "../src/opts";

describe("options", () => {
  it("fall back to sane defaults without storage", () => {
    const o = loadOpts();
    expect(o.vol).toBeGreaterThan(0);
    expect(o.vol).toBeLessThanOrEqual(1);
    expect(o).toEqual({ ...defaults() });
  });
});
