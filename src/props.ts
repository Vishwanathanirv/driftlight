import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PLACES, PLACE_COUNT, SEA, STILL, groundHeight, weights, worldSeed } from "./places";
import { hash2, lerp } from "./math";

type MotionKind = "stop" | "sway" | "tick" | "wobble" | "glitch" | "breathe" | "still" | "piston";

const GLSL: Record<MotionKind, string> = {
  still: "",
  stop: `float st = floor(uTime*uFps)/uFps; transformed.x += sin(st*3.0+ph)*0.07*hh + (h1(floor(uTime*uFps)+ph)-0.5)*0.05*hh; transformed.z += cos(st*2.3+ph)*0.06*hh; transformed.y += (h1(floor(uTime*uFps)*1.3+ph)-0.5)*0.02;`,
  sway: `transformed.x += sin(uTime*0.8+ph)*0.05*hh*hh; transformed.z += cos(uTime*0.6+ph)*0.03*hh*hh;`,
  tick: `float tt = uTime*0.7+ph; float tf = fract(tt); float ang = (floor(tt) + smoothstep(0.0,0.18,tf) + 0.06*sin(tf*40.0)*(1.0-smoothstep(0.0,0.3,tf)))*0.5236; float tc = cos(ang), ts = sin(ang); transformed.xz = mat2(tc,-ts,ts,tc)*transformed.xz;`,
  piston: `float pf = fract(uTime*0.5+ph); transformed.y += (smoothstep(0.0,0.12,pf) - smoothstep(0.5,0.62,pf)) * 0.16;`,
  wobble: `float jw = sin(uTime*2.2+ph); transformed.y *= 1.0+0.10*jw; transformed.xz *= 1.0-0.06*jw; transformed.x += sin(uTime*1.3+ph+hh*3.0)*0.06*hh; transformed.z += cos(uTime*1.1+ph+hh*2.0)*0.05*hh;`,
  glitch: `float gg = floor(uTime*8.0); float gr = h1(gg+ph); if (gr > 0.93) { transformed.x += (h1(gg+ph*2.0)-0.5)*0.6; } transformed.y += step(0.985, h1(gg*1.7+ph))*0.15*hh;`,
  breathe: `float bb = sin(uTime*0.7+ph); transformed.y += bb*0.05; transformed *= 1.0+0.03*bb; float br = 0.12*sin(uTime*0.3+ph); float bc = cos(br), bs = sin(br); transformed.xz = mat2(bc,-bs,bs,bc)*transformed.xz;`,
};

export const clock = { time: { value: 0 } };
/** Clear shapes: 1 draws bold light and dark stripes on everything solid, so it never relies on colour. */
export const clarity = { value: 0 };

export interface Part {
  geo: THREE.BufferGeometry;
  /** Surface colour; per-instance colour multiplies it. */
  color?: number;
  emissive?: number;
  emissiveIntensity?: number;
  opacity?: number;
  motion?: MotionKind;
  /** Lit windows by night: a pattern of small bright panes. */
  windows?: number[];
  roughness?: number;
  metalness?: number;
}

export interface Def {
  place: number;
  parts: Part[];
  /** Chance per cell, scaled by how much of the place the cell is. */
  density: number;
  cell?: number;
  /** Instances per cell at most. */
  per?: number;
  size: [number, number];
  height: [number, number];
  /** Metres above the ground. */
  lift?: [number, number];
  minH?: number;
  maxH?: number;
  water?: boolean;
  palette: number[];
  /** Centre of the cell, not scattered (cities). */
  grid?: boolean;
  spin?: boolean;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();

function cone(r: number, segs: number, y0 = 0, h = 1): THREE.BufferGeometry {
  return new THREE.ConeGeometry(r, h, segs).translate(0, y0 + h / 2, 0);
}
function cyl(rt: number, rb: number, segs: number, y0 = 0, h = 1): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(rt, rb, h, segs).translate(0, y0 + h / 2, 0);
}
function box(w: number, h: number, d: number, y0 = 0): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(0, y0 + h / 2, 0);
}
function merged(list: [THREE.BufferGeometry, number][]): THREE.BufferGeometry {
  const gs = list.map(([g, c]) => {
    const n = g.index ? g.toNonIndexed() : g;
    const col = new THREE.Color(c);
    const arr = new Float32Array(n.getAttribute("position").count * 3);
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = col.r;
      arr[i + 1] = col.g;
      arr[i + 2] = col.b;
    }
    n.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    if (n.getAttribute("uv")) n.deleteAttribute("uv");
    return n;
  });
  return mergeGeometries(gs, false)!;
}

