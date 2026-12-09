const TAU = Math.PI * 2;

/** The crossing between worlds: a space-stone gate opens, an iris of black closes over the cut, then opens on the new world. */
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

  /** Cross over. `mid` runs while the iris is closed. */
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
    if (k >= 1) {
      this.live = false;
      this.cv.style.display = "none";
    }
  }

  /** A gate opens over the world, pulls the view in, and an iris of black closes over the cut. Time-based, never stepped. */
  private drawWarp(c: CanvasRenderingContext2D, W: number, H: number, k: number): void {
    const now = performance.now() / 1000;
    const e = k * k * (3 - 2 * k);
    const diag = Math.hypot(W, H) / 2;
    c.save();
    c.translate(W / 2, H / 2);
    // The world dims toward the gate.
    const dim = c.createRadialGradient(0, 0, 0, 0, 0, diag);
    dim.addColorStop(0, "rgba(2,6,18,0)");
    dim.addColorStop(1, "rgba(2,6,18," + (0.78 * Math.min(1, k * 1.6)).toFixed(3) + ")");
    c.fillStyle = dim;
    c.fillRect(-W / 2, -H / 2, W, H);
    const R = Math.min(W, H) * 0.36 * (0.15 + 0.85 * Math.min(1, e * 1.5));
    const iris = k > 0.55 ? R + (diag * 1.15 - R) * Math.pow((k - 0.55) / 0.45, 2.2) : 0;
    c.globalCompositeOperation = "lighter";
    // Pull lines toward the centre.
    c.lineCap = "round";
    for (const s of this.sparks) {
      s.r += 0.006 * s.v * (0.5 + e * 2);
      if (s.r > 1) {
        s.r = 0;
        s.a = Math.random() * TAU;
      }
      const a = s.a + s.r * 1.4 * s.v;
      const r0 = diag * (1 - s.r) + R * 0.9;
      const r1 = r0 - (10 + 70 * e) * s.v;
      c.strokeStyle = "rgba(" + (120 + Math.floor(s.r * 110)) + ",200,255," + (0.7 * Math.min(1, k * 2.5) * s.r).toFixed(3) + ")";
      c.lineWidth = 1.2 + s.v;
      c.beginPath();
      c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      c.lineTo(Math.cos(a + 0.03) * Math.max(R, r1), Math.sin(a + 0.03) * Math.max(R, r1));
      c.stroke();
    }
    // The ring: a crackling edge made of three noise octaves, drawn twice for a glow.
    const ring = (rad: number, lw: number, col: string, amp: number): void => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      const n = 160;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const w = 1 + amp * (0.5 * Math.sin(a * 7 + now * 3.1) + 0.32 * Math.sin(a * 13 - now * 4.7) + 0.18 * Math.sin(a * 23 + now * 7.3));
        const x = Math.cos(a) * rad * w;
        const y = Math.sin(a) * rad * w;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.closePath();
      c.stroke();
    };
    const fade = Math.min(1, k * 3);
    ring(R, 18, "rgba(40,110,255," + (0.28 * fade).toFixed(3) + ")", 0.06);
    ring(R, 7, "rgba(110,180,255," + (0.8 * fade).toFixed(3) + ")", 0.045);
    ring(R, 2.5, "rgba(235,248,255," + fade.toFixed(3) + ")", 0.035);
    c.globalCompositeOperation = "source-over";
    // The vortex and the iris that swallows the screen.
    const core = Math.max(R * 0.97, iris);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, core);
    g.addColorStop(0, "rgba(0,2,10,1)");
    g.addColorStop(0.7, "rgba(2,8,26,1)");
    g.addColorStop(1, "rgba(4,16,48,1)");
    c.fillStyle = g;
    c.globalAlpha = Math.min(1, k * 3);
    c.beginPath();
    c.arc(0, 0, core, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    // Tinted spiral in the vortex.
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = this.tint;
    c.globalAlpha = 0.35 * Math.min(1, k * 2);
    c.lineWidth = 2;
    for (let arm = 0; arm < 3; arm++) {
      c.beginPath();
      for (let i = 0; i < 60; i++) {
        const t = i / 59;
        const a = arm * (TAU / 3) + t * 5 - now * 1.4;
        const r = core * 0.92 * t;
        i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    c.restore();
  }

}
