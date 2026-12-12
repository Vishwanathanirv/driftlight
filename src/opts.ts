/** Player options: kept on this device, separate from the journey save. Phones start in the lighter mode. */
export interface Opts {
  vol: number;
  reduce: boolean;
  big: boolean;
  low: boolean;
  assist: boolean;
  haptics: boolean;
  /** Free flight: nothing ends the run. Offered once every lantern is lit. */
  zen: boolean;
  /** Clear shapes: solid obstacles wear stripes, so nothing depends on colour alone. */
  clear: boolean;
}

const KEY = "driftlight.opts";
const coarse = (): boolean => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const calm = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export const defaults = (): Opts => ({ vol: 0.8, reduce: calm(), big: false, low: coarse(), assist: coarse(), haptics: true, zen: false, clear: false });

export function loadOpts(): Opts {
  const d = defaults();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Opts>;
    return {
      vol: typeof r.vol === "number" && Number.isFinite(r.vol) ? Math.min(1, Math.max(0, r.vol)) : d.vol,
      reduce: typeof r.reduce === "boolean" ? r.reduce : d.reduce,
      big: typeof r.big === "boolean" ? r.big : d.big,
      low: typeof r.low === "boolean" ? r.low : d.low,
      assist: typeof r.assist === "boolean" ? r.assist : d.assist,
      haptics: typeof r.haptics === "boolean" ? r.haptics : d.haptics,
      zen: typeof r.zen === "boolean" ? r.zen : d.zen,
      clear: typeof r.clear === "boolean" ? r.clear : d.clear,
    };
  } catch {
    return d;
  }
}

export function saveOpts(o: Opts): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch {
    /* private mode */
  }
}
