import { mulberry32 } from "./math";
import { TAU, clamp, type Dim, type DimInput, type Fx } from "./dimtypes";

interface Wall {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** HOLLOW: a dark maze, a torch, four marks and something that listens. */
export class Hollow implements Dim {
  id = "hollow";
  name = "Hollow";
  genre = "Stealth";
  hint = "Collect four marks. Hold Shift to creep. Running is loud.";
  accent = "#ff6b6b";
  done = false;
  win = false;
  score = 0;
  private fx!: Fx;
  private C = 12;
  private R = 8;
  private CELL = 120;
  private walls: Wall[] = [];
  private open: boolean[][][] = [];
  private px = 0;
  private py = 0;
  private aim = 0;
  private marks: { x: number; y: number; got: boolean }[] = [];
  private sx = 0;
  private sy = 0;
  private sState: "patrol" | "chase" | "look" = "patrol";
  private target = { x: 0, y: 0 };
  private repath = 0;
  private lives = 2;
  private t = 0;
  private noise = 0;
  private exit = { x: 0, y: 0 };
  private beatT = 0;
  private rnd = mulberry32(3);
  private W = 1;
  private H = 1;
  private inv = 0;
  private path: { x: number; y: number }[] = [];
  private dk: HTMLCanvasElement | null = null;

