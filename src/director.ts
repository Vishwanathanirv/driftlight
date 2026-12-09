import { mulberry32 } from "./math";
import { PLACE_COUNT, type Style } from "./places";
import { CAMERAS, type CamMode } from "./craft";

/** An art treatment laid over the place's own look: each world gets a different one on every journey. */
export interface Lens {
  id: string;
  name: string;
  /** How far the lens pulls the picture toward its values. */
  mix: number;
  set: Partial<Omit<Style, "tint">>;
  tint?: [number, number, number];
  /** Pulse the picture on the beat. */
  beat?: boolean;
}

export const LENSES: Lens[] = [
  { id: "fable", name: "Fable", mix: 0.7, set: { bloom: 0.75, contrast: 0.9, sat: 1.12, outline: 0, grain: 0.02, vignette: 0.12, levels: 0, hatch: 0 }, tint: [1.06, 1, 0.92] },
  { id: "cel", name: "Cel", mix: 0.8, set: { levels: 5, outline: 1, sat: 1.3, bloom: 0.2, grain: 0, hatch: 0 } },
  { id: "idol", name: "Idol", mix: 0.65, set: { chroma: 0.55, bloom: 0.9, sat: 1.35, contrast: 1.08, vignette: 0.1 }, tint: [1.12, 0.9, 1.2], beat: true },
  { id: "noir", name: "Noir", mix: 0.85, set: { sat: 0.08, contrast: 1.12, grain: 0.1, hatch: 0.25, vignette: 0.45, bloom: 0.2 }, tint: [1, 1, 1.04] },
  { id: "vhs", name: "Tape", mix: 0.75, set: { scan: 0.6, chroma: 0.5, glitch: 0.12, grain: 0.1, sat: 1.15, bloom: 0.4 }, tint: [1.05, 1, 1.08] },
  { id: "wash", name: "Wash", mix: 0.8, set: { boil: 0.6, levels: 9, sat: 0.9, grain: 0.05, outline: 0.3 }, tint: [1.04, 1.02, 0.98] },
  { id: "pixel", name: "Pixel", mix: 0.9, set: { pixel: 3, levels: 7, sat: 1.2, outline: 0, hatch: 0 } },
  { id: "halftone", name: "Print", mix: 0.8, set: { hatch: 0.9, levels: 4, sat: 1.1, outline: 0.7, grain: 0.04 } },
  { id: "imax", name: "Large Format", mix: 0.55, set: { bloom: 0.38, contrast: 1.1, grain: 0.05, vignette: 0.22, sat: 1.05 } },
  { id: "sumi", name: "Sumi", mix: 0.8, set: { sat: 0.3, contrast: 1.15, hatch: 0.5, outline: 0.8, levels: 5, grain: 0.05 }, tint: [1.02, 1, 0.97] },
  { id: "vapor", name: "Vapor", mix: 0.7, set: { bloom: 0.7, sat: 1.4, scan: 0.2, chroma: 0.25, contrast: 1.05 }, tint: [1.15, 0.88, 1.12] },
  { id: "stylepbr", name: "Stylized PBR", mix: 0.8, set: { levels: 7, outline: 0.75, bloom: 0.55, contrast: 1.12, sat: 1.25, vignette: 0.2, grain: 0, hatch: 0 }, tint: [1.02, 1, 0.98] },
  { id: "cinema", name: "Cinematic", mix: 0.6, set: { bloom: 0.6, contrast: 1.15, sat: 1.05, vignette: 0.3, grain: 0.05 }, tint: [1.03, 1, 0.96] },
  { id: "glass", name: "Stained Glass", mix: 0.85, set: { levels: 4, outline: 1, sat: 1.6, bloom: 0.8, contrast: 1.15, hatch: 0 }, tint: [1, 1, 1.05] },
  { id: "lowpoly", name: "Low-Poly", mix: 0.8, set: { levels: 6, outline: 0.3, sat: 1.15, contrast: 1.05, grain: 0 } },
  { id: "water", name: "Watercolour", mix: 0.8, set: { boil: 0.6, levels: 10, sat: 0.9, grain: 0.07, outline: 0.25, bloom: 0.3 }, tint: [1.03, 1.02, 0.98] },
  { id: "hd2d", name: "HD-2D", mix: 0.7, set: { bloom: 0.7, sat: 1.3, contrast: 1.1, vignette: 0.3, outline: 0.2 } },
  { id: "nextgen", name: "Next-Gen", mix: 0.6, set: { bloom: 0.5, contrast: 1.2, sat: 1.1, vignette: 0.25, grain: 0.03, chroma: 0.15 } },
  { id: "indie", name: "Painted Indie", mix: 0.8, set: { boil: 0.4, levels: 8, sat: 1.1, grain: 0.06, outline: 0.4 } },
  { id: "voxel", name: "Voxel World", mix: 0.9, set: { pixel: 5, levels: 8, sat: 1.25, outline: 0 } },
  { id: "vector", name: "Arcade Vector", mix: 0.85, set: { levels: 2, outline: 1, sat: 1.6, bloom: 0.9, contrast: 1.3, scan: 0.2 }, tint: [0.9, 1.05, 1.1] },
  { id: "bit8", name: "8-Bit Console", mix: 0.9, set: { pixel: 5, levels: 4, sat: 1.3, contrast: 1.1 } },
  { id: "ps1", name: "90s Low-Poly", mix: 0.85, set: { pixel: 2, levels: 6, sat: 1.1, grain: 0.05, contrast: 1.05 } },
  { id: "lcd", name: "Green LCD", mix: 0.85, set: { pixel: 3, levels: 4, sat: 0.15, contrast: 1.1, scan: 0.25 }, tint: [0.75, 1.15, 0.7] },
  { id: "clay", name: "Claymation", mix: 0.8, set: { boil: 0.5, levels: 9, sat: 1.2, outline: 0.15, grain: 0.04 } },
  { id: "anime", name: "Anime", mix: 0.85, set: { levels: 6, outline: 0.8, sat: 1.35, bloom: 0.6, contrast: 1.1 } },
  { id: "flat", name: "Flat Vector", mix: 0.85, set: { levels: 4, outline: 0, sat: 1.3, contrast: 1.1, grain: 0, bloom: 0.1 } },
  { id: "bricks", name: "Toy Bricks", mix: 0.9, set: { pixel: 6, levels: 5, sat: 1.5, outline: 0.3, contrast: 1.1 } },
  { id: "pencil", name: "Pencil Sketch", mix: 0.9, set: { hatch: 1, levels: 3, sat: 0.1, outline: 0.9, grain: 0.08, contrast: 1.1 } },
  { id: "cartoon", name: "Flat Cartoon", mix: 0.85, set: { levels: 5, outline: 1, sat: 1.2, grain: 0 } },
  { id: "drive", name: "Night Drive", mix: 0.75, set: { bloom: 1, sat: 1.35, contrast: 1.1, chroma: 0.2, vignette: 0.3 }, tint: [1.1, 0.9, 1.15], beat: true },
  { id: "dash", name: "Data Dashboard", mix: 0.85, set: { levels: 3, outline: 0.6, sat: 0.4, contrast: 1.2, scan: 0.15 }, tint: [0.9, 1, 1.15] },
  { id: "map", name: "Painted Map", mix: 0.8, set: { levels: 6, hatch: 0.25, sat: 0.8, outline: 0.5, boil: 0.2 }, tint: [1.05, 1, 0.9] },
  { id: "diorama", name: "Diorama", mix: 0.7, set: { bloom: 0.4, sat: 1.2, contrast: 1.1, levels: 7, outline: 0.3 } },
];

