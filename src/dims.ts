import { Stage } from "./dim-stage";
import { Skyline } from "./dim-skyline";
import { Orbit } from "./dim-orbit";
import { Highway } from "./dim-highway";
import { Hollow } from "./dim-hollow";
import { TAU, type Dim, type DimInput, type Fx } from "./dimtypes";

export type { Dim } from "./dimtypes";

export const DIMS: Record<string, () => Dim> = {
  stage: () => new Stage(),
  skyline: () => new Skyline(),
  orbit: () => new Orbit(),
  highway: () => new Highway(),
  hollow: () => new Hollow(),
};
export const DIM_IDS = Object.keys(DIMS);

/** The dimension door that stands in each world. */
export const GATE_DIM = ["skyline", "hollow", "stage", "orbit", "highway", "stage", "hollow"];

type Phase = "warp" | "intro" | "play" | "result" | "out";

export interface DimResult {
  id: string;
  name: string;
  win: boolean;
  score: number;
}

/**
 * The full-screen host. It plays the crossing between worlds (a mirror-dimension mandala over comic halftone
 * and split panels), and for a side quest it then runs that dimension's game and shows a result card.
 */
export class DimHost {
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private game: Dim | null = null;
  private live = false;
  private travelMid: (() => void) | null = null;
  private phase: Phase = "warp";
  private t = 0;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private taps: { x: number; y: number }[] = [];
  private px = 0;
  private py = 0;
  private down = false;
  private sparks: { a: number; r: number; v: number }[] = [];
  private W = 1;
  private H = 1;
  private result: DimResult | null = null;
  private tint = "#ffffff";

