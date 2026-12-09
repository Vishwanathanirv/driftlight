/**
 * The Time-Echo: your previous journey, flown again beside you. A path is a flat list of
 * (seconds, x, y, z, yaw) samples a quarter of a second apart.
 */
const STEP = 0.25;
const MAX_PTS = 1800;

export class EchoRecorder {
  pts: number[] = [];
  private last = -1;

  add(t: number, x: number, y: number, z: number, yaw: number): void {
    if (t - this.last < STEP || this.pts.length >= MAX_PTS * 5) return;
    this.last = t;
    this.pts.push(t, x, y, z, yaw);
  }

  load(pts: number[] | null): void {
    this.pts = pts ? pts.slice() : [];
    this.last = this.pts.length ? this.pts[this.pts.length - 5] : -1;
  }

  clear(): void {
    this.load(null);
  }
}

export function encodeEcho(pts: number[]): string {
  return JSON.stringify(pts.map((v, i) => (i % 5 === 0 ? Math.round(v * 4) / 4 : i % 5 === 4 ? Math.round(v * 100) / 100 : Math.round(v))));
}

export function decodeEcho(s: string | null): number[] | null {
  if (!s) return null;
  try {
    const a = JSON.parse(s) as unknown;
    if (!Array.isArray(a) || a.length % 5 !== 0 || a.length > MAX_PTS * 5 || !a.every((v) => typeof v === "number" && Number.isFinite(v))) return null;
    return a as number[];
  } catch {
    return null;
  }
}

export interface EchoPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Where the echo is at time t, or false when the old journey had already ended (or not yet begun). */
export function echoAt(pts: readonly number[], t: number, out: EchoPose): boolean {
  const n = pts.length / 5;
  if (n < 2 || t < pts[0] || t > pts[(n - 1) * 5]) return false;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid * 5] <= t) lo = mid;
    else hi = mid;
  }
  const a = lo * 5;
  const b = hi * 5;
  const span = Math.max(1e-6, pts[b] - pts[a]);
  const k = Math.min(1, Math.max(0, (t - pts[a]) / span));
  out.x = pts[a + 1] + (pts[b + 1] - pts[a + 1]) * k;
  out.y = pts[a + 2] + (pts[b + 2] - pts[a + 2]) * k;
  out.z = pts[a + 3] + (pts[b + 3] - pts[a + 3]) * k;
  let dy = pts[b + 4] - pts[a + 4];
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  out.yaw = pts[a + 4] + dy * k;
  return true;
}
