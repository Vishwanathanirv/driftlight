import { mulberry32 } from "./math";
import { TAU, glowRect, type Dim, type DimInput, type Fx } from "./dimtypes";

/** STAGE: a four-lane rhythm game under concert lights. */
export class Stage implements Dim {
  id = "stage";
  name = "Stage";
  genre = "Rhythm";
  hint = "D F J K, or tap the lanes";
  accent = "#ff4fd8";
  done = false;
  win = false;
  score = 0;
  private fx!: Fx;
  private t = -1.5;
  private notes: { t: number; lane: number; hit: number }[] = [];
  private combo = 0;
  private hits = 0;
  private judge = "";
  private judgeT = 0;
  private flash = [0, 0, 0, 0];
  private sparks: { x: number; y: number; vx: number; vy: number; l: number; c: string }[] = [];
  private beat = -1;
  private W = 1;
  private H = 1;
  private readonly BEAT = 60 / 104;
  private readonly FALL = 1.45;
  private readonly END = 40;

  start(w: number, h: number, fx: Fx, seed: number): void {
    this.W = w;
    this.H = h;
    this.fx = fx;
    const r = mulberry32(seed);
    let last = -1;
    let rep = 0;
    for (let t = 2.2; t < this.END - 2; t += this.BEAT / 2) {
      const sec = t / this.END;
      if (r() < 0.38 + sec * 0.3) {
        let lane = Math.floor(r() * 4);
        if (lane === last && ++rep > 1) lane = (lane + 1 + Math.floor(r() * 3)) % 4;
        if (lane !== last) rep = 0;
        last = lane;
        this.notes.push({ t, lane, hit: 0 });
        if (sec > 0.45 && r() < 0.14) this.notes.push({ t, lane: (lane + 2) % 4, hit: 0 });
      }
    }
  }

  private lx(l: number): number {
    const lw = Math.min(this.W * 0.2, 96);
    return this.W / 2 + (l - 1.5) * lw * 1.15;
  }

  private press(lane: number): void {
    let best: { t: number; lane: number; hit: number } | null = null;
    for (const n of this.notes) if (n.lane === lane && n.hit === 0 && Math.abs(n.t - this.t) < 0.17 && (!best || Math.abs(n.t - this.t) < Math.abs(best.t - this.t))) best = n;
    this.flash[lane] = 1;
    if (!best) {
      this.fx("hat", lane);
      return;
    }
    const d = Math.abs(best.t - this.t);
    best.hit = d < 0.06 ? 3 : d < 0.11 ? 2 : 1;
    this.hits++;
    this.combo++;
    this.score += (best.hit === 3 ? 300 : best.hit === 2 ? 200 : 100) * (1 + Math.min(this.combo, 40) / 20);
    this.judge = best.hit === 3 ? "Perfect" : best.hit === 2 ? "Great" : "Good";
    this.judgeT = 0.6;
    this.fx("good", lane + (best.hit === 3 ? 5 : 0));
    for (let i = 0; i < 12; i++) this.sparks.push({ x: this.lx(lane), y: this.H * 0.8, vx: (Math.random() - 0.5) * 360, vy: -Math.random() * 360, l: 0.6, c: best.hit === 3 ? "#fff" : "#7df9ff" });
  }

  update(dt: number, i: DimInput): void {
    this.t += dt;
    const b = Math.floor(this.t / this.BEAT);
    if (this.t > 0 && b !== this.beat) {
      this.beat = b;
      this.fx(b % 4 === 0 ? "kick" : "hat", 0);
    }
    const keyLane: Record<string, number> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
    for (const k of i.pressed) if (k in keyLane) this.press(keyLane[k]);
    for (const tp of i.taps) {
      let best = 0;
      for (let l = 1; l < 4; l++) if (Math.abs(this.lx(l) - tp.x) < Math.abs(this.lx(best) - tp.x)) best = l;
      this.press(best);
    }
    for (const n of this.notes) {
      if (n.hit === 0 && this.t - n.t > 0.17) {
        n.hit = -1;
        if (this.combo > 3) this.fx("bad", 0);
        this.combo = 0;
        this.judge = "Miss";
        this.judgeT = 0.5;
      }
    }
    this.flash = this.flash.map((f) => Math.max(0, f - dt * 5));
    this.judgeT -= dt;
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 700 * dt;
      s.l -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.l > 0);
    if (this.t > this.END) {
      this.done = true;
      this.win = this.hits / Math.max(1, this.notes.length) >= 0.6;
    }
  }

  label(): string {
    return `${Math.round(this.score)} · x${this.combo}`;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number): void {
    const pulse = 1 - ((Math.max(0, this.t) / this.BEAT) % 1);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0a0414");
    g.addColorStop(0.6, "#1c0838");
    g.addColorStop(1, "#08020f");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const a = Math.sin(this.t * 0.7 + i * 1.3) * 0.5;
      const x = W * (0.1 + i * 0.2);
      c.fillStyle = i % 2 ? `rgba(255,79,216,${0.1 + pulse * 0.08})` : `rgba(53,240,255,${0.1 + pulse * 0.08})`;
      c.beginPath();
      c.moveTo(x - 6, 0);
      c.lineTo(x + 6, 0);
      c.lineTo(x + Math.sin(a) * H * 0.9 + 90, H);
      c.lineTo(x + Math.sin(a) * H * 0.9 - 90, H);
      c.fill();
    }
    c.restore();
    const lw = Math.min(W * 0.2, 96);
    const hitY = H * 0.8;
    for (let l = 0; l < 4; l++) {
      const x = this.lx(l);
      c.fillStyle = `rgba(255,255,255,${0.04 + this.flash[l] * 0.14})`;
      c.fillRect(x - lw / 2, 0, lw, H);
      glowRect(c, x - lw / 2 + 4, hitY - 12, lw - 8, 24, l % 2 ? "#35f0ff" : "#ff4fd8", 10 + this.flash[l] * 30);
    }
    for (const n of this.notes) {
      if (n.hit !== 0) continue;
      const y = hitY - ((n.t - this.t) / this.FALL) * hitY;
      if (y < -30 || y > H + 30) continue;
      glowRect(c, this.lx(n.lane) - lw / 2 + 8, y - 13, lw - 16, 26, n.lane % 2 ? "#35f0ff" : "#ff4fd8", 18);
    }
    for (let i = 0; i < 28; i++) {
      const x = ((i + 0.5) / 28) * W;
      const sw = Math.sin(this.t * 3.2 + i) * 6;
      c.strokeStyle = i % 3 ? "rgba(255,79,216,0.7)" : "rgba(53,240,255,0.7)";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, H);
      c.lineTo(x + sw, H - 30 - pulse * 8 - (i % 4) * 6);
      c.stroke();
    }
    for (const s of this.sparks) {
      c.fillStyle = s.c;
      c.globalAlpha = Math.max(0, s.l);
      c.fillRect(s.x, s.y, 4, 4);
    }
    c.globalAlpha = 1;
    c.textAlign = "center";
    if (this.judgeT > 0) {
      c.fillStyle = this.judge === "Miss" ? "#ff6b8a" : "#fff";
      c.font = `700 ${Math.round(H * 0.06)}px system-ui`;
      c.fillText(this.judge, W / 2, H * 0.4);
    }
    if (this.combo > 4) {
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.font = `700 ${Math.round(H * 0.045)}px system-ui`;
      c.fillText(`${this.combo}`, W / 2, H * 0.3);
    }
    void TAU;
  }
}
