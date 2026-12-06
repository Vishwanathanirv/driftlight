export interface DimInput {
  keys: Set<string>;
  /** Keys that went down this frame. */
  pressed: Set<string>;
  px: number;
  py: number;
  down: boolean;
  /** Taps this frame, in canvas pixels. */
  taps: { x: number; y: number }[];
}

export type Fx = (kind: string, v?: number) => void;

export interface Dim {
  id: string;
  name: string;
  genre: string;
  hint: string;
  accent: string;
  done: boolean;
  win: boolean;
  score: number;
  start(w: number, h: number, fx: Fx, seed: number): void;
  update(dt: number, i: DimInput): void;
  draw(c: CanvasRenderingContext2D, w: number, h: number): void;
  label(): string;
}

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export function glowRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, blur: number): void {
  c.save();
  c.shadowColor = col;
  c.shadowBlur = blur;
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(w, h) * 0.3);
  c.fill();
  c.restore();
}
