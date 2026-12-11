/**
 * Portal adapter. This game ships with no ad code of its own. When it is embedded on a portal that
 * injects its SDK (Poki, CrazyGames), the rewarded break and the gameplay start/stop signals are used;
 * anywhere else every call is a harmless no-op and `rewardedAvailable()` is false.
 */
interface PokiSdk {
  rewardedBreak?: () => Promise<boolean>;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
}
interface CrazyGamesSdk {
  ad?: { requestAd?: (type: string, cb: { adFinished?: () => void; adError?: (e: unknown) => void }) => void };
  game?: { gameplayStart?: () => void; gameplayStop?: () => void };
}
type Host = { PokiSDK?: PokiSdk; CrazyGames?: { SDK?: CrazyGamesSdk } };

const host = (): Host => (typeof window === "undefined" ? {} : (window as unknown as Host));

export type Portal = "poki" | "crazygames" | "none";
export function portal(): Portal {
  const h = host();
  if (h.PokiSDK?.rewardedBreak) return "poki";
  if (h.CrazyGames?.SDK?.ad?.requestAd) return "crazygames";
  return "none";
}

export const rewardedAvailable = (): boolean => portal() !== "none";

/** Shows a rewarded video. Resolves true only if the player watched it to the end. */
export function rewarded(): Promise<boolean> {
  const h = host();
  try {
    if (h.PokiSDK?.rewardedBreak) return h.PokiSDK.rewardedBreak().then(Boolean, () => false);
    const cg = h.CrazyGames?.SDK?.ad;
    if (cg?.requestAd) return new Promise((res) => cg.requestAd!("rewarded", { adFinished: () => res(true), adError: () => res(false) }));
  } catch {
    /* fall through */
  }
  return Promise.resolve(false);
}

let playingNow = false;
/** Tells a portal when flying starts and stops. Said once per change, so a menu opening twice does not double-signal. */
export function gameplay(on: boolean): void {
  if (on === playingNow) return;
  playingNow = on;
  const h = host();
  try {
    if (on) {
      h.PokiSDK?.gameplayStart?.();
      h.CrazyGames?.SDK?.game?.gameplayStart?.();
    } else {
      h.PokiSDK?.gameplayStop?.();
      h.CrazyGames?.SDK?.game?.gameplayStop?.();
    }
  } catch {
    /* ignore */
  }
}

/** A portal submission is built with `npm run build:portal` (or VITE_PORTAL_BUILD=true): no outside links at all. */
export const PORTAL_BUILD = import.meta.env.MODE === "portal" || import.meta.env.VITE_PORTAL_BUILD === "true";

/** Show a mid-roll break on a portal and resolve when it is over, whether it played, failed or timed out. Never rejects. */
export function commercial(timeoutMs = 20000): Promise<void> {
  const h = host() as Host & { PokiSDK?: PokiSdk & { commercialBreak?: () => Promise<unknown> } };
  return new Promise<void>((done) => {
    const guard = setTimeout(() => done(), timeoutMs);
    const end = (): void => {
      clearTimeout(guard);
      done();
    };
    try {
      if (h.PokiSDK?.commercialBreak) {
        void h.PokiSDK.commercialBreak().then(end, end);
        return;
      }
      const cg = h.CrazyGames?.SDK?.ad;
      if (cg?.requestAd) {
        cg.requestAd("midgame", { adFinished: end, adError: end });
        return;
      }
    } catch {
      /* fall through */
    }
    end();
  });
}

/**
 * When a break may be shown: only between journeys, never the first two, and only after at least three
 * new journeys and three minutes of real flight since the last one. Counting starts again after each break.
 */
export const BREAK_RESTARTS = 3;
export const BREAK_SECONDS = 180;

export class BreakPacer {
  private restarts = 0;
  private played = 0;
  /** Add time spent actually flying (not in a menu, not dead). A gap over 5 s is a hidden tab, not flying. */
  play(seconds: number): void {
    if (seconds > 0 && seconds < 5) this.played += seconds;
  }
  /** Call once per new journey. True means a break is due now. */
  restart(): boolean {
    this.restarts++;
    if (this.restarts < BREAK_RESTARTS || this.played < BREAK_SECONDS) return false;
    this.restarts = 0;
    this.played = 0;
    return true;
  }
}
