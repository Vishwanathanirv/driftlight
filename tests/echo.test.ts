import { describe, expect, it } from "vitest";
import { EchoRecorder, decodeEcho, echoAt, encodeEcho, type EchoPose } from "../src/echo";

describe("time-echo", () => {
  it("records a sample every quarter second at most", () => {
    const r = new EchoRecorder();
    for (let i = 0; i < 100; i++) r.add(i * 0.05, i, 10, 20, 0);
    expect(r.pts.length / 5).toBeLessThanOrEqual(21);
    expect(r.pts.length / 5).toBeGreaterThan(15);
  });
  it("round-trips through storage and rejects junk", () => {
    const r = new EchoRecorder();
    for (let i = 0; i < 20; i++) r.add(i * 0.3, i * 10, 100, -i * 5, 0.5);
    const back = decodeEcho(encodeEcho(r.pts));
    expect(back).not.toBeNull();
    expect(back!.length).toBe(r.pts.length);
    expect(decodeEcho("nope")).toBeNull();
    expect(decodeEcho("[1,2,3]")).toBeNull();
    expect(decodeEcho(null)).toBeNull();
  });
  it("finds the echo between samples and ends when the old journey ended", () => {
    const pts = [0, 0, 100, 0, 0, 1, 100, 100, 0, 1];
    const p: EchoPose = { x: 0, y: 0, z: 0, yaw: 0 };
    expect(echoAt(pts, 0.5, p)).toBe(true);
    expect(p.x).toBeCloseTo(50);
    expect(p.yaw).toBeCloseTo(0.5);
    expect(echoAt(pts, 2, p)).toBe(false);
    expect(echoAt(pts, -1, p)).toBe(false);
  });
  it("turns the short way round", () => {
    const pts = [0, 0, 0, 0, 3.0, 1, 0, 0, 0, -3.0];
    const p: EchoPose = { x: 0, y: 0, z: 0, yaw: 0 };
    echoAt(pts, 0.5, p);
    expect(Math.abs(Math.abs(p.yaw) - Math.PI)).toBeLessThan(0.3);
  });
});
