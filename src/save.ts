import { PLACE_COUNT } from "./places";

export interface Save {
  v: 1;
  /** Ids of sparks already taken. */
  taken: number[];
  /** Sparks taken in each place. */
  got: number[];
  gates: boolean[];
  keeper: boolean[];
  lit: boolean[];
  /** Landmarks found, as "place:index". */
  found: string[];
  invert: boolean;
  cam: string;
  sound: boolean;
  intro: boolean;
  ended: number;
  /** Where you were. */
  at: { x: number; y: number; z: number; yaw: number } | null;
  /** Seconds flown. */
  time: number;
  /** Whispers heard, so they do not repeat too soon. */
  best: { chain: number };
  /** Seeds this journey's looks: lenses, cameras, liveries. */
  seed: number;
  /** Shine earned from gigs and interruptions. */
  shine: number;
  gigs: Gig[];
  /** Gigs finished. */
  done: number;
  /** Dimensions cleared. */
  sigils: string[];
  /** Interruptions survived, by kind. */
  stats: Record<string, number>;
  /** Upgrade levels bought with shine. */
  up: Record<string, number>;
  /** Marks earned. */
  marks: string[];
  /** Best medal per job: 1 bronze, 2 silver, 3 gold. */
  medals: Record<string, number>;
  /** The day of a daily journey, or empty. */
  daily: string;
  /** Braziers lit ("b:k") and relics found ("r:world:k"). */
  deeds: string[];
  /** Contracts finished in each world, 0..4. */
  contracts: number[];
  /** The shop: what you own and which livery you wear. */
  shop: { own: string[]; use: string };
}

export interface Gig {
  kind: string;
  /** Target. */
  t: number;
  /** Progress. */
  n: number;
  /** Shine on completion. */
  r: number;
}

let key = "driftlight.v1";
/** Daily journeys keep their own slot. Pass null for the main one. */
export function useSlot(day: string | null): void {
  key = day ? `driftlight.daily.${day}` : "driftlight.v1";
}
export const today = (): string => new Date().toISOString().slice(0, 10);
export function dailySeed(day: string): number {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
  return (h >>> 0) % 2 ** 31;
}
const bools = (n: number): boolean[] => new Array(n).fill(false);

export const fresh = (): Save => ({ v: 1, taken: [], got: new Array(PLACE_COUNT).fill(0), gates: bools(PLACE_COUNT), keeper: bools(PLACE_COUNT), lit: bools(PLACE_COUNT), found: [], invert: false, cam: "chase", sound: true, intro: false, ended: 0, at: null, time: 0, best: { chain: 0 }, seed: (Math.random() * 2 ** 31) >>> 0, shine: 0, gigs: [], done: 0, sigils: [], stats: {}, up: { aegis: 1 }, marks: [], medals: {}, daily: "", contracts: new Array(PLACE_COUNT).fill(0), deeds: [], shop: { own: [], use: "" } });

const arr = <T>(v: unknown, n: number, ok: (x: unknown) => x is T, def: T): T[] => {
  const a = Array.isArray(v) ? v : [];
  return Array.from({ length: n }, (_, i) => (ok(a[i]) ? a[i] : def));
};
const isB = (x: unknown): x is boolean => typeof x === "boolean";
const isN = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 1e7;

/** Saves from before the two new worlds have seven slots: slide the Still Point to the end. */
function widen<T>(a: unknown, fill: T): unknown {
  return Array.isArray(a) && a.length === 7 ? [...a.slice(0, 6), fill, fill, a[6]] : a;
}

/** Saves from before the Ink Gardens and the Aurora Reach have nine slots: the Still Point slides to the end again. */
function widen9<T>(a: unknown, fill: T): unknown {
  return Array.isArray(a) && a.length === 9 ? [...a.slice(0, 8), fill, fill, a[8]] : a;
}

/** Saves with eleven slots (before the Mirror Dunes and the Sky Market): the Still Point slides to the end once more. */
function widen11<T>(a: unknown, fill: T): unknown {
  return Array.isArray(a) && a.length === 11 ? [...a.slice(0, 10), fill, fill, a[10]] : a;
}