const DEFS: Def[] = [
  // ---- Paper Shallows: folded trees, slab cliffs, paper sails
  { place: 0, parts: [{ geo: merged([[cyl(0.04, 0.05, 3, 0, 0.3), 0x8a6a4a], [cone(0.5, 4, 0.25, 0.8), 0xffffff]]), motion: "stop" }], density: 0.5, size: [5, 13], height: [8, 22], minH: 1.5, palette: [0xf4efe2, 0xe8e0cc, 0xe2553d, 0xf2c75c, 0x5fa7a0] },
  { place: 0, parts: [{ geo: box(1, 1, 1), motion: "stop" }], density: 0.1, size: [30, 90], height: [8, 34], minH: -2, palette: [0xf7f0de, 0xeadfc2, 0xd9ccaa], per: 1 },
  { place: 0, parts: [{ geo: merged([[box(0.5, 0.06, 0.18), 0xffffff], [cone(0.3, 3, 0.05, 0.9).rotateZ(0), 0xe2553d]]), motion: "stop" }], density: 0.1, size: [14, 26], height: [14, 26], water: true, maxH: 0.5, palette: [0xffffff, 0xf4e8cf, 0xe8f0f0] },
  { place: 0, parts: [{ geo: merged([[cone(0.5, 3, 0, 1), 0xffffff], [cone(0.35, 3, 0, 0.8).translate(0.28, 0, 0), 0xdddddd]]), motion: "stop", emissive: 0xfff2d0, emissiveIntensity: 0.12 }], density: 0.05, size: [6, 14], height: [18, 40], lift: [0, 0], minH: 4, palette: [0xe2553d, 0xf2c75c] },
  // ---- Lantern Marsh: glowing caps, reeds, bulb trees, hush-lights
  { place: 1, parts: [{ geo: cyl(0.1, 0.16, 5, 0, 0.7), color: 0xcfe8d8, motion: "wobble" }, { geo: new THREE.SphereGeometry(0.5, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.62, 0).scale(1.4, 1, 1.4), emissive: 0x6dffc0, emissiveIntensity: 2.2, motion: "wobble" }], density: 0.55, size: [8, 26], height: [8, 26], minH: 1.5, palette: [0x7dffc2, 0x62e8ff, 0xb98cff, 0xffd27a], per: 2 },
  { place: 1, parts: [{ geo: cone(0.5, 4, 0, 1), motion: "wobble" }], density: 0.9, size: [0.5, 1.2], height: [4, 12], minH: -0.5, palette: [0x0f4a38, 0x1f6a4a, 0x2a8a5a], per: 3 },
  { place: 1, parts: [{ geo: cyl(0.07, 0.12, 5, 0, 1), color: 0x1d2e2a, motion: "wobble" }, { geo: new THREE.IcosahedronGeometry(0.5, 0).scale(1.3, 0.8, 1.3).translate(0, 1.0, 0), color: 0x2a6a4a, emissive: 0x2dffa0, emissiveIntensity: 0.9, motion: "wobble" }], density: 0.3, size: [16, 40], height: [26, 64], minH: 2, palette: [0x2f6a50, 0x3a8a5a, 0x275a60] },
  { place: 1, parts: [{ geo: new THREE.IcosahedronGeometry(0.5, 1), emissive: 0xaaffdd, emissiveIntensity: 2.2, motion: "breathe" }], density: 0.4, size: [1.4, 3], height: [1.4, 3], lift: [3, 22], palette: [0x9dffd8, 0xbdf5ff, 0xfff0a8], per: 2 },
  // ---- Glass Orchard: shards, orchard trees, floating lenses
  { place: 2, parts: [{ geo: new THREE.OctahedronGeometry(0.5, 0).translate(0, 0.5, 0), emissive: 0x9a8aff, emissiveIntensity: 0.55, opacity: 0.82, motion: "breathe", roughness: 0.15, metalness: 0.3 }], density: 0.3, size: [6, 22], height: [20, 80], palette: [0xb9a8ff, 0xffb6f0, 0x9ae6ff, 0xfff0c0] },
  { place: 2, parts: [{ geo: cyl(0.03, 0.06, 5, 0, 1), color: 0xe8e0ff, opacity: 0.9, motion: "breathe" }, { geo: new THREE.OctahedronGeometry(0.5, 0).translate(0, 1.15, 0), emissive: 0xffa8e8, emissiveIntensity: 0.9, opacity: 0.85, motion: "breathe" }], density: 0.35, size: [10, 20], height: [16, 34], palette: [0xffb6f0, 0xffe0a0, 0xa8e8ff] },
  { place: 2, parts: [{ geo: new THREE.TorusGeometry(0.5, 0.035, 6, 24), emissive: 0xe0d0ff, emissiveIntensity: 1.1, opacity: 0.9, motion: "breathe" }], density: 0.1, size: [22, 60], height: [22, 60], lift: [40, 130], palette: [0xe0d0ff, 0xffd0f0, 0xd0ffff] },
  // ---- Salt Library: shelf towers, book heaps
  { place: 3, parts: [{ geo: cyl(0.5, 0.5, 6, 0, 1), motion: "sway", windows: [0xffd27a, 0xffb85a] }], density: 0.16, size: [16, 36], height: [60, 230], palette: [0xe9dec6, 0xd8cba8, 0xf3ead6, 0xcfbf9a] },
  { place: 3, parts: [{ geo: merged([[box(1, 0.3, 0.7, 0), 0x8a3a2a], [box(0.9, 0.25, 0.65, 0.3), 0x2a4a6a], [box(0.8, 0.28, 0.6, 0.55), 0xd9b052], [box(0.7, 0.2, 0.5, 0.83), 0x5a7a4a]]), motion: "sway" }], density: 0.28, size: [6, 16], height: [6, 16], palette: [0xffffff, 0xf2e6d0, 0xe0d0b0], per: 2 },
  { place: 3, parts: [{ geo: new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true).translate(0, 0.5, 0), emissive: 0xffd9a0, emissiveIntensity: 0.4, opacity: 0.22, motion: "sway" }], density: 0.05, size: [18, 30], height: [90, 200], palette: [0xffe8c0] },
  // ---- Clockwork Reach: cog towers, pistons, domes
  { place: 4, parts: [{ geo: cyl(0.5, 0.62, 10, 0, 1), motion: "still", windows: [0xffcf5a] }, { geo: cyl(1.1, 1.1, 12, 0.98, 0.07), color: 0xc99a4a, motion: "tick", metalness: 0.5, roughness: 0.4 }], density: 0.17, size: [14, 30], height: [40, 130], minH: 4, palette: [0x9a7040, 0x7a5a38, 0xb98a48, 0x6a4a2a] },
  { place: 4, parts: [{ geo: cyl(0.12, 0.12, 6, 0, 1), color: 0xd0a860, motion: "piston", metalness: 0.7, roughness: 0.3 }], density: 0.35, size: [3, 8], height: [14, 46], minH: 4, palette: [0xd0a860, 0xb08848, 0xa07838], per: 2 },
  { place: 4, parts: [{ geo: new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), motion: "still", metalness: 0.6, roughness: 0.35 }], density: 0.12, size: [18, 44], height: [14, 34], minH: 4, palette: [0xc99a4a, 0xa87a3a, 0x7a9a8a] },
  // ---- Neon Rain: towers on every block, light blades
  { place: 5, parts: [{ geo: box(1, 1, 1), motion: "still", windows: [0x35f0ff, 0xff4fd8, 0xffd04f, 0x8a6aff] }], density: 0.8, cell: 220, grid: true, size: [50, 120], height: [50, 280], minH: 6, palette: [0x4a3a94, 0x5a46b0, 0x3a2e7a, 0x6a56c8] },
  { place: 5, parts: [{ geo: box(1, 1, 0.08), emissive: 0xff4fd8, emissiveIntensity: 2.2, motion: "glitch" }], density: 0.25, size: [8, 18], height: [30, 90], lift: [20, 120], palette: [0xff4fd8, 0x35f0ff, 0xffd04f] },
  { place: 5, parts: [{ geo: box(1, 1, 1), motion: "still", windows: [0x35f0ff, 0xff4fd8] }], density: 0.35, cell: 220, grid: true, size: [20, 36], height: [10, 24], minH: 6, palette: [0x4a3a94, 0x6a56c8] },
  // ---- Slow Orbit: asteroids, dust, antenna masts, a distant planet
  { place: 6, parts: [{ geo: new THREE.IcosahedronGeometry(0.5, 0).scale(1.3, 0.8, 1), color: 0x8a8ca0, motion: "sway" }], density: 0.22, size: [16, 62], height: [14, 46], lift: [30, 190], palette: [0x6b6d80, 0x8a8ca0, 0x4e5064, 0xa09b8c] },
  { place: 6, parts: [{ geo: new THREE.IcosahedronGeometry(0.5, 0), emissive: 0xffe2b0, emissiveIntensity: 1.8, motion: "breathe" }], density: 0.6, size: [1.2, 3], height: [1.2, 3], lift: [4, 70], palette: [0xffe2b0, 0xbcd4ff, 0xffffff], per: 3 },
  { place: 6, parts: [{ geo: merged([[cyl(0.05, 0.08, 6, 0, 1), 0xb9bccb], [new THREE.SphereGeometry(0.35, 8, 6).translate(0, 1.05, 0), 0xffc477]]), motion: "still", emissive: 0xffc477, emissiveIntensity: 0.25 }], density: 0.08, size: [5, 9], height: [40, 120], minH: 4, palette: [0xb9bccb, 0xd8dae6] },
  { place: 6, parts: [{ geo: new THREE.SphereGeometry(0.5, 16, 10), color: 0xd9a77a, motion: "still", emissive: 0x2a1408, emissiveIntensity: 0.3 }], density: 0.006, size: [320, 620], height: [320, 620], lift: [900, 1400], palette: [0xd9a77a, 0x7aa6d9, 0xc98a8a] },
  // ---- Ember Spine: obsidian spires, rib arches, lava crystals, ember motes
  { place: 7, parts: [{ geo: cone(0.5, 5, 0, 1), color: 0xffffff, motion: "still", roughness: 0.25, metalness: 0.25 }], density: 0.28, size: [10, 30], height: [40, 180], minH: 8, palette: [0x5a3430, 0x6e403a, 0x82504a] },
  { place: 7, parts: [{ geo: new THREE.TorusGeometry(0.5, 0.06, 5, 18, Math.PI).translate(0, 0.5, 0), color: 0xe8dcc4, motion: "still" }], density: 0.07, size: [60, 130], height: [60, 130], minH: 8, palette: [0xe8dcc4, 0xd6c8a8] },
  { place: 7, parts: [{ geo: new THREE.OctahedronGeometry(0.5, 0).translate(0, 0.5, 0), emissive: 0xff6a1a, emissiveIntensity: 1.9, motion: "breathe" }], density: 0.3, size: [4, 11], height: [8, 26], minH: 3, palette: [0xff7a2e, 0xffb05a, 0xff4a1a], per: 2 },
  { place: 7, parts: [{ geo: new THREE.IcosahedronGeometry(0.5, 0), emissive: 0xffa04a, emissiveIntensity: 2.4, motion: "breathe" }], density: 0.6, size: [1.2, 2.6], height: [1.2, 2.6], lift: [6, 90], palette: [0xffa04a, 0xff6a1a, 0xffd08a], per: 3 },
  { place: 7, parts: [{ geo: merged([[cyl(0.08, 0.13, 5, 0, 1), 0x1a0e0a], [cone(0.4, 2.5, 0.45, 0.8), 0x2a1410]]), motion: "sway" }], density: 0.35, size: [8, 20], height: [10, 26], minH: 5, palette: [0x5a3a30, 0x6e4a3c] },
  // ---- Ink Gardens: brush pines, vermilion gates, stone slabs
  { place: 8, parts: [{ geo: merged([[cyl(0.06, 0.1, 5, 0, 0.7), 0x2a2622], [cone(0.45, 5, 0.4, 0.6), 0x3a3630]]), motion: "stop" }], density: 0.5, size: [6, 14], height: [10, 26], minH: 2, palette: [0xffffff, 0xd8d2c6, 0xb8b0a2] },
  { place: 8, parts: [{ geo: box(0.3, 1, 0.3), motion: "still", emissive: 0xff3b30, emissiveIntensity: 0.5 }], density: 0.07, size: [20, 34], height: [40, 90], minH: 3, palette: [0xff3b30, 0xe02a20] },
  { place: 8, parts: [{ geo: box(1, 1, 1), motion: "stop" }], density: 0.1, size: [30, 70], height: [10, 30], minH: 2, palette: [0xf4efe6, 0xe0d9cc, 0xc9c1b2] },
  // ---- Aurora Reach: ice spires, snow pines, drifting lights
  { place: 9, parts: [{ geo: new THREE.OctahedronGeometry(0.5, 0).translate(0, 0.5, 0), emissive: 0x9af0ff, emissiveIntensity: 0.45, opacity: 0.85, motion: "breathe", roughness: 0.2, metalness: 0.2 }], density: 0.22, size: [8, 24], height: [24, 90], minH: 6, palette: [0xcfeeff, 0xa8e0ff, 0x9af0e0] },
  { place: 9, parts: [{ geo: merged([[cyl(0.05, 0.09, 5, 0, 0.6), 0x6a7a8a], [cone(0.5, 5, 0.35, 0.65), 0xffffff]]), motion: "sway" }], density: 0.5, size: [6, 14], height: [10, 26], minH: 3, palette: [0xffffff, 0xe6f4ff, 0xcfe8f8] },
  { place: 9, parts: [{ geo: new THREE.IcosahedronGeometry(0.5, 0), emissive: 0x7cffd8, emissiveIntensity: 1.8, motion: "breathe" }], density: 0.45, size: [1.4, 3], height: [1.4, 3], lift: [8, 70], palette: [0x7cffd8, 0x9af0ff, 0xc8ffa8], per: 2 },
  // ---- Mirror Dunes: mirror shards, silver spires, heat orbs
  { place: 10, parts: [{ geo: box(0.2, 1, 1), motion: "still", metalness: 0.9, roughness: 0.1 }], density: 0.15, size: [14, 34], height: [20, 70], minH: 2, palette: [0xdfe9f5, 0xbcd0e8, 0xf0f6ff] },
  { place: 10, parts: [{ geo: cone(0.5, 6, 0, 1), motion: "sway", metalness: 0.6, roughness: 0.3 }], density: 0.4, size: [5, 14], height: [12, 40], minH: 2, palette: [0xe6eef8, 0xc8d6e6, 0xaebfd4] },
  { place: 10, parts: [{ geo: new THREE.IcosahedronGeometry(0.5, 0), emissive: 0xfff0c0, emissiveIntensity: 1.6, motion: "breathe" }], density: 0.3, size: [2, 5], height: [2, 5], lift: [10, 80], palette: [0xfff0c0, 0xffe0a0], per: 2 },
  // ---- Sky Market: stalls, lantern balloons, towers
  { place: 11, parts: [{ geo: merged([[box(1, 0.6, 1, 0), 0xc9803f], [cone(0.8, 4, 0.6, 0.5), 0xff6a3a]]), motion: "sway" }], density: 0.22, size: [10, 20], height: [12, 26], minH: 5, palette: [0xffffff, 0xffe0c0, 0xffc890] },
  { place: 11, parts: [{ geo: new THREE.SphereGeometry(0.5, 8, 6), emissive: 0xffb347, emissiveIntensity: 1.2, motion: "breathe" }], density: 0.5, size: [3, 7], height: [4, 9], lift: [20, 120], palette: [0xffb347, 0xff7a5a, 0xffd36a], per: 3 },
  { place: 11, parts: [{ geo: cyl(0.4, 0.5, 6, 0, 1), motion: "still", windows: [0xffd27a] }], density: 0.1, size: [16, 30], height: [60, 140], minH: 8, palette: [0xe9c9a0, 0xd8b080] },
  // ---- Still Point: monoliths, arches, floating discs
  { place: STILL, parts: [{ geo: box(1, 1, 1), motion: "still" }], density: 0.1, size: [4, 9], height: [30, 120], minH: 4, palette: [0xf2f4f8, 0xc9ced8, 0x8a92a0] },
  { place: STILL, parts: [{ geo: new THREE.TorusGeometry(0.5, 0.05, 6, 16, Math.PI).translate(0, 0.5, 0), motion: "still", emissive: 0xffffff, emissiveIntensity: 0.1 }], density: 0.04, size: [50, 110], height: [50, 110], minH: 4, palette: [0xf2f4f8, 0xd8dce4] },
  { place: STILL, parts: [{ geo: cyl(0.5, 0.5, 20, 0, 0.04), motion: "breathe", emissive: 0xffffff, emissiveIntensity: 0.15 }], density: 0.08, size: [14, 40], height: [14, 40], lift: [40, 130], palette: [0xffffff, 0xcfd4dc] },
];

