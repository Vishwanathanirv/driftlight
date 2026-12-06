import { mulberry32 } from "./math";
import { TAU, type Dim, type DimInput, type Fx } from "./dimtypes";

/** SKYLINE: a sunset rooftop run, painted like an animated feature. */
export class Skyline implements Dim {
  id = "skyline";
  name = "Skyline";
  genre = "Runner";
  hint = "Space or tap to jump. Again for a double.";
  accent = "#ffb48a";
  done = false;
  win = false;
  score = 0;
  private fx!: Fx;
  private W = 1;
  private H = 1;
  private s = 1;
  private dist = 0;
  private y = 0;
  private vy = 0;
  private jumps = 0;
  private hearts = 3;
  private inv = 0;
  private plats: { x: number; w: number; obs: number }[] = [];
  private orbs: { x: number; y: number; got: boolean }[] = [];
  private nextX = 0;
  private rnd = mulberry32(1);
  private t = 0;
  private petals: { x: number; y: number; v: number }[] = [];
  private goal = 0;

  start(w: number, h: number, fx: Fx, seed: number): void {
    this.W = w;
    this.H = h;
    this.s = h / 600;
    this.fx = fx;
    this.rnd = mulberry32(seed);
    this.goal = 21000 * this.s;
    this.plats.push({ x: -200, w: 900 * this.s, obs: 0 });
    this.nextX = 700 * this.s;
    for (let i = 0; i < 40; i++) this.petals.push({ x: Math.random() * w, y: Math.random() * h, v: 40 + Math.random() * 60 });
    this.fill();
  }

  private gy(): number {
    return this.H * 0.72;
  }

  private fill(): void {
    const s = this.s;
    while (this.nextX < this.dist + this.W * 2) {
      const gap = (110 + this.rnd() * 140) * s;
      const w = (380 + this.rnd() * 420) * s;
      const x = this.nextX + gap;
      this.plats.push({ x, w, obs: this.rnd() < 0.55 ? 1 : 0 });
      const n = 3 + Math.floor(this.rnd() * 3);
      for (let i = 0; i < n; i++) this.orbs.push({ x: x - gap * 0.5 + i * 46 * s, y: this.gy() - (90 + Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 70) * s, got: false });
      this.nextX = x + w;
    }
  }

  private speed(): number {
    return (400 + Math.min(180, this.dist / (this.goal / 180))) * this.s;
  }

  private jump(): void {
    if (this.jumps >= 2) return;
    this.vy = (this.jumps === 0 ? -860 : -740) * this.s;
    this.jumps++;
    this.fx("jump", this.jumps);
  }

  private hurt(): void {
    if (this.inv > 0) return;
    this.hearts--;
    this.inv = 1.4;
    this.fx("bad", 0);
    if (this.hearts <= 0) this.done = true;
  }

  update(dt: number, i: DimInput): void {
    this.t += dt;
    if (i.pressed.has("Space") || i.pressed.has("ArrowUp") || i.pressed.has("KeyW") || i.taps.length) this.jump();
    const v = this.speed();
    this.dist += v * dt;
    this.fill();
    this.vy += 2300 * this.s * dt;
    this.y += this.vy * dt;
    const px = this.dist + this.W * 0.22;
    const plat = this.plats.find((p) => px >= p.x && px <= p.x + p.w);
    if (plat && this.y >= 0 && this.vy >= 0) {
      this.y = 0;
      this.vy = 0;
      this.jumps = 0;
    }
    if (this.y > 380 * this.s) {
      this.hurt();
      const back = [...this.plats].reverse().find((p) => p.x + p.w < px - 20) ?? this.plats[0];
      this.dist = back.x + back.w * 0.6 - this.W * 0.22;
      this.y = 0;
      this.vy = 0;
    }
    this.inv = Math.max(0, this.inv - dt);
    if (plat?.obs && this.inv <= 0) {
      const ox = plat.x + plat.w * 0.5;
      if (Math.abs(px - ox) < 24 * this.s && this.y > -48 * this.s) this.hurt();
    }
    const gy = this.gy();
    for (const o of this.orbs) {
      if (!o.got && Math.abs(o.x - px) < 26 * this.s && Math.abs(gy + this.y - 24 * this.s - o.y) < 40 * this.s) {
        o.got = true;
        this.score += 50;
        this.fx("orb", 0);
      }
    }
    this.orbs = this.orbs.filter((o) => o.x > this.dist - 100);
    this.plats = this.plats.filter((p) => p.x + p.w > this.dist - 200);
    for (const p of this.petals) {
      p.x -= (p.v + v * 0.35) * dt;
      if (p.x < -10) {
        p.x = this.W + 10;
        p.y = Math.random() * this.H;
      }
    }
    if (this.dist >= this.goal) {
      this.done = true;
      this.win = true;
      this.score += this.hearts * 200;
    }
  }

