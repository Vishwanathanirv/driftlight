import type { Mode } from "./craft";

export interface Verse {
  /** The genre this world plays. */
  genre: string;
  mode: Mode;
  /** The jobs its contact offers. One is picked each time. */
  jobs: string[];
  hint: string;
}

/** Each world is its own game. Same land, different rules. */
export const VERSES: Verse[] = [
  { genre: "Flight", mode: "glide", jobs: ["hoops", "gauntlet", "sequence"], hint: "Dive to gather speed" },
  { genre: "Racing", mode: "hover", jobs: ["race", "chase", "duel"], hint: "W throttle, S brake" },
  { genre: "Gunship", mode: "gun", jobs: ["gunship", "chase", "defend"], hint: "F fires" },
  { genre: "Stealth", mode: "sneak", jobs: ["stealth", "courier", "sequence"], hint: "Stay out of the light" },
  { genre: "Escape", mode: "hover", jobs: ["escape", "race", "duel"], hint: "Never stop" },
  { genre: "Courier", mode: "hover", jobs: ["courier", "chase", "defend"], hint: "Pick up, drop off, beat the clock" },
  { genre: "Orbit", mode: "glide", jobs: ["hoops", "chase", "sequence", "defend"], hint: "Low gravity. Drift, then burn" },
  { genre: "Dragonback", mode: "gun", jobs: ["gunship", "duel", "gauntlet"], hint: "F breathes fire" },
  { genre: "Free roam", mode: "glide", jobs: ["gauntlet", "hoops", "duel", "defend", "sequence"], hint: "Anything goes" },
];

export const JOB_NAMES: Record<string, string> = {
  hoops: "Sky Course",
  race: "Street Race",
  gunship: "Hunt",
  stealth: "Heist",
  escape: "Run",
  chase: "Pursuit",
  gauntlet: "Gauntlet",
  courier: "Delivery",
  sequence: "Cipher",
  defend: "Hold the Light",
  duel: "Duel",
};

VERSES.splice(8, 0,
  { genre: "Brush Run", mode: "hover", jobs: ["race", "courier", "chase"], hint: "One stroke. Do not lift." },
  { genre: "Aurora Glide", mode: "glide", jobs: ["hoops", "defend", "duel"], hint: "Ride the light" },
);

VERSES.splice(10, 0,
  { genre: "Mirage Run", mode: "hover", jobs: ["race", "chase", "escape"], hint: "Chase the real sun" },
  { genre: "Market Dash", mode: "glide", jobs: ["courier", "hoops", "sequence"], hint: "Deliver before the bell" },
);
