import { mulberry32 } from "./math";
import { TAU, clamp, type Dim, type DimInput, type Fx } from "./dimtypes";

interface Foe {
  x: number;
  y: number;
  hp: number;
  kind: number;
  t: number;
  ox: number;
  fire: number;
}

/** ORBIT: a vector-lit shoot-em-up that ends in a boss. */
export class Orbit implements Dim {
  id = "orbit";
  name = "Orbit";
  genre = "Shooter";
  hint = "Arrows or drag to move. It fires itself.";
  accent = "#7df9ff";
  done = false;
  win = false;
  score = 0;
  private fx!: Fx;
  private W = 1;
  private H = 1;
  private s = 1;
  private x = 0;
  private y = 0;
  private lives = 3;
  private inv = 0;
  private t = 0;
  private shots: { x: number; y: number }[] = [];
  private foes: Foe[] = [];
  private bullets: { x: number; y: number; vx: number; vy: number }[] = [];
  private fireT = 0;
  private stars: { x: number; y: number; z: number }[] = [];
  private waveT = 1;
  private boss: Foe | null = null;
  private rnd = mulberry32(2);
  private pops: { x: number; y: number; l: number }[] = [];

  start(w: number, h: number, fx: Fx, seed: number): void {
    this.W = w;
    this.H = h;
    this.s = h / 600;
    this.fx = fx;
    this.rnd = mulberry32(seed);
    this.x = w / 2;
    this.y = h * 0.84;
    for (let i = 0; i < 90; i++) this.stars.push({ x: Math.random() * w, y: Math.random() * h, z: 0.2 + Math.random() });
  }

  private hit(): void {
    this.lives--;
    this.inv = 1.8;
    this.bullets = [];
    this.fx("bad", 0);
    if (this.lives <= 0) this.done = true;
  }