  start(w: number, h: number, fx: Fx, seed: number): void {
    this.W = w;
    this.H = h;
    this.fx = fx;
    this.rnd = mulberry32(seed);
    const { C, R } = this;
    this.open = Array.from({ length: C }, () => Array.from({ length: R }, () => [false, false, false, false]));
    const seen = Array.from({ length: C }, () => new Array<boolean>(R).fill(false));
    const stack: [number, number][] = [[0, 0]];
    seen[0][0] = true;
    const D: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const nb: number[] = [];
      D.forEach(([dx, dy], d) => {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < C && ny < R && !seen[nx][ny]) nb.push(d);
      });
      if (!nb.length) {
        stack.pop();
        continue;
      }
      const d = nb[Math.floor(this.rnd() * nb.length)];
      const nx = x + D[d][0];
      const ny = y + D[d][1];
      this.open[x][y][d] = true;
      this.open[nx][ny][(d + 2) % 4] = true;
      seen[nx][ny] = true;
      stack.push([nx, ny]);
    }
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(this.rnd() * (C - 1));
      const y = Math.floor(this.rnd() * R);
      this.open[x][y][1] = true;
      this.open[x + 1][y][3] = true;
    }
    const T = 10;
    const S = this.CELL;
    for (let x = 0; x < C; x++) {
      for (let y = 0; y < R; y++) {
        if (!this.open[x][y][0]) this.walls.push({ x: x * S, y: y * S - T / 2, w: S, h: T });
        if (!this.open[x][y][3]) this.walls.push({ x: x * S - T / 2, y: y * S, w: T, h: S });
        if (y === R - 1) this.walls.push({ x: x * S, y: R * S - T / 2, w: S, h: T });
        if (x === C - 1) this.walls.push({ x: C * S - T / 2, y: y * S, w: T, h: S });
      }
    }
    this.px = S / 2;
    this.py = S / 2;
    this.exit = { x: (C - 0.5) * S, y: (R - 0.5) * S };
    const spots: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      let cx = 0;
      let cy = 0;
      let guard = 0;
      do {
        cx = 2 + Math.floor(this.rnd() * (C - 3));
        cy = Math.floor(this.rnd() * R);
      } while (spots.some(([a, b]) => Math.abs(a - cx) + Math.abs(b - cy) < 4) && guard++ < 40);
      spots.push([cx, cy]);
      this.marks.push({ x: (cx + 0.5) * S, y: (cy + 0.5) * S, got: false });
    }
    this.sx = (C - 3.5) * S;
    this.sy = (R - 3.5) * S;
    this.target = { x: this.sx, y: this.sy };
  }

  private blocked(x: number, y: number, r: number): boolean {
    for (const w of this.walls) {
      const cx = clamp(x, w.x, w.x + w.w);
      const cy = clamp(y, w.y, w.y + w.h);
      if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
    }
    return false;
  }

  private los(ax: number, ay: number, bx: number, by: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 14);
    for (let i = 1; i < n; i++) if (this.blocked(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, 3)) return false;
    return true;
  }

  private cellPath(sx: number, sy: number, tx: number, ty: number): { x: number; y: number }[] {
    const S = this.CELL;
    const a = [clamp(Math.floor(sx / S), 0, this.C - 1), clamp(Math.floor(sy / S), 0, this.R - 1)];
    const b = [clamp(Math.floor(tx / S), 0, this.C - 1), clamp(Math.floor(ty / S), 0, this.R - 1)];
    const prev = new Map<number, number>();
    const q: number[] = [a[0] * 100 + a[1]];
    prev.set(q[0], -1);
    const D: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    while (q.length) {
      const cur = q.shift() as number;
      const x = Math.floor(cur / 100);
      const y = cur % 100;
      if (x === b[0] && y === b[1]) break;
      D.forEach(([dx, dy], d) => {
        if (!this.open[x][y][d]) return;
        const k = (x + dx) * 100 + (y + dy);
        if (!prev.has(k)) {
          prev.set(k, cur);
          q.push(k);
        }
      });
    }
    const out: { x: number; y: number }[] = [];
    let k = b[0] * 100 + b[1];
    if (!prev.has(k)) return out;
    while (k !== -1) {
      out.unshift({ x: (Math.floor(k / 100) + 0.5) * S, y: ((k % 100) + 0.5) * S });
      k = prev.get(k) as number;
    }
    return out;
  }

  update(dt: number, i: DimInput): void {
    this.t += dt;
    this.inv = Math.max(0, this.inv - dt);
    const k = i.keys;
    let mx = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    let my = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
    let creep = k.has("ShiftLeft") || k.has("ShiftRight");
    if (i.down) {
      const dxp = i.px - this.W / 2;
      const dyp = i.py - this.H / 2;
      const d = Math.hypot(dxp, dyp);
      if (d > 20) {
        mx = dxp / d;
        my = dyp / d;
        creep = d < Math.min(this.W, this.H) * 0.18;
      }
    }
    const len = Math.hypot(mx, my);
    const moving = len > 0.1;
    if (moving) {
      mx /= len;
      my /= len;
      this.aim = Math.atan2(my, mx);
    }
    const speed = creep ? 70 : 150;
    if (moving) {
      const nx = this.px + mx * speed * dt;
      if (!this.blocked(nx, this.py, 9)) this.px = nx;
      const ny = this.py + my * speed * dt;
      if (!this.blocked(this.px, ny, 9)) this.py = ny;
    }
    this.noise = moving ? (creep ? 50 : 240) : 0;
    for (const m of this.marks) {
      if (!m.got && Math.hypot(m.x - this.px, m.y - this.py) < 22) {
        m.got = true;
        this.score += 250;
        this.fx("orb", 0);
      }
    }
    if (this.marks.every((m) => m.got) && Math.hypot(this.exit.x - this.px, this.exit.y - this.py) < 30) {
      this.done = true;
      this.win = true;
      this.score += this.lives * 400;
    }
    const d = Math.hypot(this.px - this.sx, this.py - this.sy);
    const sees = d < 300 && this.los(this.sx, this.sy, this.px, this.py);
    const hears = d < this.noise + 30;
    if (sees || hears) {
      if (this.sState !== "chase") this.fx("alert", 0);
      this.sState = "chase";
      this.target = { x: this.px, y: this.py };
      this.repath = 0;
    } else if (this.sState === "chase" && d > 360) this.sState = "look";
    this.repath -= dt;
    if (this.repath <= 0) {
      this.repath = 0.35;
      if (this.sState === "patrol" && Math.hypot(this.target.x - this.sx, this.target.y - this.sy) < 40) {
        this.target = { x: (Math.floor(this.rnd() * this.C) + 0.5) * this.CELL, y: (Math.floor(this.rnd() * this.R) + 0.5) * this.CELL };
      }
      if (this.sState === "look" && Math.hypot(this.target.x - this.sx, this.target.y - this.sy) < 40) this.sState = "patrol";
      this.path = this.cellPath(this.sx, this.sy, this.target.x, this.target.y);
    }
    const sp = this.sState === "chase" ? 168 : 82;
    let goal = this.path.find((p) => Math.hypot(p.x - this.sx, p.y - this.sy) > 14);
    if (this.sState === "chase" && sees) goal = { x: this.px, y: this.py };
    if (goal) {
      const dd = Math.hypot(goal.x - this.sx, goal.y - this.sy) || 1;
      this.sx += ((goal.x - this.sx) / dd) * sp * dt;
      this.sy += ((goal.y - this.sy) / dd) * sp * dt;
    }
    this.beatT -= dt;
    if (d < 420 && this.beatT <= 0) {
      this.beatT = 0.35 + d / 700;
      this.fx("hb", 1 - d / 420);
    }
    if (d < 18 && this.inv <= 0) {
      this.lives--;
      this.inv = 2.5;
      this.fx("bad", 0);
      if (this.lives <= 0) this.done = true;
      else {
        this.px = this.CELL / 2;
        this.py = this.CELL / 2;
        this.sx = (this.C - 3.5) * this.CELL;
        this.sy = (this.R - 3.5) * this.CELL;
        this.sState = "patrol";
      }
    }
  }

  label(): string {
    return `${this.marks.filter((m) => m.got).length}/4 · ${this.lives} left`;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number): void {
    c.fillStyle = "#0b0a0c";
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(W / 2 - this.px, H / 2 - this.py);
    c.strokeStyle = "rgba(60,48,40,0.55)";
    c.lineWidth = 1;
    for (let x = 0; x <= this.C * this.CELL; x += 24) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, this.R * this.CELL);
      c.stroke();
    }
    c.fillStyle = "#6b6258";
    for (const w of this.walls) c.fillRect(w.x, w.y, w.w, w.h);
    for (const m of this.marks) {
      if (m.got) continue;
      c.fillStyle = "#ff6b6b";
      c.shadowColor = "#ff6b6b";
      c.shadowBlur = 16 + Math.sin(this.t * 4) * 6;
      c.beginPath();
      c.moveTo(m.x, m.y - 12);
      c.lineTo(m.x + 10, m.y + 8);
      c.lineTo(m.x - 10, m.y + 8);
      c.closePath();
      c.fill();
      c.shadowBlur = 0;
    }
    c.fillStyle = this.marks.every((m) => m.got) ? "#7dffb0" : "#2a2a30";
    c.fillRect(this.exit.x - 20, this.exit.y - 20, 40, 40);
    c.fillStyle = "#050507";
    c.beginPath();
    c.ellipse(this.sx, this.sy, 11, 22, 0, 0, TAU);
    c.fill();
    c.fillStyle = this.sState === "chase" ? "#ff2d55" : "#99aadd";
    c.fillRect(this.sx - 6, this.sy - 8, 3, 3);
    c.fillRect(this.sx + 3, this.sy - 8, 3, 3);
    if (this.inv <= 0 || Math.floor(this.t * 14) % 2) {
      c.fillStyle = "#f2d49b";
      c.beginPath();
      c.arc(this.px, this.py, 8, 0, TAU);
      c.fill();
    }
    c.restore();
    if (!this.dk || this.dk.width !== W || this.dk.height !== H) {
      this.dk = document.createElement("canvas");
      this.dk.width = W;
      this.dk.height = H;
    }
    const dc = this.dk.getContext("2d") as CanvasRenderingContext2D;
    dc.globalCompositeOperation = "source-over";
    dc.fillStyle = "rgba(0,0,0,0.965)";
    dc.fillRect(0, 0, W, H);
    dc.globalCompositeOperation = "destination-out";
    const r = 54 + Math.random() * 4;
    const g = dc.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, r * 2);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    dc.fillStyle = g;
    dc.beginPath();
    dc.arc(W / 2, H / 2, r * 2, 0, TAU);
    dc.fill();
    const cone = dc.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 330);
    cone.addColorStop(0, "rgba(0,0,0,0.95)");
    cone.addColorStop(1, "rgba(0,0,0,0)");
    dc.fillStyle = cone;
    dc.beginPath();
    dc.moveTo(W / 2, H / 2);
    dc.arc(W / 2, H / 2, 330, this.aim - 0.42, this.aim + 0.42);
    dc.closePath();
    dc.fill();
    c.drawImage(this.dk, 0, 0);
    if (this.noise > 0) {
      c.strokeStyle = "rgba(255,255,255,0.12)";
      c.beginPath();
      c.arc(W / 2, H / 2, this.noise, 0, TAU);
      c.stroke();
    }
    const dx = Math.hypot(this.px - this.sx, this.py - this.sy);
    if (dx < 300) {
      c.fillStyle = `rgba(150,0,20,${(1 - dx / 300) * 0.35})`;
      c.fillRect(0, 0, W, H);
    }
  }
}
