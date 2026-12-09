import * as THREE from "three";

const ease = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/**
 * The crossing between worlds as a transition, not an animation laid over the game: the live picture itself twists
 * into the gate and washes to the destination's colour, the world changes under the wash, and the picture untwists
 * into the new place. The craft keeps flying throughout. The post pass reads `swirl` and `washK`.
 */
export class Warp {
  /** 0 = untouched, 1 = fully twisted. */
  swirl = 0;
  /** How much the destination colour covers the picture. */
  washK = 0;
  readonly wash = new THREE.Color(1, 1, 1);
  private live = false;
  private mid: (() => void) | null = null;
  private fired = false;
  private t = 0;
  private static readonly IN = 1.25;
  private static readonly HOLD = 0.14;
  private static readonly OUT = 1.15;

  constructor(private fx: (kind: string, v?: number) => void) {}

  get active(): boolean {
    return this.live;
  }

  /** Cross over. `mid` runs while the picture is fully washed. */
  travel(tint: string, mid: () => void): void {
    this.wash.set(tint).lerp(new THREE.Color(1, 1, 1), 0.25);
    this.mid = mid;
    this.fired = false;
    this.live = true;
    this.t = 0;
    this.fx("warp", 0);
  }

  frame(dt: number): void {
    if (!this.live) return;
    this.t += dt;
    const { IN, HOLD, OUT } = Warp;
    if (this.t < IN) {
      const k = this.t / IN;
      this.swirl = ease(k);
      this.washK = ease((k - 0.62) / 0.38);
      return;
    }
    if (!this.fired) {
      this.fired = true;
      this.swirl = 1;
      this.washK = 1;
      this.mid?.();
      this.mid = null;
    }
    if (this.t < IN + HOLD) return;
    const u = (this.t - IN - HOLD) / OUT;
    this.swirl = 1 - ease(u);
    this.washK = 1 - ease(u * 1.8);
    if (u >= 1) {
      this.live = false;
      this.swirl = 0;
      this.washK = 0;
    }
  }
}
