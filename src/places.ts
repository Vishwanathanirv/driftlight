import { clamp, fbm, hash2, ridge, smooth } from "./math";

/** How the picture is treated in a place: the post pass blends these by how much of the place you are in. */
export interface Style {
  /** Pixel block size in screen pixels (1 = none). */
  pixel: number;
  /** Colour levels per channel (0 = none). */
  levels: number;
  outline: number;
  hatch: number;
  chroma: number;
  bloom: number;
  grain: number;
  glitch: number;
  scan: number;
  /** Hand-drawn boil: the picture wobbles at a few frames a second. */
  boil: number;
  sat: number;
  contrast: number;
  tint: [number, number, number];
  vignette: number;
}

export type Motion = "stop" | "sway" | "tick" | "wobble" | "glitch" | "breathe" | "still";

export interface Place {
  id: string;
  name: string;
  /** One line shown when you arrive. */
  line: string;
  x: number;
  z: number;
  /** Sky: top, middle, horizon. */
  sky: [number, number, number];
  fog: number;
  fogFar: number;
  /** Ground colours: low, high, steep. */
  ground: [number, number, number];
  sun: number;
  sunPower: number;
  hemiSky: number;
  hemiGround: number;
  accent: string;
  style: Style;
  motion: Motion;
  /** How the air behaves: gravity share, gusting. */
  air: { pull: number; gust: number };
  /** Music: root note (Hz), scale in semitones, oscillator shape. */
  music: { root: number; scale: number[]; wave: OscillatorType };
  /** Frames per second of the place's own animation (0 = smooth). */
  fps: number;
}

const RING = 4300;
const WORLD_COUNT = 12;
const at = (i: number): [number, number] => {
  const a = (i * Math.PI * 2) / WORLD_COUNT - Math.PI / 2;
  return [Math.cos(a) * RING, Math.sin(a) * RING];
};

const base: Style = { pixel: 1, levels: 0, outline: 0, hatch: 0, chroma: 0, bloom: 0.25, grain: 0.03, glitch: 0, scan: 0, boil: 0, sat: 1, contrast: 1, tint: [1, 1, 1], vignette: 0.25 };
const st = (o: Partial<Style>): Style => ({ ...base, ...o });