function material(p: Part, fps: number, solidCapable = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: p.color ?? 0xffffff,
    vertexColors: !!p.geo.getAttribute("color"),
    flatShading: true,
    roughness: p.roughness ?? 0.9,
    metalness: p.metalness ?? 0,
    emissive: p.emissive ?? 0x000000,
    emissiveIntensity: p.emissiveIntensity ?? 1,
    transparent: (p.opacity ?? 1) < 1,
    opacity: p.opacity ?? 1,
    side: (p.opacity ?? 1) < 1 ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: (p.opacity ?? 1) >= 1,
  });
  const kind = p.motion ?? "still";
  const win = p.windows;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = clock.time;
    sh.uniforms.uFps = { value: fps };
    sh.uniforms.uSolid = { value: solidCapable ? 1 : 0 };
    sh.uniforms.uClr = clarity;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime; uniform float uFps; uniform float uSolid; varying float vSolid; varying vec3 vWp; float h1(float n){ return fract(sin(n*127.1)*43758.5453); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 ip = instanceMatrix[3].xyz;\n#else\nvec3 ip = vec3(0.0);\n#endif\nfloat ph = ip.x*0.037+ip.z*0.021; float hh = max(position.y, 0.0);\n${GLSL[kind]}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif`);
    // The same size rule the colliders use: tall or wide things are solid and end a run, small ones can be smashed.
    // Solid ones get a dark rim and a pale top edge, so they stand out against pink-on-pink and pastel worlds.
    sh.vertexShader = sh.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n#ifdef USE_INSTANCING\nvSolid = uSolid * max(step(30.0, length(instanceMatrix[1].xyz)), step(14.0, length(instanceMatrix[0].xyz)));\n#else\nvSolid = 0.0;\n#endif",
    );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSolid; varying vec3 vWp; uniform float uClr;")
      .replace(
        "#include <fog_fragment>",
        "{ vec3 wn = normalize(cross(dFdx(vWp), dFdy(vWp))); vec3 vd = normalize(cameraPosition - vWp); if (dot(wn, vd) < 0.0) wn = -wn; float fr = 1.0 - dot(wn, vd); float rim = smoothstep(0.5, 1.0, fr); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.3, vSolid * rim * 0.9); gl_FragColor.rgb += vSolid * smoothstep(0.82, 0.98, wn.y) * smoothstep(0.2, 0.7, fr) * 0.1; }\n#include <fog_fragment>",
      );
    if (win) {
      const cols = win.map((c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`; });
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\nuniform float uTime; float wh(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n{ vec2 g = vec2((vWp.x+vWp.z)*0.17, vWp.y*0.16); vec2 c = floor(g); vec2 f = fract(g); float on = step(0.58, wh(c)); float pane = step(0.18,f.x)*step(f.x,0.82)*step(0.22,f.y)*step(f.y,0.78); float k = wh(c+7.0); vec3 wc = ${cols.length === 1 ? cols[0] : `k < 0.5 ? ${cols[0]} : ${cols[1 % cols.length]}`}; totalEmissiveRadiance += wc * on * pane * (1.1 + 0.4*sin(uTime*1.7+k*40.0)); }`);
    }
  };
  return m;
}

