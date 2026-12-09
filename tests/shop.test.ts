import { describe, expect, it } from "vitest";
import { fresh } from "../src/save";
import { liveryColor, transact } from "../src/shop";

describe("shop", () => {
  it("will not sell what you cannot afford", () => {
    const s = fresh();
    expect(transact(s, "rose")).toBe("poor");
    expect(s.shine).toBe(0);
  });
  it("sells a livery once, wears it, and lets you take it off and put it back free", () => {
    const s = fresh();
    s.shine = 100;
    expect(transact(s, "rose")).toBe("bought");
    expect(s.shine).toBe(40);
    expect(liveryColor(s)).toBe("#ff7ab8");
    expect(transact(s, "rose")).toBe("off");
    expect(liveryColor(s)).toBeNull();
    expect(transact(s, "rose")).toBe("worn");
    expect(s.shine).toBe(40);
  });
  it("charges for a supply every time", () => {
    const s = fresh();
    s.shine = 65;
    expect(transact(s, "hull")).toBe("bought");
    expect(transact(s, "flask")).toBe("bought");
    expect(s.shine).toBe(0);
    expect(transact(s, "hull")).toBe("poor");
  });
  it("ignores unknown items", () => {
    expect(transact(fresh(), "nothing")).toBe("none");
  });
});