export function clean(raw: unknown): Save {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Save>;
  const old = Array.isArray(r.got) && r.got.length === 7;
  if (old) {
    r.got = widen(r.got, 0) as number[];
    r.gates = widen(r.gates, false) as boolean[];
    r.keeper = widen(r.keeper, false) as boolean[];
    r.lit = widen(r.lit, false) as boolean[];
    r.at = null;
    if (Array.isArray(r.found)) r.found = r.found.map((s) => (typeof s === "string" ? s.replace(/^6:/, "8:") : s));
  }
  if (Array.isArray(r.got) && r.got.length === 9) {
    r.got = widen9(r.got, 0) as number[];
    r.gates = widen9(r.gates, false) as boolean[];
    r.keeper = widen9(r.keeper, false) as boolean[];
    r.lit = widen9(r.lit, false) as boolean[];
    r.contracts = widen9(r.contracts, 0) as number[];
    r.at = null;
    if (Array.isArray(r.found)) r.found = r.found.map((s) => (typeof s === "string" ? s.replace(/^8:/, "10:") : s));
  }
  if (Array.isArray(r.got) && r.got.length === 11) {
    r.got = widen11(r.got, 0) as number[];
    r.gates = widen11(r.gates, false) as boolean[];
    r.keeper = widen11(r.keeper, false) as boolean[];
    r.lit = widen11(r.lit, false) as boolean[];
    r.contracts = widen11(r.contracts, 0) as number[];
    r.at = null;
    if (Array.isArray(r.found)) r.found = r.found.map((s) => (typeof s === "string" ? s.replace(/^10:/, "12:") : s));
  }
  const f = fresh();
  const at = r.at && typeof r.at === "object" && [r.at.x, r.at.y, r.at.z, r.at.yaw].every((n) => typeof n === "number" && Number.isFinite(n)) ? { x: r.at.x, y: Math.min(900, Math.max(5, r.at.y)), z: r.at.z, yaw: r.at.yaw } : null;
  return {
    v: 1,
    taken: Array.isArray(r.taken) ? r.taken.filter((n): n is number => typeof n === "number" && Number.isFinite(n)).slice(0, 5000) : [],
    got: arr(r.got, PLACE_COUNT, isN, 0),
    gates: arr(r.gates, PLACE_COUNT, isB, false),
    keeper: arr(r.keeper, PLACE_COUNT, isB, false),
    lit: arr(r.lit, PLACE_COUNT, isB, false),
    found: Array.isArray(r.found) ? [...new Set(r.found.filter((s): s is string => typeof s === "string" && /^\d{1,2}:\d$/.test(s)))] : [],
    invert: r.invert === true,
    cam: typeof r.cam === "string" && r.cam !== "auto" ? r.cam.slice(0, 12) : f.cam,
    sound: r.sound !== false,
    intro: r.intro === true,
    ended: isN(r.ended) ? Math.floor(r.ended) : 0,
    at,
    time: isN(r.time) ? r.time : 0,
    best: { chain: r.best && isN(r.best.chain) ? r.best.chain : 0 },
    seed: typeof r.seed === "number" && Number.isFinite(r.seed) && r.seed >= 0 && r.seed < 2 ** 32 ? Math.floor(r.seed) : f.seed,
    shine: isN(r.shine) ? Math.floor(r.shine) : 0,
    gigs: Array.isArray(r.gigs) ? r.gigs.filter((g): g is Gig => !!g && typeof g.kind === "string" && isN(g.t) && isN(g.n) && isN(g.r)).slice(0, 4).map((g) => ({ kind: g.kind.slice(0, 12), t: g.t, n: g.n, r: g.r })) : [],
    done: isN(r.done) ? Math.floor(r.done) : 0,
    sigils: Array.isArray(r.sigils) ? [...new Set(r.sigils.filter((s): s is string => typeof s === "string" && s.length < 12))].slice(0, 12) : [],
    stats: r.stats && typeof r.stats === "object" ? Object.fromEntries(Object.entries(r.stats).filter(([k, v]) => k.length < 14 && isN(v)).slice(0, 40)) : {},
    up: r.up && typeof r.up === "object" ? Object.fromEntries(Object.entries(r.up).filter(([k, v]) => k.length < 12 && typeof v === "number" && v >= 0 && v <= 5)) : { ...f.up },
    marks: Array.isArray(r.marks) ? [...new Set(r.marks.filter((x): x is string => typeof x === "string" && x.length < 16))].slice(0, 40) : [],
    contracts: arr(r.contracts, PLACE_COUNT, isN, 0).map((n) => Math.min(4, Math.max(0, Math.floor(n)))),
    shop: { own: Array.isArray(r.shop?.own) ? [...new Set(r.shop.own.filter((x): x is string => typeof x === "string" && /^[a-z]{2,12}$/.test(x)))].slice(0, 40) : [], use: typeof r.shop?.use === "string" && /^[a-z]{0,12}$/.test(r.shop.use) ? r.shop.use : "" },
    deeds: Array.isArray(r.deeds) ? [...new Set(r.deeds.filter((s): s is string => typeof s === "string" && /^[brdg]:\d{1,2}(:\d{1,2})?$/.test(s)))].slice(0, 400) : [],
    daily: typeof r.daily === "string" && /^\d{4}-\d\d-\d\d$/.test(r.daily) ? r.daily : "",
    medals: r.medals && typeof r.medals === "object" ? Object.fromEntries(Object.entries(r.medals).filter(([k, v]) => k.length < 12 && typeof v === "number" && v >= 1 && v <= 3)) : {},
  };
}

export function load(): Save {
  try {
    const s = localStorage.getItem(key);
    return s ? clean(JSON.parse(s)) : fresh();
  } catch {
    return fresh();
  }
}

export function store(s: Save): void {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}