  label(): string {
    return `${"♥".repeat(Math.max(0, this.hearts))}  ${Math.min(100, Math.round((this.dist / this.goal) * 100))}%`;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number): void {
    const s = this.s;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#5a8fb0");
    g.addColorStop(0.5, "#f3c9a0");
    g.addColorStop(1, "#ffd9a8");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,244,214,0.9)";
    c.beginPath();
    c.arc(W * 0.7, H * 0.38, H * 0.14, 0, TAU);
    c.fill();
    for (let i = 0; i < 6; i++) {
      const span = W * 1.4;
      const x = ((((i * 0.23 * W - this.t * 8 * (1 + (i % 3)) - this.dist * 0.02) % span) + span) % span) - W * 0.2;
      c.fillStyle = "rgba(255,255,255,0.7)";
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.ellipse(x + k * 46 * s, H * (0.16 + (i % 3) * 0.07) - (k % 2) * 8, 60 * s, 22 * s, 0, 0, TAU);
        c.fill();
      }
    }
    const layer = (par: number, base: number, amp: number, col: string, step: number): void => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W + step; x += step) {
        const wx = x + this.dist * par;
        c.lineTo(x, base - Math.abs(Math.sin(wx * 0.0021) * amp) - Math.abs(Math.sin(wx * 0.0057 + 1) * amp * 0.4));
      }
      c.lineTo(W, H);
      c.fill();
    };
    layer(0.08, H * 0.62, H * 0.2, "#7ea3b8", 18);
    layer(0.2, H * 0.7, H * 0.12, "#4f7186", 14);
    const gy = this.gy();
    const off = this.dist;
    for (const p of this.plats) {
      const x = p.x - off;
      if (x > W || x + p.w < 0) continue;
      c.fillStyle = "#2c3a4e";
      c.fillRect(x, gy, p.w, H - gy);
      c.fillStyle = "#e6a76b";
      c.fillRect(x, gy, p.w, 8 * s);
      for (let k = 0; k < p.w / (60 * s); k++) {
        c.fillStyle = ((p.x * 0.01 + k) | 0) % 3 !== 0 ? "#ffd08a" : "#3d4c62";
        c.fillRect(x + 20 * s + k * 60 * s, gy + 40 * s, 22 * s, 30 * s);
      }
      if (p.obs) {
        c.fillStyle = "#c2563c";
        c.fillRect(x + p.w * 0.5 - 20 * s, gy - 50 * s, 40 * s, 50 * s);
        c.fillStyle = "#e88a64";
        c.fillRect(x + p.w * 0.5 - 20 * s, gy - 50 * s, 40 * s, 8 * s);
      }
    }
    for (const o of this.orbs) {
      if (o.got) continue;
      const x = o.x - off;
      if (x < -20 || x > W + 20) continue;
      c.fillStyle = "#fff6d0";
      c.shadowColor = "#ffd166";
      c.shadowBlur = 14;
      c.beginPath();
      c.arc(x, o.y + Math.sin(this.t * 4 + o.x) * 4, 8 * s, 0, TAU);
      c.fill();
      c.shadowBlur = 0;
    }
    const rx = W * 0.22;
    const ry = gy + this.y;
    if (this.inv <= 0 || Math.floor(this.t * 14) % 2) {
      c.strokeStyle = "#ff6a5a";
      c.lineWidth = 6 * s;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(rx - 6 * s, ry - 40 * s);
      for (let k = 1; k <= 8; k++) c.lineTo(rx - 6 * s - k * 12 * s, ry - 40 * s + Math.sin(this.t * 14 - k * 0.7) * 5 * s + this.vy * 0.004 * k);
      c.stroke();
      c.fillStyle = "#1b2230";
      c.fillRect(rx - 11 * s, ry - 40 * s, 22 * s, 34 * s);
      c.fillStyle = "#f2d9b8";
      c.beginPath();
      c.arc(rx, ry - 50 * s, 10 * s, 0, TAU);
      c.fill();
      const leg = Math.sin(this.t * 18) * 9 * s * (this.y === 0 ? 1 : 0.3);
      c.strokeStyle = "#1b2230";
      c.lineWidth = 6 * s;
      c.beginPath();
      c.moveTo(rx - 4 * s, ry - 6 * s);
      c.lineTo(rx - 4 * s + leg, ry);
      c.moveTo(rx + 4 * s, ry - 6 * s);
      c.lineTo(rx + 4 * s - leg, ry);
      c.stroke();
    }
    c.fillStyle = "rgba(255,200,220,0.85)";
    for (const p of this.petals) c.fillRect(p.x, p.y + Math.sin(this.t * 2 + p.x) * 6, 4, 3);
  }
}