interface Built {
  def: Def;
  meshes: THREE.InstancedMesh[];
  cap: number;
  count: number;
}

const CAP = 1100;
/** Height bands a collider is measured in. */
const NB = 8;

/**
 * What a prop really occupies: its horizontal reach in each height band, read from the mesh itself, so a cone
 * stops being solid where it narrows, a hollow arch is not a wall, and a light shaft is not a pillar.
 * Returns null for things that must never collide (glass-thin beams, arches).
 */
export function footprint(def: Def): { reach: Float32Array; top: number } | null {
  if (def.parts.every((p) => (p.opacity ?? 1) < 0.4)) return null;
  const reach = new Float32Array(NB);
  let top = 0;
  for (const p of def.parts) {
    if (p.geo.type === "TorusGeometry" || p.geo.type === "RingGeometry") return null;
    p.geo.computeBoundingBox();
    top = Math.max(top, p.geo.boundingBox!.max.y);
  }
  if (top <= 0) return null;
  for (const p of def.parts) {
    const pos = p.geo.getAttribute("position");
    const idx = p.geo.index;
    const tris = idx ? idx.count / 3 : pos.count / 3;
    const vi = (t: number, k: number): number => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
    for (let t = 0; t < tris; t++) {
      for (let k = 0; k < 3; k++) {
        const a = vi(t, k);
        const b = vi(t, (k + 1) % 3);
        const ya = pos.getY(a);
        const yb = pos.getY(b);
        const ra = Math.hypot(pos.getX(a), pos.getZ(a));
        const rb = Math.hypot(pos.getX(b), pos.getZ(b));
        const lo = Math.min(ya, yb);
        const hi = Math.max(ya, yb);
        for (let n = 0; n < NB; n++) {
          const y = ((n + 0.5) / NB) * top;
          if (y < lo - 1e-6 || y > hi + 1e-6) continue;
          const f = hi - lo < 1e-6 ? 0 : (y - ya) / (yb - ya);
          const r = hi - lo < 1e-6 ? Math.max(ra, rb) : ra + (rb - ra) * f;
          if (r > reach[n]) reach[n] = r;
        }
      }
    }
  }
  // A little forgiving: the circle that fits the shape, not the one around its corners.
  const boxy = def.parts.every((p) => p.geo.type === "BoxGeometry");
  for (let n = 0; n < NB; n++) reach[n] *= boxy ? 0.72 : 0.82;
  return { reach, top };
}