export const PLACES: readonly Place[] = [
  {
    id: "paper",
    name: "The Paper Shallows",
    line: "Everything here was folded by someone patient.",
    x: at(0)[0],
    z: at(0)[1],
    sky: [0xcfd8e8, 0xf0e4cf, 0xfff3d8],
    fog: 0xf3e8d2,
    fogFar: 1500,
    ground: [0xd7c8a2, 0xeee5cc, 0xb39d72],
    sun: 0xfff1d0,
    sunPower: 2.3,
    hemiSky: 0xf5ecdc,
    hemiGround: 0xb9a98c,
    accent: "#e2553d",
    style: st({ levels: 6, outline: 0.9, grain: 0.09, boil: 1, sat: 0.92, contrast: 1.05, tint: [1.04, 1.0, 0.94], bloom: 0.12 }),
    motion: "stop",
    air: { pull: 1, gust: 0.2 },
    music: { root: 196, scale: [0, 2, 4, 7, 9], wave: "triangle" },
    fps: 8,
  },
  {
    id: "marsh",
    name: "The Lantern Marsh",
    line: "The dark here is warm, and it hums.",
    x: at(1)[0],
    z: at(1)[1],
    sky: [0x123a5a, 0x1f6a72, 0x58c4a0],
    fog: 0x2f7a72,
    fogFar: 1400,
    ground: [0x2f8a6a, 0x5fba84, 0x246a54],
    sun: 0x9fe0c0,
    sunPower: 1.9,
    hemiSky: 0x7ad0b8,
    hemiGround: 0x2a5a52,
    accent: "#7dffc2",
    style: st({ bloom: 1.25, grain: 0.07, sat: 1.25, contrast: 0.92, tint: [0.92, 1.05, 1.02], vignette: 0.45 }),
    motion: "wobble",
    air: { pull: 0.7, gust: 0.1 },
    music: { root: 98, scale: [0, 2, 4, 6, 7, 11], wave: "sine" },
    fps: 0,
  },
  {
    id: "glass",
    name: "The Glass Orchard",
    line: "Everything blooms once and keeps it forever.",
    x: at(2)[0],
    z: at(2)[1],
    sky: [0x1a1b4a, 0x6a5cc0, 0xf0b8e0],
    fog: 0x8f7ad0,
    fogFar: 1700,
    ground: [0x5a4fa8, 0xc6b8ff, 0x3a2f78],
    sun: 0xffe0f4,
    sunPower: 2.6,
    hemiSky: 0xb9a8ff,
    hemiGround: 0x4a3a90,
    accent: "#ffb6f0",
    style: st({ chroma: 1, bloom: 0.9, sat: 1.2, contrast: 1.08, grain: 0.015, tint: [1.0, 0.97, 1.08] }),
    motion: "breathe",
    air: { pull: 0.9, gust: 0.5 },
    music: { root: 220, scale: [0, 4, 7, 11, 14], wave: "sine" },
    fps: 0,
  },
  {
    id: "salt",
    name: "The Salt Library",
    line: "Every book is true on exactly one page.",
    x: at(3)[0],
    z: at(3)[1],
    sky: [0x2b2a30, 0xb09a78, 0xf0dfba],
    fog: 0xcdb892,
    fogFar: 1300,
    ground: [0xd0c09c, 0xeadfc2, 0x8a7656],
    sun: 0xffd9a0,
    sunPower: 2.4,
    hemiSky: 0xe0cfa8,
    hemiGround: 0x6a5a40,
    accent: "#f0c674",
    style: st({ hatch: 1, grain: 0.05, sat: 0.55, contrast: 1.18, tint: [1.06, 0.99, 0.86], vignette: 0.5, bloom: 0.1 }),
    motion: "sway",
    air: { pull: 1.05, gust: 0.15 },
    music: { root: 146.8, scale: [0, 2, 3, 5, 7, 9, 10], wave: "sawtooth" },
    fps: 0,
  },
  {
    id: "clock",
    name: "The Clockwork Reach",
    line: "Time is made here and shipped out.",
    x: at(4)[0],
    z: at(4)[1],
    sky: [0x2a1a10, 0x8a5a2a, 0xe8b868],
    fog: 0x9a6a38,
    fogFar: 1400,
    ground: [0x6a4a2a, 0xb98a48, 0x3a2a18],
    sun: 0xffc880,
    sunPower: 2.2,
    hemiSky: 0xd9a868,
    hemiGround: 0x3a2814,
    accent: "#ffcf5a",
    style: st({ pixel: 3, levels: 5, outline: 0.5, grain: 0.02, sat: 0.9, contrast: 1.15, tint: [1.08, 0.98, 0.82], bloom: 0.25 }),
    motion: "tick",
    air: { pull: 1.15, gust: 0.35 },
    music: { root: 130.8, scale: [0, 3, 5, 7, 10], wave: "square" },
    fps: 12,
  },
  {
    id: "neon",
    name: "The Neon Rain",
    line: "It has been raining since someone said later.",
    x: at(5)[0],
    z: at(5)[1],
    sky: [0x1a0e48, 0x5a2aa0, 0xe05cc0],
    fog: 0x46247a,
    fogFar: 1500,
    ground: [0x3a2478, 0x6a46b8, 0x2a1a5a],
    sun: 0xff5fd0,
    sunPower: 2.1,
    hemiSky: 0xa87af0,
    hemiGround: 0x3a2272,
    accent: "#35f0ff",
    style: st({ chroma: 0.8, bloom: 1.5, scan: 1, glitch: 1, sat: 1.35, contrast: 1.2, grain: 0.05, tint: [1.02, 0.96, 1.12], vignette: 0.55 }),
    motion: "glitch",
    air: { pull: 1.2, gust: 0.7 },
    music: { root: 110, scale: [0, 3, 7, 10, 14], wave: "sawtooth" },
    fps: 24,
  },
  {
    id: "orbit",
    name: "The Slow Orbit",
    line: "Gravity left. The lantern stayed.",
    x: at(6)[0],
    z: at(6)[1],
    sky: [0x0a1238, 0x1c3080, 0x5878d8],
    fog: 0x20367a,
    fogFar: 2600,
    ground: [0x4a4f6e, 0xa0a6c4, 0x34384e],
    sun: 0xe8f0ff,
    sunPower: 3.4,
    hemiSky: 0x6a7ac8,
    hemiGround: 0x2a2e4c,
    accent: "#ffc477",
    style: st({ bloom: 0.5, contrast: 1.32, grain: 0.09, sat: 0.85, tint: [0.96, 1.0, 1.1], vignette: 0.5, chroma: 0.12 }),
    motion: "breathe",
    air: { pull: 0.32, gust: 0 },
    music: { root: 55, scale: [0, 7, 12, 14, 19], wave: "sine" },
    fps: 0,
  },
  {
    id: "ember",
    name: "The Ember Spine",
    line: "Something very large is breathing under the mountain.",
    x: at(7)[0],
    z: at(7)[1],
    sky: [0x4a1410, 0xa03a18, 0xffa850],
    fog: 0x8a3616,
    fogFar: 1500,
    ground: [0x4a2a22, 0xa66040, 0x32201a],
    sun: 0xffa860,
    sunPower: 2.5,
    hemiSky: 0xff7a40,
    hemiGround: 0x5a2a1a,
    accent: "#ff7a2e",
    style: st({ bloom: 0.7, contrast: 1.2, grain: 0.06, sat: 1.2, tint: [1.12, 0.92, 0.8], vignette: 0.42, outline: 0.15 }),
    motion: "breathe",
    air: { pull: 1.0, gust: 0.55 },
    music: { root: 73.4, scale: [0, 1, 4, 7, 8], wave: "sawtooth" },
    fps: 0,
  },
  {
    id: "ink",
    name: "The Ink Gardens",
    line: "Every hill was drawn once and never corrected.",
    x: at(8)[0],
    z: at(8)[1],
    sky: [0xdcd8d0, 0xf2eee6, 0xfffaf0],
    fog: 0xf0eadf,
    fogFar: 1500,
    ground: [0xe2dccb, 0xfbf7ee, 0xb5ac9a],
    sun: 0xfff2e0,
    sunPower: 2.4,
    hemiSky: 0xfffaf0,
    hemiGround: 0xb9b0a0,
    accent: "#ff3b30",
    style: st({ levels: 4, outline: 1, hatch: 0.55, sat: 0.3, contrast: 1.2, grain: 0.06, boil: 1, tint: [1.02, 1, 0.98], bloom: 0.1 }),
    motion: "stop",
    air: { pull: 1, gust: 0.15 },
    music: { root: 164.8, scale: [0, 3, 5, 7, 10], wave: "triangle" },
    fps: 8,
  },
  {
    id: "aurora",
    name: "The Aurora Reach",
    line: "The sky is the only thing here that moves on purpose.",
    x: at(9)[0],
    z: at(9)[1],
    sky: [0x12306a, 0x2f74bc, 0xaaf2e2],
    fog: 0x6ea8c8,
    fogFar: 1800,
    ground: [0xc7e2f2, 0xf4fbff, 0x86aac4],
    sun: 0xc8ffe8,
    sunPower: 2.2,
    hemiSky: 0xbfe8ff,
    hemiGround: 0x6a8aa8,
    accent: "#5cffc8",
    style: st({ bloom: 0.9, sat: 1.3, contrast: 1.05, tint: [0.96, 1.05, 1.08], vignette: 0.2 }),
    motion: "breathe",
    air: { pull: 0.9, gust: 0.3 },
    music: { root: 130.8, scale: [0, 2, 4, 7, 9, 11], wave: "sine" },
    fps: 0,
  },
  {
    id: "mirror",
    name: "The Mirror Dunes",
    line: "Two suns, and neither will say which one is real.",
    x: at(10)[0],
    z: at(10)[1],
    sky: [0x2a68b0, 0x5f98d4, 0xc8dcf0],
    fog: 0x9cb4d4,
    fogFar: 2600,
    ground: [0x8a9ab2, 0xc0cce0, 0x58687e],
    sun: 0xfff6e8,
    sunPower: 2.0,
    hemiSky: 0xc8d8f0,
    hemiGround: 0x5a6880,
    accent: "#8fd0ff",
    style: st({ bloom: 0.4, sat: 1.0, contrast: 1.1, tint: [1, 1.02, 1.06], vignette: 0.15 }),
    motion: "sway",
    air: { pull: 1.0, gust: 0.35 },
    music: { root: 146.8, scale: [0, 2, 3, 7, 9], wave: "triangle" },
    fps: 0,
  },
  {
    id: "market",
    name: "The Sky Market",
    line: "Everything is for sale, and nothing is on the ground.",
    x: at(11)[0],
    z: at(11)[1],
    sky: [0xb83e26, 0xe87a44, 0xffbc7c],
    fog: 0xd89868,
    fogFar: 2300,
    ground: [0xa06436, 0xd29c58, 0x66401f],
    sun: 0xffe0a8,
    sunPower: 2.0,
    hemiSky: 0xf0d0a8,
    hemiGround: 0x7a4c2c,
    accent: "#ffb347",
    style: st({ bloom: 0.45, sat: 1.25, contrast: 1.05, tint: [1.06, 1, 0.94], vignette: 0.2 }),
    motion: "sway",
    air: { pull: 0.95, gust: 0.25 },
    music: { root: 174.6, scale: [0, 2, 4, 7, 9], wave: "triangle" },
    fps: 0,
  },
  {
    id: "still",
    name: "The Still Point",
    line: "Where the weather stops to think.",
    x: 0,
    z: 0,
    sky: [0x28303e, 0x5a6a82, 0xbcc8da],
    fog: 0x6a7280,
    fogFar: 2000,
    ground: [0x5a6272, 0xe6eaf0, 0x3a4252],
    sun: 0xffffff,
    sunPower: 2.0,
    hemiSky: 0x9aa4b4,
    hemiGround: 0x4a5262,
    accent: "#ffffff",
    style: st({ levels: 4, outline: 0.7, grain: 0.0, sat: 0.0, contrast: 1.12, bloom: 0.4, vignette: 0.7 }),
    motion: "still",
    air: { pull: 0.8, gust: 0 },
    music: { root: 82.4, scale: [0, 7, 12, 19], wave: "sine" },
    fps: 0,
  },
];

