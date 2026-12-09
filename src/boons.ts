/**
 * Boons: after every crossing and every lantern you choose one of three. They last for the journey and stack, so no two
 * journeys build the same craft (the loop that keeps Hades, Vampire Survivors and Balatro fresh: a simple verb under a rising build).
 */
export interface Boon {
  id: string;
  name: string;
  text: string;
}

export const BOONS: readonly Boon[] = [
  { id: "tail", name: "Tailwind", text: "Cruise speed up 8%." },
  { id: "tank", name: "Deep Reservoir", text: "The gust meter refills 50% faster." },
  { id: "thin", name: "Featherlight", text: "Thin air begins 120 m higher." },
  { id: "hull", name: "Quick Hull", text: "The Aegis recharges 60% faster." },
  { id: "bright", name: "Bright Trade", text: "Every shine you earn counts one more." },
  { id: "warm", name: "Warm Seam", text: "Wardens lose track of you 40% faster." },
];

export const MAX_STACK = 3;

export class Boons {
  private n = new Map<string, number>();

  stack(id: string): number {
    return this.n.get(id) ?? 0;
  }

  add(id: string): void {
    if (this.stack(id) < MAX_STACK) this.n.set(id, this.stack(id) + 1);
  }

  clear(): void {
    this.n.clear();
  }

  get total(): number {
    let t = 0;
    for (const v of this.n.values()) t += v;
    return t;
  }

  /** Three different boons that can still be taken. */
  offer(rand: () => number): Boon[] {
    const pool = BOONS.filter((b) => this.stack(b.id) < MAX_STACK);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3);
  }

  readonly cruiseMul = (): number => 1 + 0.08 * this.stack("tail");
  readonly gustMul = (): number => 1 + 0.5 * this.stack("tank");
  readonly thinLift = (): number => 120 * this.stack("thin");
  readonly aegisMul = (): number => 1 / (1 + 0.6 * this.stack("hull"));
  readonly shineBonus = (): number => this.stack("bright");
  readonly coolMul = (): number => 1 + 0.4 * this.stack("warm");
}