/** Everything that stands on the ground: instanced, placed from a hash of the map cell, moved by the place's own motion. */
export class Props {
  readonly group = new THREE.Group();
  private built: Built[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private w = new Array(PLACE_COUNT).fill(0);
  private col = new THREE.Color();
  /** Things you can hit: x, bottom, top, z, radius, kind (1 breakable, 2 solid), key. */
  private cols = new Float32Array(7 * 9000);
  private nCol = 0;
  private keys = new Int32Array(9000);
  private broken = new Set<number>();
  private lastR = 900;
  /** Per definition: reach by height band (in units of the instance's size), the mesh's height, and whether it collides at all. */
  private reach = new Float32Array(DEFS.length * NB);
  private topY = new Float32Array(DEFS.length);
  private solidDef = new Uint8Array(DEFS.length);

  constructor() {
    DEFS.forEach((def, di) => {
      const fp = footprint(def);
      if (!fp) return;
      this.solidDef[di] = 1;
      this.reach.set(fp.reach, di * NB);
      this.topY[di] = fp.top;
    });
    for (const def of DEFS) {
      const meshes = def.parts.map((p) => {
        const m = new THREE.InstancedMesh(p.geo, material(p, PLACES[def.place].fps, !def.water && !def.lift && this.solidDef[DEFS.indexOf(def)] === 1), CAP);
        m.frustumCulled = false;
        m.count = 0;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.group.add(m);
        return m;
      });
      this.built.push({ def, meshes, cap: CAP, count: 0 });
    }
  }

  /** Horizontal reach of collider `o` at height y: its real outline, not a straight post. */
  private reachAt(o: number, y: number): number {
    const c = this.cols;
    const f = Math.min(0.9999, Math.max(0, (y - c[o + 1]) / Math.max(1e-3, c[o + 2] - c[o + 1])));
    return c[o + 4] * this.reach[c[o + 6] * NB + Math.floor(f * NB)];
  }

  /** The thing a sphere at (x, y, z) is inside, if any: kind 2 is solid, kind 1 can be smashed. */
  collide(x: number, y: number, z: number, rad: number): { kind: number; key: number; x: number; z: number } | null {
    const c = this.cols;
    let soft: { kind: number; key: number; x: number; z: number } | null = null;
    for (let i = 0; i < this.nCol; i++) {
      const o = i * 7;
      const r = this.reachAt(o, y) + rad;
      const dx = x - c[o];
      const dz = z - c[o + 3];
      if (dx * dx + dz * dz < r * r && y + rad > c[o + 1] && y - rad < c[o + 2]) {
        if (c[o + 5] >= 2) return { kind: 2, key: this.keys[i], x: c[o], z: c[o + 3] };
        if (!soft) soft = { kind: 1, key: this.keys[i], x: c[o], z: c[o + 3] };
      }
    }
    return soft;
  }

  /** Distance to the nearest solid thing in front of a craft, or Infinity. */
  solidAhead(x: number, y: number, z: number, fx: number, fz: number, range: number): number {
    const c = this.cols;
    let best = Infinity;
    for (let i = 0; i < this.nCol; i++) {
      const o = i * 7;
      if (c[o + 5] < 2 || y < c[o + 1] - 20 || y > c[o + 2] + 20) continue;
      const dx = c[o] - x;
      const dz = c[o + 3] - z;
      const along = dx * fx + dz * fz;
      if (along < 0 || along > range) continue;
      const side = Math.abs(dx * fz - dz * fx);
      if (side < this.reachAt(o, y) + 22 && along < best) best = along;
    }
    return best;
  }

  /** Break a small thing for good. */
  smash(key: number): void {
    this.broken.add(key);
    this.update(this.lastX, this.lastZ, this.lastR, true);
  }

  /** Rebuilds the standing things around (x, z) when the craft has moved far enough. */
  update(x: number, z: number, radius: number, force = false): void {
    if (!force && Math.hypot(x - this.lastX, z - this.lastZ) < 80) return;
    this.lastX = x;
    this.lastZ = z;
    this.lastR = radius;
    this.nCol = 0;
    for (const b of this.built) b.count = 0;
    const w = this.w;
    for (let di = 0; di < this.built.length; di++) {
      const b = this.built[di];
      const d = b.def;
      const cell = d.cell ?? 64;
      const c0x = Math.floor((x - radius) / cell);
      const c1x = Math.floor((x + radius) / cell);
      const c0z = Math.floor((z - radius) / cell);
      const c1z = Math.floor((z + radius) / cell);
      for (let cz = c0z; cz <= c1z; cz++)
        for (let cx = c0x; cx <= c1x; cx++) {
          const ccx = (cx + 0.5) * cell;
          const ccz = (cz + 0.5) * cell;
          if ((ccx - x) ** 2 + (ccz - z) ** 2 > radius * radius) continue;
          weights(ccx, ccz, w);
          const wp = w[d.place];
          if (wp < 0.08) continue;
          const per = d.per ?? 1;
          for (let k = 0; k < per; k++) {
            if (hash2(cx + worldSeed.salt, cz, di * 31 + k * 7 + 1) > d.density * wp * wp) continue;
            if (b.count >= b.cap) break;
            const jx = d.grid ? 0 : (hash2(cx + worldSeed.salt, cz, di * 31 + k * 7 + 2) - 0.5) * cell;
            const jz = d.grid ? 0 : (hash2(cx + worldSeed.salt, cz, di * 31 + k * 7 + 3) - 0.5) * cell;
            const px = ccx + jx;
            const pz = ccz + jz;
            const key = ((cx * 73856093) ^ (cz * 19349663) ^ ((di * 31 + k) * 83492791)) | 0;
            if (this.broken.has(key)) continue;
            const gh = groundHeight(px, pz);
            if (d.minH !== undefined && gh < d.minH) continue;
            if (d.maxH !== undefined && gh > d.maxH) continue;
            if (!d.water && gh < SEA + 0.3 && d.minH === undefined) continue;
            const r1 = hash2(cx + worldSeed.salt, cz, di * 31 + k * 7 + 4);
            const r2 = hash2(cx + worldSeed.salt, cz, di * 31 + k * 7 + 5);
            const r3 = hash2(cx + worldSeed.salt, cz, di * 31 + k * 7 + 6);
            const sz = lerp(d.size[0], d.size[1], r1 * r1);
            const ht = lerp(d.height[0], d.height[1], r2);
            const lift = d.lift ? lerp(d.lift[0], d.lift[1], r3) : 0;
            const base = Math.max(gh, d.water ? SEA : -50);
            E.set(0, r3 * Math.PI * 2, 0);
            Q.setFromEuler(E);
            V.set(px, base + lift - (d.water ? 0 : 0.4), pz);
            S.set(sz, ht, sz);
            M.compose(V, Q, S);
            if (!d.water && !d.lift && this.solidDef[di] && this.nCol < 9000) {
              const kind = ht >= 30 || sz >= 14 ? 2 : 1;
              const near = (px - x) ** 2 + (pz - z) ** 2 < 380 * 380;
              if (kind === 2 || near) {
                const o = this.nCol * 7;
                this.cols[o] = px;
                this.cols[o + 1] = base - 1;
                this.cols[o + 2] = base + ht * this.topY[di];
                this.cols[o + 3] = pz;
                this.cols[o + 4] = sz;
                this.cols[o + 6] = di;
                this.cols[o + 5] = kind;
                this.keys[this.nCol] = key;
                this.nCol++;
              }
            }
            const pal = d.palette[Math.floor(r2 * 97) % d.palette.length];
            this.col.set(pal);
            for (const m of b.meshes) {
              m.setMatrixAt(b.count, M);
              m.setColorAt(b.count, this.col);
            }
            b.count++;
          }
        }
      for (const m of b.meshes) {
        m.count = b.count;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
  }
}