export const PLACE_COUNT = PLACES.length;
/** The Still Point is always last: the centre every other world ring around. */
export const STILL = PLACES.length - 1;
export const WORLD_R = 6400;
const SOFT = 380;

/** How much of each place a point belongs to: they sum to one and melt across about a kilometre. */
export function weights(x: number, z: number, out: number[] = new Array(PLACE_COUNT).fill(0)): number[] {
  let dmin = Infinity;
  for (let i = 0; i < PLACE_COUNT; i++) {
    const p = PLACES[i];
    // The Still Point is a smaller island of its own.
    const d = Math.hypot(x - p.x, z - p.z) * (i === STILL ? 1.18 : 1);
    out[i] = d;
    if (d < dmin) dmin = d;
  }
  let sum = 0;
  for (let i = 0; i < PLACE_COUNT; i++) {
    out[i] = Math.exp(-(out[i] - dmin) / SOFT);
    sum += out[i];
  }
  for (let i = 0; i < PLACE_COUNT; i++) out[i] /= sum;
  return out;
}

export function dominant(w: readonly number[]): number {
  let b = 0;
  for (let i = 1; i < w.length; i++) if (w[i] > w[b]) b = i;
  return b;
}

const terrace = (n: number, steps: number, round: number): number => {
  const t = n * steps;
  const s = Math.floor(t);
  return s + smooth((t - s - (1 - round) / 2) / round);
};

