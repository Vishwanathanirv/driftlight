/** Contracts: a chain of four named jobs in every world. Each is harder than the last and pays more. */
export interface Contract {
  title: string;
  brief: string;
  /** A job id the world's verse offers. */
  job: string;
  /** 0 easy .. 1 hard: shortens the clock. */
  diff: number;
}

export const PER_WORLD = 4;

const C = (title: string, brief: string, job: string, diff: number): Contract => ({ title, brief, job, diff });

/** Indexed like PLACES. The Still Point has none. */
export const CONTRACTS: Contract[][] = [
  [C("First Fold", "Fly the paper rings before they dry.", "hoops", 0), C("Crease Code", "Learn the pattern. Repeat it.", "sequence", 0.3), C("Paper Wire", "Rings through a minefield.", "gauntlet", 0.6), C("The Origami Run", "A longer course, a shorter clock.", "hoops", 1)],
  [C("Lantern Lap", "One lap through the reeds.", "race", 0), C("Will-o-Wisp", "Keep the light in reach.", "chase", 0.3), C("Bog Rival", "Dodge the dash. Strike the gap.", "duel", 0.5), C("Midnight Grand Prix", "Faster, tighter, no slack.", "race", 1)],
  [C("Shard Sweep", "Clear the drones from the orchard.", "gunship", 0), C("Mirror Tail", "Stay on the runner.", "chase", 0.3), C("Hold the Orchard", "Plant turrets. Keep the light.", "defend", 0.6), C("Glass Storm", "More drones, less time.", "gunship", 1)],
  [C("Overdue", "Three tomes. Stay out of the light.", "stealth", 0), C("Index of Light", "Read the pattern in the rings.", "sequence", 0.3), C("Special Delivery", "Two drops across the stacks.", "courier", 0.5), C("The Restricted Shelf", "Same tomes. The guards are awake.", "stealth", 1)],
  [C("Tick Tock", "Outrun the Colossus.", "escape", 0), C("Gear Grand Prix", "Through the cogs, flat out.", "race", 0.3), C("Foreman's Challenge", "A duel on the factory floor.", "duel", 0.6), C("Last Hour Run", "It is faster now.", "escape", 1)],
  [C("Night Shift", "Pick up, drop off, beat the clock.", "courier", 0), C("Koi Chase", "The runner knows every alley.", "chase", 0.3), C("Block Defence", "Hold the light on the roof.", "defend", 0.6), C("Rush Hour", "Three stops, no traffic mercy.", "courier", 1)],
  [C("Debris Field", "Thread the wreckage.", "hoops", 0), C("Comet Tail", "Ride a comet's wake.", "chase", 0.3), C("Signal Lock", "Match the beacons in order.", "sequence", 0.5), C("Hold the Station", "Three waves, low gravity.", "defend", 1)],
  [C("Ash Hunt", "Burn the drones from the ridge.", "gunship", 0), C("Ember Run", "Rings above the lava.", "gauntlet", 0.3), C("Wyrm's Trial", "A duel with something old.", "duel", 0.6), C("Dragonfire", "Every drone, one breath.", "gunship", 1)],
  [],
];

CONTRACTS.splice(8, 0,
  [C("First Stroke", "One lap along the brush line.", "race", 0), C("Wet Ink", "Pick up and drop before it dries.", "courier", 0.3), C("Ghost Line", "Stay on the runner's trail.", "chase", 0.5), C("The Last Character", "The fastest line through the garden.", "race", 0.8)],
  [C("Curtain Call", "Fly the light rings.", "hoops", 0), C("Hold the Glow", "Keep the aurora lit.", "defend", 0.3), C("Northern Duel", "A duel in the cold.", "duel", 0.55), C("Midnight Sun", "Rings, faster, through the glow.", "hoops", 0.85)],
);

CONTRACTS.splice(10, 0,
  [C("First Glint", "One lap between two suns.", "race", 0), C("Mirage Tail", "Follow the one that casts a shadow.", "chase", 0.3), C("Silver Escape", "Outrun the heat wall.", "escape", 0.55), C("Noon Twice", "The fastest lap under both suns.", "race", 0.8)],
  [C("Opening Bell", "Fly the rings through the stalls.", "hoops", 0), C("Rush Order", "Pick up and drop before dusk.", "courier", 0.3), C("Haggle Code", "Read the price pattern.", "sequence", 0.55), C("Closing Time", "Two drops, one bell.", "courier", 0.8)],
);

export const contractReward = (n: number): number => 30 + 20 * n;
