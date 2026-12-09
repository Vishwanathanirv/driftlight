import { clamp, hash2, lerp } from "./math";
import { PLACES, SEA, groundHeight, STILL } from "./places";

export interface Pt {
  x: number;
  y: number;
  z: number;
}

const at = (i: number, ang: number, r: number, lift: number): Pt => {
  const p = PLACES[i];
  const x = p.x + Math.cos(ang) * r;
  const z = p.z + Math.sin(ang) * r;
  return { x, y: Math.max(groundHeight(x, z), SEA) + lift, z };
};

/** The lantern of each place stands at its middle. */
export const beaconPos = (i: number): Pt => at(i, 0, 0, 0);
/** Six landmarks in every world, and a seventh that is a secret: farther out, worth shine. The Still Point keeps three. */
export const LANDMARKS = [7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 3];
export const SECRET = 6;

/** Six landmarks in a loose ring round the lantern. */
export function landmarkPos(i: number, k: number): Pt {
  const ang = (k / LANDMARKS[i]) * Math.PI * 2 + hash2(i, 5, 71) * 2;
  const r = i === STILL ? 330 + k * 110 : k === SECRET ? 860 + 130 * hash2(i, k, 97) : 600 + 400 * hash2(i, k, 73);
  return at(i, ang, r, 0);
}

export function keeperPos(i: number): Pt {
  const ang = hash2(i, 9, 79) * Math.PI * 2;
  const r = i === STILL ? 160 : 330 + 160 * hash2(i, 8, 83);
  return at(i, ang, r, 30);
}

export const GATES = 5;
/** A course of rings that curls round the place: gate 0 is the start. */
export function gatePos(i: number, k: number): Pt & { yaw: number } {
  const base = hash2(i, 3, 89) * Math.PI * 2;
  const t = base + k * 0.46;
  const r = 760 + 160 * Math.sin(k * 0.9 + i);
  const a = at(i, t, r, 0);
  const lift = 52 + 22 * Math.sin(k * 1.3 + i * 2);
  const nx = Math.cos(t + 0.46) * r;
  const nz = Math.sin(t + 0.46) * r;
  const px = Math.cos(t) * r;
  const pz = Math.sin(t) * r;
  const yaw = Math.atan2(nx - px, nz - pz);
  return { x: a.x, y: Math.max(a.y, SEA + 20) + lift, z: a.z, yaw };
}

export const CELL = 300;
export interface Spark {
  id: number;
  x: number;
  y: number;
  z: number;
  place: number;
}

/** Spark trails: each map cell may hold an arc of them, set above the ground. Stable ids so collected ones stay collected. */
export function sparksInCell(cx: number, cz: number, placeAt: (x: number, z: number) => number): Spark[] {
  const r = hash2(cx, cz, 97);
  if (r > 0.5) return [];
  const out: Spark[] = [];
  const n = 6 + Math.floor(hash2(cx, cz, 101) * 5);
  const a0 = hash2(cx, cz, 103) * Math.PI * 2;
  const bend = (hash2(cx, cz, 107) - 0.5) * 0.7;
  const x0 = (cx + 0.2 + hash2(cx, cz, 109) * 0.6) * CELL;
  const z0 = (cz + 0.2 + hash2(cx, cz, 113) * 0.6) * CELL;
  const cy = 18 + hash2(cx, cz, 127) * 40;
  for (let k = 0; k < n; k++) {
    const a = a0 + k * bend * 0.4;
    const x = x0 + Math.cos(a0) * k * 17 + Math.cos(a) * 0;
    const z = z0 + Math.sin(a0) * k * 17;
    const g = Math.max(groundHeight(x, z), SEA);
    const y = g + cy + Math.sin(k * 0.8) * 9;
    out.push({ id: (cx * 73856093) ^ (cz * 19349663) ^ (k * 83492791), x, y: clamp(y, 6, 640), z, place: placeAt(x, z) });
  }
  return out;
}

export const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