/** The height of one place's own ground. */
/** Every journey has its own land: the same worlds, laid out differently, from one seed. */
export const worldSeed = { ox: 0, oz: 0, salt: 0 };
export function setWorldSeed(seed: number): void {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  const next = (): number => {
    a = (Math.imul(a ^ (a >>> 15), 2246822507) + 0x6d2b79f5) >>> 0;
    return a / 4294967296;
  };
  worldSeed.ox = Math.floor(next() * 60000) - 30000;
  worldSeed.oz = Math.floor(next() * 60000) - 30000;
  worldSeed.salt = Math.floor(next() * 90000) + 1;
}

export function placeHeight(i: number, x: number, z: number): number {
  return placeHeightRaw(i, x + worldSeed.ox, z + worldSeed.oz);
}

function placeHeightRaw(i: number, x: number, z: number): number {
  switch (i) {
    case 0:
      return terrace(fbm(x / 650, z / 650, 4, 3), 7, 0.45) * 9.5 - 15;
    case 1: {
      const pools = fbm(x / 430 + 9, z / 430, 3, 5);
      return 6 + 20 * fbm(x / 260, z / 260, 4, 7) - (pools < 0.44 ? (0.44 - pools) * 95 : 0);
    }
    case 2: {
      const r = ridge(x / 620, z / 620, 4, 11);
      return 8 + 170 * Math.pow(r, 2.2) + 12 * fbm(x / 140, z / 140, 3, 13);
    }
    case 3:
      return 7 + 9 * fbm(x / 340, z / 340, 3, 19) + 3 * fbm(x / 60, z / 60, 2, 23);
    case 4:
      return 6 + terrace(fbm(x / 520, z / 520, 4, 29), 5, 0.3) * 24;
    case 5: {
      const bx = Math.floor(x / 220);
      const bz = Math.floor(z / 220);
      const dx = Math.abs(((x % 220) + 220) % 220 - 110);
      const dz = Math.abs(((z % 220) + 220) % 220 - 110);
      const edge = Math.min(110 - dx, 110 - dz);
      const canal = 1 - smooth(edge / 22);
      return 15 + 9 * hash2(bx, bz, 31) - 26 * canal;
    }
    case 6: {
      // Regolith plains pocked with craters.
      const cs = 520;
      const cx = Math.floor(x / cs);
      const cz = Math.floor(z / cs);
      let h = 34 + 16 * fbm(x / 800, z / 800, 4, 41);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const ix = cx + dx;
          const iz = cz + dz;
          const px = (ix + 0.2 + 0.6 * hash2(ix, iz, 43)) * cs;
          const pz = (iz + 0.2 + 0.6 * hash2(ix, iz, 45)) * cs;
          const rad = 90 + 110 * hash2(ix, iz, 47);
          const t = Math.hypot(x - px, z - pz) / rad;
          if (t < 1) h -= 28 * (1 - t * t);
          else if (t < 1.25) h += 7 * (1 - smooth((t - 1) / 0.25));
        }
      }
      return h;
    }
    case 7: {
      // A dragon's spine: a hard ridge, lava lakes in the valleys.
      const r = ridge(x / 540, z / 540, 4, 53);
      const lava = fbm(x / 380 + 17, z / 380, 3, 59);
      return 14 + 215 * Math.pow(r, 1.9) + 14 * fbm(x / 130, z / 130, 3, 61) - (lava < 0.4 ? (0.4 - lava) * 130 : 0);
    }
    case 8:
      return 10 + 70 * Math.pow(ridge(x / 520, z / 520, 4, 71), 1.8) + 9 * fbm(x / 150, z / 150, 3, 73);
    case 9:
      return 12 + 96 * Math.pow(ridge(x / 720, z / 720, 4, 77), 2.1) + 11 * fbm(x / 190, z / 190, 3, 79);
    case 10:
      return 18 + 64 * Math.pow(ridge(x / 380, z / 380, 3, 83), 1.4) + 6 * fbm(x / 110, z / 110, 3, 85);
    case 11:
      return 24 + 120 * Math.pow(ridge(x / 600, z / 600, 4, 89), 2.4) + 12 * fbm(x / 160, z / 160, 3, 91);
    default: {
      const r = Math.hypot(x, z);
      return 4 + 78 * Math.exp(-Math.pow(r / 640, 2)) + 3 * fbm(x / 120, z / 120, 2, 37);
    }
  }
}

const W = new Array(PLACE_COUNT).fill(0);
/** Ground height at a point, melting between places. Not safe to call re-entrantly with W. */
export function groundHeight(x: number, z: number): number {
  weights(x, z, W);
  let h = 0;
  for (let i = 0; i < PLACE_COUNT; i++) if (W[i] > 0.004) h += W[i] * placeHeight(i, x, z);
  // Past the edge of the world the land sinks into the sea.
  const r = Math.hypot(x, z);
  if (r > WORLD_R - 500) h -= (clamp((r - (WORLD_R - 500)) / 600, 0, 1)) * 60;
  return h;
}

export const SEA = 0;
export const clampWorld = (v: number): number => clamp(v, -WORLD_R, WORLD_R);
