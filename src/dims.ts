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

/** The world each gateway belongs to opens onto one dimension. */
export const GATE_DIM = ["skyline", "hollow", "stage", "orbit", "highway", "stage", "hollow"];

type Phase = "warp" | "leader" | "play" | "result";

export interface DimResult {
  id: string;
  name: string;
  win: boolean;
  score: number;
}

/**
 * The full-screen host for a dimension: a warp in, a film-leader countdown, the game, then a result card.
 * It draws on its own canvas over the world and gives control back when finished.
 */
export class DimHost {
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private game: Dim | null = null;
  private phase: Phase = "warp";
  private t = 0;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private taps: { x: number; y: number }[] = [];
  private px = 0;
  private py = 0;
  private down = false;
  private streaks: { a: number; r: number; v: number }[] = [];
  private W = 1;
  private H = 1;
  private result: DimResult | null = null;
  private tint = "#ffffff";

  constructor(
    private onFinish: (r: DimResult) => void,
    private fx: Fx,
  ) {
    this.cv = document.createElement("canvas");
    this.cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:6;display:none;touch-action:none;background:#000";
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
    return this.game !== null;
  }

  get current(): Dim | null {
    return this.game;
  }

  start(id: string): void {
    const make = DIMS[id] ?? DIMS.stage;
    this.game = make();
    this.tint = this.game.accent;
    this.W = this.cv.width = Math.max(320, Math.floor(window.innerWidth));
    this.H = this.cv.height = Math.max(240, Math.floor(window.innerHeight));
    this.cv.style.display = "block";
    this.phase = "warp";
    this.t = 0;
    this.result = null;
    this.keys.clear();
    this.pressed.clear();
    this.taps = [];
    this.streaks = Array.from({ length: 260 }, () => ({ a: Math.random() * TAU, r: Math.random() * 0.2, v: 0.4 + Math.random() * 0.8 }));
    this.fx("warp", 0);
  }

  private quit(): void {
    if (!this.game) return;
    const g = this.game;
    this.finish({ id: g.id, name: g.name, win: false, score: 0 });
  }

  private finish(r: DimResult): void {
    this.game = null;
    this.cv.style.display = "none";
    this.onFinish(r);
  }

  frame(dt: number): void {
    const g = this.game;
    if (!g) return;
    this.t += dt;
    const c = this.c;
    const { W, H } = this;
    if (this.phase === "warp") {
      this.drawWarp(c, W, H);
      if (this.t > 1.5) {
        this.phase = "leader";
        this.t = 0;
        g.start(W, H, this.fx, (Math.random() * 1e9) >>> 0);
      }
    } else if (this.phase === "leader") {
      this.drawLeader(c, W, H, g);
      if (this.t > 2.6) {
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
      if (this.t > 3.4 && this.result) this.finish(this.result);
    }
  }

  private drawWarp(c: CanvasRenderingContext2D, W: number, H: number): void {
    const k = Math.min(1, this.t / 1.5);
    c.fillStyle = `rgba(0,0,0,${0.35 + k * 0.1})`;
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(W / 2, H / 2);
    c.lineCap = "round";
    const R = Math.hypot(W, H) / 2;
    for (const s of this.streaks) {
      s.r += dt0(s.v) * (0.2 + k * k * 3);
      if (s.r > 1.2) {
        s.r = 0.02;
        s.a = Math.random() * TAU;
      }
      const r0 = s.r * R;
      const r1 = r0 + (6 + k * k * 160) * s.r;
      c.strokeStyle = this.tint;
      c.globalAlpha = Math.min(1, s.r * 1.6);
      c.lineWidth = 1 + s.r * 2.5;
      c.beginPath();
      c.moveTo(Math.cos(s.a) * r0, Math.sin(s.a) * r0);
      c.lineTo(Math.cos(s.a) * r1, Math.sin(s.a) * r1);
      c.stroke();
    }
    c.restore();
    c.globalAlpha = 1;
    if (k > 0.78) {
      c.fillStyle = `rgba(255,255,255,${(k - 0.78) / 0.22})`;
      c.fillRect(0, 0, W, H);
    }
  }

  private drawLeader(c: CanvasRenderingContext2D, W: number, H: number, g: Dim): void {
    c.fillStyle = "#14130f";
    c.fillRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H / 2;
    const r = Math.min(W, H) * 0.3;
    c.strokeStyle = "rgba(235,225,200,0.8)";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, cy, r, 0, TAU);
    c.moveTo(cx - r * 1.25, cy);
    c.lineTo(cx + r * 1.25, cy);
    c.moveTo(cx, cy - r * 1.25);
    c.lineTo(cx, cy + r * 1.25);
    c.stroke();
    const n = 3 - Math.floor(this.t / 0.8);
    const f = (this.t % 0.8) / 0.8;
    // The sweeping arm of an old film leader.
    c.fillStyle = "rgba(235,225,200,0.18)";
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + f * TAU);
    c.fill();
    c.fillStyle = "rgba(235,225,200,0.92)";
    c.font = `700 ${Math.round(r * 1.2)}px Georgia, serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    if (n > 0) c.fillText(String(n), cx, cy);
    c.textBaseline = "alphabetic";
    c.font = `700 ${Math.round(H * 0.026)}px system-ui`;
    c.fillStyle = this.tint;
    c.fillText(`${g.genre.toUpperCase()} · ${g.name.toUpperCase()}`, cx, cy - r * 1.5);
    c.fillStyle = "rgba(235,225,200,0.7)";
    c.font = `400 ${Math.round(H * 0.024)}px Georgia, serif`;
    c.fillText(g.hint, cx, cy + r * 1.6);
    for (let i = 0; i < 220; i++) {
      c.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
      c.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    if (Math.random() < 0.3) {
      c.fillStyle = "rgba(255,255,255,0.1)";
      c.fillRect(Math.random() * W, 0, 1.5, H);
    }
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

function dt0(v: number): number {
  return v * 0.016;
}
