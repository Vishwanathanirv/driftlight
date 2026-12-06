import type { Save } from "./save";

export interface Upgrade {
  id: string;
  name: string;
  text: string;
  cost: number[];
  /** What each level means, level 0 first. */
  note: string[];
}

/** What shine buys. Every level is permanent. */
export const UPGRADES: Upgrade[] = [
  { id: "aegis", name: "Aegis", text: "Takes one lethal hit.", cost: [0, 60, 120], note: ["none", "recharge 75 s", "recharge 50 s", "recharge 30 s"] },
  { id: "rewind", name: "Quick Rewind", text: "Rewind recharges faster.", cost: [35, 80, 150], note: ["40 s", "30 s", "22 s", "15 s"] },
  { id: "depth", name: "Deep Rewind", text: "Rewind reaches further back.", cost: [60, 130], note: ["3 s", "4 s", "5 s"] },
  { id: "gust", name: "Gust Tank", text: "The gust meter refills faster.", cost: [30, 70, 130], note: ["x1", "x1.7", "x2.4", "x3.1"] },
  { id: "cool", name: "Cool Head", text: "Wardens lose you sooner and smashing costs less heat.", cost: [40, 90, 160], note: ["x1", "x1.6", "x2.2", "x2.8"] },
  { id: "cut", name: "Courier's Cut", text: "More shine from every job.", cost: [50, 110, 190], note: ["+0%", "+20%", "+40%", "+60%"] },
];

export const level = (s: Save, id: string): number => s.up[id] ?? 0;
export const aegisRecharge = (lvl: number): number => [Infinity, 75, 50, 30][lvl] ?? Infinity;
export const rewindRecharge = (lvl: number): number => [40, 30, 22, 15][lvl] ?? 40;
export const rewindSeconds = (lvl: number): number => 3 + lvl;
export const gustRate = (lvl: number): number => 1 + 0.7 * lvl;
export const coolRate = (lvl: number): number => 1 + 0.6 * lvl;
export const cutRate = (lvl: number): number => 1 + 0.2 * lvl;

/** The price of the next level, or null at the top. */
export function price(s: Save, id: string): number | null {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return null;
  const l = level(s, id);
  return l >= u.cost.length ? null : u.cost[l];
}

export function buy(s: Save, id: string): boolean {
  const p = price(s, id);
  if (p === null || s.shine < p) return false;
  s.shine -= p;
  s.up[id] = level(s, id) + 1;
  return true;
}
