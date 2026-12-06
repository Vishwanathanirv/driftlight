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
  { genre: "Flight", mode: "glide", jobs: ["hoops", "gauntlet"], hint: "Dive to gather speed" },
  { genre: "Racing", mode: "hover", jobs: ["race", "chase"], hint: "W throttle, S brake" },
  { genre: "Gunship", mode: "gun", jobs: ["gunship", "chase"], hint: "F fires" },
  { genre: "Stealth", mode: "sneak", jobs: ["stealth", "courier"], hint: "Stay out of the light" },
  { genre: "Escape", mode: "hover", jobs: ["escape", "race"], hint: "Never stop" },
  { genre: "Courier", mode: "hover", jobs: ["courier", "chase"], hint: "Pick up, drop off, beat the clock" },
  { genre: "Free roam", mode: "glide", jobs: ["gauntlet", "hoops"], hint: "Anything goes" },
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
};