  update(dt: number, i: DimInput): void {
    this.t += dt;
    const sp = 420 * this.s;
    const k = i.keys;
    if (i.down) {
      this.x += (i.px - this.x) * Math.min(1, dt * 12);
      this.y += (Math.min(this.H * 0.92, i.py - 50) - this.y) * Math.min(1, dt * 12);
    }
    this.x += ((k.has("ArrowRight") || k.has("KeyD") ? 1 : 0) - (k.has("ArrowLeft") || k.has("KeyA") ? 1 : 0)) * sp * dt;
    this.y += ((k.has("ArrowDown") || k.has("KeyS") ? 1 : 0) - (k.has("ArrowUp") || k.has("KeyW") ? 1 : 0)) * sp * dt;
    this.x = clamp(this.x, 20, this.W - 20);
    this.y = clamp(this.y, this.H * 0.35, this.H - 24);
    this.inv = Math.max(0, this.inv - dt);
    this.fireT -= dt;
    if (this.fireT <= 0) {
      this.fireT = 0.13;
      this.shots.push({ x: this.x - 8 * this.s, y: this.y - 14 }, { x: this.x + 8 * this.s, y: this.y - 14 });
      this.fx("shot", 0);
    }
    for (const sh of this.shots) sh.y -= 900 * this.s * dt;
    this.shots = this.shots.filter((sh) => sh.y > -20);
    this.waveT -= dt;
    if (this.waveT <= 0 && !this.boss) {
      const kind = Math.floor(this.rnd() * 3);
      const n = kind === 1 ? 5 : 4 + Math.floor(this.rnd() * 3);
      const x0 = this.W * (0.15 + this.rnd() * 0.7);
      for (let q = 0; q < n; q++) this.foes.push({ x: x0, y: -30 - q * 46 * this.s, hp: kind === 2 ? 3 : 1, kind, t: 0, ox: x0 + (kind === 1 ? (q - 2) * 60 * this.s : 0), fire: 1 + Math.random() * 2 });
      this.waveT = 3.2;
    }
    if (this.t > 30 && !this.boss) {
      this.boss = { x: this.W / 2, y: -80, hp: 70, kind: 9, t: 0, ox: this.W / 2, fire: 1 };
      this.foes.push(this.boss);
    }
    for (const f of this.foes) {
      f.t += dt;
      if (f.kind === 9) {
        f.y = Math.min(this.H * 0.2, f.y + 60 * dt);
        f.x = this.W / 2 + Math.sin(f.t * 0.8) * this.W * 0.3;
        f.fire -= dt;
        if (f.fire <= 0) {
          f.fire = 0.16;
          const a = f.t * 2.6;
          for (let q = 0; q < 2; q++) this.bullets.push({ x: f.x, y: f.y + 30, vx: Math.cos(a + q * Math.PI) * 170 * this.s, vy: (140 + Math.abs(Math.sin(a)) * 80) * this.s });
        }
      } else {
        f.y += (f.kind === 2 ? 90 : 140) * this.s * dt;
        f.x = f.ox + Math.sin(f.t * 2 + f.y * 0.01) * (f.kind === 0 ? 70 : 30) * this.s;
        f.fire -= dt;
        if (f.fire <= 0 && f.y > 0 && f.y < this.H * 0.7) {
          f.fire = 2.4;
          const dx = this.x - f.x;
          const dy = this.y - f.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          if (f.kind !== 1) this.bullets.push({ x: f.x, y: f.y, vx: (dx / d) * 220 * this.s, vy: (dy / d) * 220 * this.s });
        }
      }
      for (const sh of this.shots) {
        const r = f.kind === 9 ? 60 * this.s : 18 * this.s;
        if (Math.abs(sh.x - f.x) < r && Math.abs(sh.y - f.y) < r) {
          f.hp--;
          sh.y = -99;
          if (f.hp <= 0) {
            this.pops.push({ x: f.x, y: f.y, l: 0.5 });
            this.score += f.kind === 9 ? 2000 : 100;
            this.fx("boom", f.kind === 9 ? 1 : 0);
          }
        }
      }
    }
    this.foes = this.foes.filter((f) => f.hp > 0 && f.y < this.H + 60);
    if (this.boss && this.boss.hp <= 0) {
      this.done = true;
      this.win = true;
      this.score += this.lives * 500;
    }
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (this.inv <= 0 && Math.hypot(b.x - this.x, b.y - this.y) < 11 * this.s) this.hit();
    }
    this.bullets = this.bullets.filter((b) => b.y < this.H + 20 && b.y > -20 && b.x > -20 && b.x < this.W + 20);
    for (const f of this.foes) if (this.inv <= 0 && Math.hypot(f.x - this.x, f.y - this.y) < 20 * this.s) this.hit();
    for (const s of this.stars) {
      s.y += s.z * 220 * dt;
      if (s.y > this.H) {
        s.y = 0;
        s.x = Math.random() * this.W;
      }
    }
    for (const p of this.pops) p.l -= dt;
    this.pops = this.pops.filter((p) => p.l > 0);
  }

  label(): string {
    return `${"♦".repeat(Math.max(0, this.lives))}  ${this.score}`;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number): void {
    const s = this.s;
    c.fillStyle = "#04060f";
    c.fillRect(0, 0, W, H);
    const pl = c.createRadialGradient(W * 0.75, H * 1.1, 10, W * 0.75, H * 1.1, H * 0.7);
    pl.addColorStop(0, "#2a5a9a");
    pl.addColorStop(1, "rgba(4,6,15,0)");
    c.fillStyle = pl;
    c.fillRect(0, 0, W, H);
    for (const st of this.stars) {
      c.fillStyle = `rgba(200,230,255,${0.3 + st.z * 0.5})`;
      c.fillRect(st.x, st.y, 1.5, 6 * st.z);
    }
    c.lineWidth = 2;
    for (const f of this.foes) {
      c.strokeStyle = f.kind === 9 ? "#ff4fd8" : f.kind === 2 ? "#ffd166" : "#ff6b8a";
      c.shadowColor = c.strokeStyle;
      c.shadowBlur = 12;
      c.beginPath();
      if (f.kind === 9) {
        const r = 60 * s;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU + f.t * 0.5;
          c.lineTo(f.x + Math.cos(a) * r * (k % 2 ? 0.6 : 1), f.y + Math.sin(a) * r * (k % 2 ? 0.6 : 1) * 0.6);
        }
        c.closePath();
      } else {
        const r = 16 * s;
        c.moveTo(f.x, f.y + r);
        c.lineTo(f.x - r, f.y - r);
        c.lineTo(f.x, f.y - r * 0.4);
        c.lineTo(f.x + r, f.y - r);
        c.closePath();
      }
      c.stroke();
    }
    c.shadowBlur = 0;
    if (this.boss && this.boss.hp > 0) {
      c.fillStyle = "rgba(255,255,255,0.15)";
      c.fillRect(W * 0.2, 14, W * 0.6, 6);
      c.fillStyle = "#ff4fd8";
      c.fillRect(W * 0.2, 14, W * 0.6 * (this.boss.hp / 70), 6);
    }
    c.fillStyle = "#fff";
    for (const sh of this.shots) c.fillRect(sh.x - 1.5, sh.y - 10, 3, 14);
    c.fillStyle = "#ff9f43";
    for (const b of this.bullets) {
      c.beginPath();
      c.arc(b.x, b.y, 5 * s, 0, TAU);
      c.fill();
    }
    if (this.inv <= 0 || Math.floor(this.t * 16) % 2) {
      c.strokeStyle = "#7df9ff";
      c.shadowColor = "#7df9ff";
      c.shadowBlur = 14;
      c.beginPath();
      c.moveTo(this.x, this.y - 18 * s);
      c.lineTo(this.x - 14 * s, this.y + 14 * s);
      c.lineTo(this.x, this.y + 6 * s);
      c.lineTo(this.x + 14 * s, this.y + 14 * s);
      c.closePath();
      c.stroke();
      c.shadowBlur = 0;
    }
    for (const p of this.pops) {
      c.strokeStyle = `rgba(255,220,160,${p.l * 2})`;
      c.beginPath();
      c.arc(p.x, p.y, (0.5 - p.l) * 160 * s, 0, TAU);
      c.stroke();
    }
  }
}
