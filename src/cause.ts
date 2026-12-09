/** Why a run ended, and what to do about it. One line each. */
export interface Cause {
  what: string;
  tip: string;
}

export const CAUSES: Record<string, Cause> = {
  spire: { what: "You hit a spire", tip: "Spires rise from the ground. Fly over or around them." },
  orbit: { what: "Orbiting spikes got you", tip: "They circle a point. Wait for the gap." },
  mine: { what: "A mine caught you", tip: "Mines drift toward you. Keep moving, never hover." },
  float: { what: "You hit a drifting rock", tip: "They hang in the air and bob. Fly around or over." },
  curtain: { what: "You crossed a light curtain", tip: "Curtains blink. Cross when they go dark." },
  wall: { what: "You hit something solid", tip: "Towers, buildings and crystals are solid. Trees and posts only break." },
  hush: { what: "The Hush reached you", tip: "It comes when you linger. Keep flying, or rest in a lit lantern's glow." },
  caught: { what: "The Wardens caught you", tip: "Smashing things raises heat. Outrun them or shelter by a lit lantern." },
  drone: { what: "A drone hit you", tip: "Turn away from them. The orange ones dive." },
  bolt: { what: "A drone shot you", tip: "Shots are aimed ahead of you. Change direction." },
  light: { what: "The searchlight saw you", tip: "Stay out of the red cones. F throws a decoy." },
  colossus: { what: "The Colossus caught you", tip: "Never stop. Keep your speed up." },
  well: { what: "You fell into a gravity well", tip: "Skim the rim for a slingshot. Never aim at the dark core." },
  champion: { what: "The champion's dash hit you", tip: "Sidestep when it flashes." },
};

export const causeOf = (kind: string): Cause => CAUSES[kind] ?? { what: "The run ended", tip: "Steer clear of whatever glows red." };

/** Field guide rows: what each key does, per craft. */
export const CONTROLS: { craft: string; keys: string }[] = [
  { craft: "Flight", keys: "Mouse or A D steer · W dive · S climb · Space gust · Shift slow" },
  { craft: "Racing, Courier, Escape", keys: "W throttle · S brake · A D steer · Space gust" },
  { craft: "Gunship", keys: "Steer as flight · F fire (locks the nearest) · Space gust" },
  { craft: "Stealth", keys: "A D steer · Shift crawl · F decoy" },
  { craft: "Every world", keys: "F fires a pulse that breaks mines and spikes. Fly to the white beacon for a checkpoint" },
  { craft: "Slow Orbit", keys: "Skim the rim of a gravity well to slingshot. The dark core ends the run" },
  { craft: "Ember Spine", keys: "F breathes fire. Fly at a brazier to light it" },
  { craft: "On foot", keys: "V lands (fly low) and takes off · W S walk · A D turn · Space jump · Shift run" },
  { craft: "Any world", keys: "R rewind · C camera · J journal · M sound" },
];

export const DANGERS: string[] = [
  "Solid: towers, buildings, crystals, spires",
  "Moving: mines, orbiting spikes, light curtains",
  "Hunters: Wardens, drones, the Hush, the Colossus",
  "Breakable: trees, posts. They slow you and raise heat",
];
