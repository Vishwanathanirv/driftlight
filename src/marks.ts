import { STILL } from "./places";
import type { Save } from "./save";

export interface Mark {
  id: string;
  name: string;
  text: string;
  test(s: Save): boolean;
}

const JOBS = ["hoops", "race", "gunship", "stealth", "escape", "courier", "chase", "gauntlet", "sequence", "defend", "duel"];
const st = (s: Save, k: string): number => s.stats[k] ?? 0;

/** Things worth doing, noticed and paid in shine. */
export const MARKS: Mark[] = [
  { id: "contractor", name: "Contractor", text: "Finish every contract in one world.", test: (s) => s.contracts.slice(0, STILL).some((c) => c >= 4) },
  { id: "fixer", name: "Fixer", text: "Finish every contract in every world.", test: (s) => s.contracts.slice(0, STILL).every((c) => c >= 4) },
  { id: "dragonlight", name: "Dragonlight", text: "Light every brazier in the Ember Spine.", test: (s) => s.deeds.filter((d) => d.startsWith("b:")).length >= 18 },
  { id: "relics", name: "Relic Hunter", text: "Find every relic on foot.", test: (s) => s.deeds.filter((d) => d.startsWith("r:")).length >= 6 * STILL },
  { id: "slinger", name: "Slingshot", text: "Swing round ten gravity wells.", test: (s) => (s.stats.sling ?? 0) >= 10 },
  { id: "pathfinder", name: "Pathfinder", text: "Reach every destination in a world.", test: (s) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => [0, 1, 2].every((k) => s.deeds.includes(`d:${i}:${k}`))) },
  { id: "sharpshot", name: "Sharpshot", text: "Break twenty mines or spikes with the pulse.", test: (s) => (s.stats.shot ?? 0) >= 20 },
  { id: "first", name: "First Light", text: "Light a lantern.", test: (s) => s.lit.slice(0, STILL).some(Boolean) },
  { id: "six", name: "Eight Flames", text: "Light all eight lanterns.", test: (s) => s.lit.slice(0, STILL).every(Boolean) },
  { id: "hand", name: "Odd Jobs", text: "Finish four different jobs.", test: (s) => s.sigils.filter((x) => JOBS.includes(x)).length >= 4 },
  { id: "roster", name: "Full Roster", text: "Finish every kind of job.", test: (s) => JOBS.every((j) => s.sigils.includes(j)) },
  { id: "gold", name: "Gold Standard", text: "Earn three gold medals.", test: (s) => Object.values(s.medals).filter((m) => m >= 3).length >= 3 },
  { id: "wreck", name: "Bull in a Lantern Shop", text: "Smash 25 things.", test: (s) => st(s, "smash") >= 25 },
  { id: "wanted", name: "Wanted", text: "Reach three stars.", test: (s) => st(s, "star3") >= 1 },
  { id: "ghost", name: "Ghost", text: "Lose the Wardens from three stars.", test: (s) => st(s, "shaken") >= 1 },
  { id: "close", name: "Hair's Breadth", text: "Skim past 20 solid things.", test: (s) => st(s, "close") >= 20 },
  { id: "tenet", name: "Again, Backwards", text: "Rewind five times.", test: (s) => st(s, "rewind") >= 5 },
  { id: "fall", name: "Learning", text: "Fall ten times.", test: (s) => st(s, "deaths") >= 10 },
  { id: "hour", name: "An Hour Up", text: "An hour in the air.", test: (s) => s.time >= 3600 },
  { id: "rich", name: "Deep Pockets", text: "Hold 300 shine.", test: (s) => s.shine >= 300 },
  { id: "spark", name: "Collector", text: "Gather 60 sparks.", test: (s) => s.got.reduce((a, b) => a + b, 0) >= 60 },
];