  constructor(
    private onFinish: (r: DimResult) => void,
    private fx: Fx,
  ) {
    this.cv = document.createElement("canvas");
    this.cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:6;display:none;touch-action:none;background:transparent";
    document.body.append(this.cv);
    this.c = this.cv.getContext("2d") as CanvasRenderingContext2D;
    window.addEventListener("keydown", (e) => {
      if (!this.game) return;
      e.preventDefault();
      if (e.code === "Escape") {
        this.quit();
        return;
      }
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    const pos = (e: PointerEvent): void => {
      const r = this.cv.getBoundingClientRect();
      this.px = ((e.clientX - r.left) / r.width) * this.W;
      this.py = ((e.clientY - r.top) / r.height) * this.H;
    };
    this.cv.addEventListener("pointerdown", (e) => {
      pos(e);
      this.down = true;
      this.taps.push({ x: this.px, y: this.py });
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener("pointermove", (e) => pos(e));
    const up = (): void => {
      this.down = false;
    };
    this.cv.addEventListener("pointerup", up);
    this.cv.addEventListener("pointercancel", up);
  }

  get active(): boolean {
    return this.live;
  }

  get current(): Dim | null {
    return this.game;
  }

  private open(tint: string): void {
    this.tint = tint;
    this.W = this.cv.width = Math.max(320, Math.floor(window.innerWidth));
    this.H = this.cv.height = Math.max(240, Math.floor(window.innerHeight));
    this.cv.style.display = "block";
    this.live = true;
    this.phase = "warp";
    this.t = 0;
    this.result = null;
    this.keys.clear();
    this.pressed.clear();
    this.taps = [];
    this.sparks = Array.from({ length: 170 }, () => ({ a: Math.random() * TAU, r: Math.random(), v: 0.4 + Math.random() * 0.9 }));
    this.fx("warp", 0);
  }

  /** A side quest in another dimension. */
  start(id: string): void {
    this.game = (DIMS[id] ?? DIMS.stage)();
    this.travelMid = null;
    this.open(this.game.accent);
  }

  /** Cross between worlds. `mid` runs under the white-out. */
  travel(tint: string, mid: () => void): void {
    this.game = null;
    this.travelMid = mid;
    this.open(tint);
  }

  private quit(): void {
    if (!this.game) return;
    const g = this.game;
    this.finish({ id: g.id, name: g.name, win: false, score: 0 });
  }

  private finish(r: DimResult | null): void {
    this.game = null;
    this.live = false;
    this.cv.style.display = "none";
    if (r) this.onFinish(r);
  }

  frame(dt: number): void {
    if (!this.live) return;
    this.t += dt;
    const c = this.c;
    const { W, H } = this;
    const g = this.game;
    if (this.phase === "warp") {
      c.clearRect(0, 0, W, H);
      this.drawWarp(c, W, H, Math.min(1, this.t / 1.5));
      if (this.t > 1.5) {
        this.t = 0;
        if (g) {
          this.phase = "intro";
          g.start(W, H, this.fx, (Math.random() * 1e9) >>> 0);
        } else {
          this.phase = "out";
          if (this.travelMid) this.travelMid();
          this.travelMid = null;
        }
      }
      return;
    }
    if (this.phase === "out") {
      c.clearRect(0, 0, W, H);
      const k = Math.min(1, this.t / 0.8);
      this.drawWarp(c, W, H, 1 - k);
      c.fillStyle = `rgba(255,255,255,${1 - k})`;
      c.fillRect(0, 0, W, H);
      if (this.t > 0.8) this.finish(null);
      return;
    }
    if (!g) return;
    c.clearRect(0, 0, W, H);
    if (this.phase === "intro") {
      c.save();
      g.draw(c, W, H);
      c.restore();
      this.drawIntro(c, W, H, g);
      if (this.t > 1.9) {
        this.phase = "play";
        this.t = 0;
        this.pressed.clear();
        this.taps = [];
      }
    } else if (this.phase === "play") {
      const inp: DimInput = { keys: this.keys, pressed: this.pressed, px: this.px, py: this.py, down: this.down, taps: this.taps };
      g.update(Math.min(dt, 0.05), inp);
      this.pressed.clear();
      this.taps = [];
      c.save();
      g.draw(c, W, H);
      c.restore();
      this.drawHud(c, W, H, g);
      if (g.done) {
        this.phase = "result";
        this.t = 0;
        this.result = { id: g.id, name: g.name, win: g.win, score: Math.round(g.score) };
        this.fx(g.win ? "win" : "lose", 0);
      }
    } else {
      c.save();
      g.draw(c, W, H);
      c.restore();
      this.drawResult(c, W, H, g);
      if (this.t > 3.2 && this.result) this.finish(this.result);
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
      c.strokeStyle = ring % 2 ? "rgba(255,196,107,0.85)" : "rgba(255,150,40,0.9)";
      c.lineWidth = 1.5 + (ring === 2 ? 2 : 0);
      c.setLineDash(ring % 2 ? [3, 11] : [26, 12, 4, 12]);
      c.lineDashOffset = rot * 800 * (ring % 2 ? 1 : -1);
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    c.setLineDash([]);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU - rot * 1.4;
      const big = i % 4 === 0;
      c.strokeStyle = "rgba(255,200,120,0.9)";
      c.lineWidth = big ? 2.4 : 1.2;
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12);
      c.lineTo(Math.cos(a) * R * (big ? 1.3 : 1.22), Math.sin(a) * R * (big ? 1.3 : 1.22));
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + rot;
      c.strokeStyle = "rgba(255,170,60,0.4)";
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
      c.strokeStyle = `rgba(255,${150 + Math.floor(s.r * 90)},60,${1 - s.r})`;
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

  private drawIntro(c: CanvasRenderingContext2D, W: number, H: number, g: Dim): void {
    const fade = this.t < 1.5 ? 1 : 1 - (this.t - 1.5) / 0.4;
    const inK = Math.min(1, this.t / 0.5);
    c.fillStyle = `rgba(0,0,0,${0.55 * fade})`;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = Math.max(0, fade) * inK;
    c.textAlign = "center";
    c.fillStyle = this.tint;
    c.font = `700 ${Math.round(H * 0.022)}px system-ui`;
    c.fillText(`SIDE QUEST · ${g.genre.toUpperCase()}`, W / 2, H / 2 - H * 0.07);
    c.fillStyle = "#fff";
    c.font = `400 ${Math.round(H * 0.11)}px Georgia, serif`;
    c.fillText(g.name, W / 2, H / 2 + H * 0.02);
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.font = `400 ${Math.round(H * 0.026)}px Georgia, serif`;
    c.fillText(g.hint, W / 2, H / 2 + H * 0.09);
    c.globalAlpha = 1;
  }

  private drawHud(c: CanvasRenderingContext2D, W: number, H: number, g: Dim): void {
    c.fillStyle = "rgba(255,255,255,0.92)";
    c.font = `700 ${Math.round(H * 0.026)}px system-ui`;
    c.textAlign = "left";
    c.fillText(g.name.toUpperCase(), 20, 34);
    c.textAlign = "right";
    c.fillStyle = this.tint;
    c.fillText(g.label(), W - 20, 34);
    c.fillStyle = "rgba(255,255,255,0.4)";
    c.font = `400 ${Math.round(H * 0.018)}px system-ui`;
    c.textAlign = "left";
    c.fillText("Esc to leave", 20, H - 16);
  }

  private drawResult(c: CanvasRenderingContext2D, W: number, H: number, g: Dim): void {
    const k = Math.min(1, this.t / 0.8);
    c.fillStyle = `rgba(0,0,0,${0.6 * k})`;
    c.fillRect(0, 0, W, H);
    const bar = H * 0.14 * k;
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, bar);
    c.fillRect(0, H - bar, W, bar);
    c.textAlign = "center";
    c.fillStyle = g.win ? "#fff" : "#ff8aa0";
    c.font = `700 ${Math.round(H * 0.09)}px Georgia, serif`;
    c.globalAlpha = k;
    c.fillText(g.win ? "CLEARED" : "NOT THIS TIME", W / 2, H / 2);
    c.fillStyle = this.tint;
    c.font = `700 ${Math.round(H * 0.03)}px system-ui`;
    c.fillText(`${Math.round(g.score)}`, W / 2, H / 2 + H * 0.07);
    c.globalAlpha = 1;
  }
}