/** The cameras the director cuts between, chosen per world and per journey. */
export const CUTS: CamMode[] = CAMERAS.filter((c) => c !== "top" && c !== "cockpit");

export interface Variant {
  lens: number;
  cuts: CamMode[];
  livery: string;
}

const LIVERIES = ["#ffd9a0", "#9be7ff", "#ff9bd5", "#b5ffb0", "#c9b5ff", "#ffb48a"];

/** Everything random about a journey, from one seed. */
export function variantsFor(seed: number): Variant[] {
  const r = mulberry32(seed || 1);
  const out: Variant[] = [];
  // The first world of every journey wears the house style: stylized PBR with cel-shaded bands. The rest are drawn at random.
  const house = LENSES.findIndex((l) => l.id === "stylepbr");
  const pool = LENSES.map((_, i) => i).filter((i) => i !== house);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  for (let i = 0; i < PLACE_COUNT; i++) {
    const cuts = [...CUTS].sort(() => r() - 0.5).slice(0, 5);
    out.push({ lens: i === 0 ? house : pool[(i - 1) % pool.length], cuts, livery: LIVERIES[Math.floor(r() * LIVERIES.length)] });
  }
  return out;
}

/** Lays a lens over the blended style, in place. `pulse` is 0..1 on the beat. */
export function applyLens(s: Style, lens: Lens, k: number, pulse: number): void {
  const m = lens.mix * k;
  const set = lens.set as Record<string, number>;
  const style = s as unknown as Record<string, number>;
  for (const key in set) style[key] = style[key] * (1 - m) + set[key] * m;
  if (lens.tint) for (let i = 0; i < 3; i++) s.tint[i] = s.tint[i] * (1 - m) + lens.tint[i] * m;
  if (lens.beat) s.bloom += pulse * 0.35 * m;
  // Every style stays sharp and readable: no heavy wobble, noise, tear or colour fringe, and no pixels bigger than four.
  s.boil = Math.min(s.boil, 0.3);
  s.grain = Math.min(s.grain, 0.06);
  s.glitch = Math.min(s.glitch, 0.06);
  s.chroma = Math.min(s.chroma, 0.25);
  s.pixel = Math.min(s.pixel, 4);
}

/** A shot count worth naming: lenses × cameras × forms × interruptions × gigs. */
export const COMBINATIONS = LENSES.length * CAMERAS.length * 7 * 7 * 11;
