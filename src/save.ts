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
}

const KEY = "driftlight.v1";
const bools = (n: number): boolean[] => new Array(n).fill(false);

export const fresh = (): Save => ({ v: 1, taken: [], got: new Array(PLACE_COUNT).fill(0), gates: bools(PLACE_COUNT), keeper: bools(PLACE_COUNT), lit: bools(PLACE_COUNT), found: [], invert: false, cam: "chase", sound: true, intro: false, ended: 0, at: null, time: 0, best: { chain: 0 } });

const arr = <T>(v: unknown, n: number, ok: (x: unknown) => x is T, def: T): T[] => {
  const a = Array.isArray(v) ? v : [];
  return Array.from({ length: n }, (_, i) => (ok(a[i]) ? a[i] : def));
};
const isB = (x: unknown): x is boolean => typeof x === "boolean";
const isN = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 1e7;

export function clean(raw: unknown): Save {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Save>;
  const f = fresh();
  const at = r.at && typeof r.at === "object" && [r.at.x, r.at.y, r.at.z, r.at.yaw].every((n) => typeof n === "number" && Number.isFinite(n)) ? { x: r.at.x, y: Math.min(900, Math.max(5, r.at.y)), z: r.at.z, yaw: r.at.yaw } : null;
  return {
    v: 1,
    taken: Array.isArray(r.taken) ? r.taken.filter((n): n is number => typeof n === "number" && Number.isFinite(n)).slice(0, 5000) : [],
    got: arr(r.got, PLACE_COUNT, isN, 0),
    gates: arr(r.gates, PLACE_COUNT, isB, false),
    keeper: arr(r.keeper, PLACE_COUNT, isB, false),
    lit: arr(r.lit, PLACE_COUNT, isB, false),
    found: Array.isArray(r.found) ? [...new Set(r.found.filter((s): s is string => typeof s === "string" && /^\d:\d$/.test(s)))] : [],
    invert: r.invert === true,
    cam: typeof r.cam === "string" ? r.cam.slice(0, 12) : f.cam,
    sound: r.sound !== false,
    intro: r.intro === true,
    ended: isN(r.ended) ? Math.floor(r.ended) : 0,
    at,
    time: isN(r.time) ? r.time : 0,
    best: { chain: r.best && isN(r.best.chain) ? r.best.chain : 0 },
  };
}

export function load(): Save {
  try {
    const s = localStorage.getItem(KEY);
    return s ? clean(JSON.parse(s)) : fresh();
  } catch {
    return fresh();
  }
}

export function store(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}
