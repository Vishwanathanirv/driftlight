import type { Mode } from "./craft";

export interface Verse {
  /** The genre this world plays. */
  genre: string;
  mode: Mode;
  /** The job its contact offers. */
  job: string;
  hint: string;
}

/** Each world is its own game. Same land, different rules. */
export const VERSES: Verse[] = [
  { genre: "Flight", mode: "glide", job: "hoops", hint: "Dive to gather speed" },
  { genre: "Racing", mode: "hover", job: "race", hint: "W throttle, S brake" },
  { genre: "Gunship", mode: "gun", job: "gunship", hint: "F fires" },
  { genre: "Stealth", mode: "sneak", job: "stealth", hint: "Stay out of the light" },
  { genre: "Escape", mode: "hover", job: "escape", hint: "Never stop" },
  { genre: "Courier", mode: "hover", job: "courier", hint: "Pick up, drop off, beat the clock" },
  { genre: "Free roam", mode: "glide", job: "hoops", hint: "Anything goes" },
];

export const JOB_NAMES: Record<string, string> = {
  hoops: "Sky Course",
  race: "Street Race",
  gunship: "Hunt",
  stealth: "Heist",
  escape: "Run",
  courier: "Delivery",
};
