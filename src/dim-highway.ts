import { mulberry32 } from "./math";
import { clamp, type Dim, type DimInput, type Fx } from "./dimtypes";

/** HIGHWAY: an eighties-road pseudo-3D race against the clock. */
export class Highway implements Dim {
  id = "highway";
  name = "Highway";
  genre = "Racing";
  hint = "Arrows or drag to steer. Bends pull you out.";
  accent = "#ff9bd5";
  done = false;
  win = false;
  score = 0;
  private fx!: Fx;
  private pos = 0;
  private speed = 0;
  private x = 0;
  private time = 62;
  private cars: { z: number; x: number; v: number }[] = [];
  private hearts = 3;
  private inv = 0;
  private shake = 0;
  private W = 1;
  private readonly GOAL = 9200;
  private readonly MAX = 240;

  start(w: number, _h: number, fx: Fx, seed: number): void {
    this.W = w;
    this.fx = fx;
    const r = mulberry32(seed);
    for (let z = 500; z < this.GOAL; z += 160 + r() * 260) this.cars.push({ z, x: [-0.62, 0, 0.62][Math.floor(r() * 3)], v: 70 + r() * 40 });
  }

  private curve(z: number): number {
    return Math.sin(z * 0.0021) * 1.1 + Math.sin(z * 0.0053 + 2) * 0.7;
  }

  update(dt: number, i: DimInput): void {
    this.time -= dt;
    this.inv = Math.max(0, this.inv - dt);
    this.shake = Math.max(0, this.shake - dt * 3);
    const k = i.keys;
    let steer = (k.has("ArrowRight") || k.has("KeyD") ? 1 : 0) - (k.has("ArrowLeft") || k.has("KeyA") ? 1 : 0);
    if (i.down) steer = clamp((i.px - this.W / 2) / (this.W * 0.2), -1, 1);
    const target = k.has("ArrowDown") || k.has("KeyS") ? 100 : this.MAX;
    const cap = Math.abs(this.x) > 1.05 ? 110 : target;
    this.speed += (cap - this.speed) * Math.min(1, dt * (this.speed < cap ? 0.9 : 2));
    this.pos += this.speed * dt;
    const sp = this.speed / this.MAX;
    this.x += steer * dt * 1.9 * (0.4 + sp);
    this.x += this.curve(this.pos + 60) * sp * sp * dt * 0.9;
    this.x = clamp(this.x, -1.5, 1.5);
    for (const c of this.cars) {
      c.z += c.v * dt;
      const dz = c.z - this.pos;
      if (this.inv <= 0 && dz > -6 && dz < 14 && Math.abs(c.x - this.x) < 0.28) {
        this.hearts--;
        this.inv = 1.6;
        this.speed = 55;
        this.shake = 1;
        this.fx("bad", 0);
        if (this.hearts <= 0) this.done = true;
      }
    }
    this.score = Math.round(this.pos);
    if (this.pos >= this.GOAL) {
      this.done = true;
      this.win = true;
      this.score += Math.round(this.time * 30) + this.hearts * 300;
    } else if (this.time <= 0) this.done = true;
  }

  label(): string {
    return `${Math.max(0, Math.ceil(this.time))} s · ${Math.round(this.speed)}`;
  }

