import type { Gig, Save } from "./save";

interface Kind {
  id: string;
  /** Builds the line shown for a target. */
  text: (t: number) => string;
  /** Targets to pick from. */
  targets: number[];
  /** Shine per unit of target. */
  worth: number;
  /** "max" keeps the best value seen; "sum" adds up. */
  mode: "max" | "sum";
}

export const KINDS: Kind[] = [
  { id: "chain", text: (t) => `Hold a chain of ${t} sparks`, targets: [6, 8, 10, 12], worth: 1, mode: "max" },
  { id: "sparks", text: (t) => `Gather ${t} sparks`, targets: [12, 20, 30], worth: 0.5, mode: "sum" },
  { id: "hush", text: (t) => (t === 1 ? "Shake the Hush" : `Shake the Hush ${t} times`), targets: [1, 2], worth: 6, mode: "sum" },
  { id: "rival", text: (t) => (t === 1 ? "Win a race against a rival" : `Win ${t} races`), targets: [1, 2], worth: 6, mode: "sum" },
  { id: "rift", text: (t) => (t === 1 ? "Step through a rift" : `Step through ${t} rifts`), targets: [1, 2, 3], worth: 3, mode: "sum" },
  { id: "signal", text: (t) => (t === 1 ? "Answer a distress signal" : `Answer ${t} signals`), targets: [1, 2], worth: 5, mode: "sum" },
  { id: "melody", text: (t) => (t === 1 ? "Play a melody run" : `Play ${t} melody runs`), targets: [1, 2], worth: 5, mode: "sum" },
  { id: "drop", text: (t) => (t === 1 ? "Catch a supply drop" : `Catch ${t} supply drops`), targets: [1, 2], worth: 4, mode: "sum" },
  { id: "fly", text: (t) => `Fly ${t} km`, targets: [3, 5, 8], worth: 1, mode: "sum" },
  { id: "low", text: (t) => `Skim low for ${t} s`, targets: [8, 12, 20], worth: 0.5, mode: "sum" },
  { id: "dim", text: (t) => (t === 1 ? "Clear a dimension" : `Clear ${t} dimensions`), targets: [1, 2], worth: 6, mode: "sum" },
  { id: "find", text: (t) => (t === 1 ? "Find a landmark" : `Find ${t} landmarks`), targets: [1, 2, 3], worth: 3, mode: "sum" },
];

const byId = new Map(KINDS.map((k) => [k.id, k]));
export const gigText = (g: Gig): string => byId.get(g.kind)?.text(g.t) ?? g.kind;

/** The gig board: three jobs at a time, refilled as you finish them. Progress comes from what you do anyway. */
export class Missions {
  constructor(
    private save: Save,
    private onDone: (g: Gig, text: string) => void,
  ) {
    this.fill();
  }

  get list(): Gig[] {
    return this.save.gigs;
  }

  text(g: Gig): string {
    return byId.get(g.kind)?.text(g.t) ?? g.kind;
  }

  private fill(): void {
    const g = this.save.gigs;
    let guard = 0;
    while (g.length < 3 && guard++ < 30) {
      const k = KINDS[Math.floor(Math.random() * KINDS.length)];
      if (g.some((x) => x.kind === k.id)) continue;
      const t = k.targets[Math.floor(Math.random() * k.targets.length)];
      g.push({ kind: k.id, t, n: 0, r: Math.max(2, Math.round(t * k.worth)) });
    }
  }

  notify(kind: string, v = 1): void {
    const k = byId.get(kind);
    if (!k) return;
    const g = this.save.gigs;
    for (let i = g.length - 1; i >= 0; i--) {
      const m = g[i];
      if (m.kind !== kind) continue;
      m.n = k.mode === "max" ? Math.max(m.n, v) : m.n + v;
      if (m.n >= m.t) {
        g.splice(i, 1);
        this.save.shine += m.r;
        this.save.done++;
        this.onDone(m, k.text(m.t));
        this.fill();
      }
    }
  }

  progress(g: Gig): string {
    return g.kind === "fly" ? `${g.n.toFixed(1)}/${g.t}` : `${Math.floor(g.n)}/${g.t}`;
  }
}
