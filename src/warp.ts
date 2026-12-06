const TAU = Math.PI * 2;

/** The crossing between worlds: a mandala over comic halftone, split panels, then a white-out. */
export class Warp {
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private live = false;
  private mid: (() => void) | null = null;
  private fired = false;
  private t = 0;
  private W = 1;
  private H = 1;
  private tint = "#ffffff";
  private sparks: { a: number; r: number; v: number }[] = [];

  constructor(private fx: (kind: string, v?: number) => void) {
    this.cv = document.createElement("canvas");
    this.cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:6;display:none;pointer-events:none";
    document.body.append(this.cv);
    this.c = this.cv.getContext("2d") as CanvasRenderingContext2D;
  }

  get active(): boolean {
    return this.live;
  }

  /** Cross over. `mid` runs under the white-out. */
  travel(tint: string, mid: () => void): void {
    this.tint = tint;
    this.mid = mid;
    this.fired = false;
    this.W = this.cv.width = Math.max(320, Math.floor(window.innerWidth));
    this.H = this.cv.height = Math.max(240, Math.floor(window.innerHeight));
    this.cv.style.display = "block";
    this.live = true;
    this.t = 0;
    this.sparks = Array.from({ length: 170 }, () => ({ a: Math.random() * TAU, r: Math.random(), v: 0.4 + Math.random() * 0.9 }));
    this.fx("warp", 0);
  }

  frame(dt: number): void {
    if (!this.live) return;
    this.t += dt;
    const { W, H, c } = this;
    c.clearRect(0, 0, W, H);
    if (this.t < 1.5) {
      this.drawWarp(c, W, H, this.t / 1.5);
      return;
    }
    if (!this.fired) {
      this.fired = true;
      this.mid?.();
      this.mid = null;
    }
    const k = Math.min(1, (this.t - 1.5) / 0.8);
    this.drawWarp(c, W, H, 1 - k);
    c.fillStyle = `rgba(255,255,255,${1 - k})`;
    c.fillRect(0, 0, W, H);
    if (k >= 1) {
      this.live = false;
      this.cv.style.display = "none";
    }
  }

  /** Mandala rings, runes and sparks over comic halftone, with split panels cutting in at twelve frames a second. */
  private drawWarp(c: CanvasRenderingContext2D, W: number, H: number, k: number): void {
    const tick = Math.floor(performance.now() / 83);
    const e = k * k * (3 - 2 * k);
    c.fillStyle = `rgba(6,3,14,${0.55 + 0.35 * Math.min(1, k * 2)})`;
    c.fillRect(0, 0, W, H);
    // Halftone field.
    const step = Math.max(22, Math.round(Math.min(W, H) / 24));
    c.fillStyle = this.tint;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        const d = Math.hypot(x - W / 2, y - H / 2) / Math.hypot(W, H);
        const r = (0.5 + 0.5 * Math.sin(d * 14 - tick * 0.5)) * step * 0.42 * (0.25 + e);
        if (r < 0.8) continue;
        c.globalAlpha = 0.5;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    // Split panels: diagonal strips with a colour-offset ghost and a black ink edge.
    const bands = 3;
    for (let i = 0; i < bands; i++) {
      const prog = Math.min(1, Math.max(0, (k - 0.15 - i * 0.12) * 3));
      if (prog <= 0) continue;
      const jx = (((tick + i * 7) % 5) - 2) * 3;
      const y0 = (i / bands) * H;
      const hh = H / bands;
      const off = (1 - prog) * W * (i % 2 ? 1 : -1);
      const sk = H * 0.08;
      for (const [dx, col] of [[-9, "rgba(255,40,120,0.42)"], [9, "rgba(40,220,255,0.42)"], [0, "rgba(10,6,24,0.35)"]] as [number, string][]) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(off + dx + jx, y0);
        c.lineTo(off + dx + jx + W, y0);
        c.lineTo(off + dx + jx + W - sk, y0 + hh);
        c.lineTo(off + dx + jx - sk, y0 + hh);
        c.closePath();
        c.fill();
      }
      c.strokeStyle = "#000";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(off + jx, y0);
      c.lineTo(off + jx - sk, y0 + hh);
      c.stroke();
    }
    // The mandala.
    c.save();
    c.translate(W / 2, H / 2);
    c.globalCompositeOperation = "lighter";
    const R = Math.min(W, H) * 0.46 * (0.2 + e * 0.9);
    const rot = performance.now() * 0.0006;
    c.lineCap = "round";
    for (let ring = 0; ring < 5; ring++) {
      const r = R * (0.34 + ring * 0.16);
      c.strokeStyle = ring % 2 ? "rgba(190,230,255,0.9)" : "rgba(90,170,255,0.9)";
      c.lineWidth = 1.5 + (ring === 2 ? 2 : 0);
      c.setLineDash(ring % 2 ? [3, 11] : [26, 12, 4, 12]);
      c.lineDashOffset = rot * 800 * (ring % 2 ? 1 : -1);
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    c.setLineDash([]);
    // The doorway itself: a five-point star that opens and spins.
    for (const [sc, lw, col] of [[1.0, 7, "rgba(255,255,255,0.95)"], [1.18, 2, "rgba(120,200,255,0.8)"], [0.62, 3, "rgba(190,230,255,0.7)"]] as [number, number, string][]) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * TAU + rot * 0.9 * (sc < 1 ? -1 : 1);
        const rr = R * 1.05 * sc * (i % 2 ? 0.42 : 1);
        i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.stroke();
    }
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU - rot * 1.4;
      const big = i % 4 === 0;
      c.strokeStyle = "rgba(200,235,255,0.9)";
      c.lineWidth = big ? 2.4 : 1.2;
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12);
      c.lineTo(Math.cos(a) * R * (big ? 1.3 : 1.22), Math.sin(a) * R * (big ? 1.3 : 1.22));
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + rot;
      c.strokeStyle = "rgba(120,190,255,0.4)";
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3);
      c.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9);
      c.stroke();
    }
    for (const s of this.sparks) {
      s.r += 0.012 * s.v * (0.4 + e * 2);
      if (s.r > 1) {
        s.r = 0;
        s.a = Math.random() * TAU;
      }
      const a = s.a + s.r * 3 * s.v;
      const r0 = R * (1.1 + s.r * 1.3);
      c.strokeStyle = `rgba(${140 + Math.floor(s.r * 100)},210,255,${1 - s.r})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      c.lineTo(Math.cos(a + 0.05) * (r0 + 14 + s.r * 22), Math.sin(a + 0.05) * (r0 + 14 + s.r * 22));
      c.stroke();
    }
    c.restore();
    if (k > 0.82) {
      c.fillStyle = `rgba(255,255,255,${Math.min(1, (k - 0.82) / 0.18)})`;
      c.fillRect(0, 0, W, H);
    }
  }

}