  draw(c: CanvasRenderingContext2D, W: number, H: number): void {
    const hz = H * 0.46;
    const sky = c.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, "#150a3a");
    sky.addColorStop(0.7, "#c1306e");
    sky.addColorStop(1, "#ffb25a");
    c.fillStyle = sky;
    c.fillRect(0, 0, W, hz);
    c.save();
    c.beginPath();
    c.arc(W / 2, hz - H * 0.02, H * 0.2, Math.PI, 0);
    c.clip();
    const sg = c.createLinearGradient(0, hz - H * 0.22, 0, hz);
    sg.addColorStop(0, "#fff2a0");
    sg.addColorStop(1, "#ff4f9a");
    c.fillStyle = sg;
    c.fillRect(0, hz - H * 0.22, W, H * 0.22);
    c.fillStyle = "#c1306e";
    for (let k = 0; k < 6; k++) c.fillRect(0, hz - H * 0.18 + k * H * 0.032, W, 2 + k * 1.2);
    c.restore();
    c.fillStyle = "#1a0b3a";
    c.beginPath();
    c.moveTo(0, hz);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, hz - 20 - Math.abs(Math.sin(x * 0.01 + this.pos * 0.0003) * 40));
    c.lineTo(W, hz);
    c.fill();
    c.fillStyle = "#12062a";
    c.fillRect(0, hz, W, H - hz);
    const rows = Math.floor(H - hz);
    const cx: number[] = new Array(rows + 1).fill(0);
    const wd: number[] = new Array(rows + 1).fill(0);
    let dx = 0;
    let off = 0;
    for (let r = rows; r >= 1; r--) {
      const p = r / rows;
      const zw = this.pos + 14 / p;
      dx += this.curve(zw) * 0.000018 * (1 - p) * W;
      off += dx;
      wd[r] = p * W * 0.62;
      cx[r] = W / 2 + off - this.x * wd[r] + (this.shake > 0 ? Math.sin(r * 0.5 + this.pos) * this.shake * 3 : 0);
      const y = hz + r;
      const band = Math.floor(zw / 38) % 2;
      c.fillStyle = band ? "#2a0f4a" : "#1a0838";
      c.fillRect(0, y, W, 1.5);
      c.fillStyle = band ? "#3b3b52" : "#33334a";
      c.fillRect(cx[r] - wd[r], y, wd[r] * 2, 1.5);
      c.fillStyle = band ? "#ff4fd8" : "#fff";
      c.fillRect(cx[r] - wd[r] - wd[r] * 0.07, y, wd[r] * 0.07, 1.5);
      c.fillRect(cx[r] + wd[r], y, wd[r] * 0.07, 1.5);
      if (!band) {
        c.fillStyle = "rgba(255,255,255,0.55)";
        c.fillRect(cx[r] - wd[r] * 0.01 - wd[r] * 0.33, y, wd[r] * 0.02, 1.5);
        c.fillRect(cx[r] - wd[r] * 0.01 + wd[r] * 0.33, y, wd[r] * 0.02, 1.5);
      }
    }
    const vis = this.cars.filter((q) => q.z - this.pos > 8 && q.z - this.pos < 7 * rows).sort((a, b) => b.z - a.z);
    for (const q of vis) {
      const p = 14 / (q.z - this.pos);
      const r = Math.floor(p * rows);
      if (r < 2 || r > rows) continue;
      const w = wd[r] * 0.22;
      const x = cx[r] + q.x * wd[r];
      const y = hz + r;
      c.fillStyle = "#00e5ff";
      c.shadowColor = "#00e5ff";
      c.shadowBlur = 8;
      c.fillRect(x - w / 2, y - w * 0.5, w, w * 0.5);
      c.fillStyle = "#ff2d55";
      c.fillRect(x - w / 2, y - w * 0.32, w * 0.2, w * 0.1);
      c.fillRect(x + w * 0.3, y - w * 0.32, w * 0.2, w * 0.1);
      c.shadowBlur = 0;
    }
    for (let k = 0; k < 14; k++) {
      const zw = Math.ceil(this.pos / 90) * 90 + k * 90;
      const p = 14 / (zw - this.pos);
      const r = Math.floor(p * rows);
      if (r < 2 || r > rows) continue;
      for (const sd of [-1, 1]) {
        const x = cx[r] + sd * wd[r] * 1.3;
        const hh = wd[r] * 0.55;
        c.fillStyle = "#35f0ff";
        c.fillRect(x - 1.5, hz + r - hh, 3, hh);
      }
    }
    const px = W / 2;
    const py = H * 0.9;
    if (this.inv <= 0 || Math.floor(this.pos * 0.05) % 2) {
      c.fillStyle = "#ff9bd5";
      c.shadowColor = "#ff4fd8";
      c.shadowBlur = 16;
      c.fillRect(px - 38, py - 22, 76, 26);
      c.fillStyle = "#1a0838";
      c.fillRect(px - 24, py - 36, 48, 16);
      c.fillStyle = "#ff2d55";
      c.fillRect(px - 34, py - 10, 14, 6);
      c.fillRect(px + 20, py - 10, 14, 6);
      c.shadowBlur = 0;
    }
    c.fillStyle = "rgba(255,255,255,0.9)";
    c.fillRect(W * 0.1, H - 18, W * 0.8 * Math.min(1, this.pos / this.GOAL), 4);
  }
}
