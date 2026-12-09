/**
 * The writing. Everything here is original: no character, line or place is taken from anyone's work.
 * Each place has one Keeper who talks, six Landmarks that are found by flying close, and a few whispers.
 */

export interface Reply {
  label: string;
  reply: string;
}

export interface Keeper {
  name: string;
  lines: string[];
  ask: string;
  replies: [Reply, Reply];
  gift: string;
}

export interface Landmark {
  title: string;
  text: string;
}

export interface Lore {
  keeper: Keeper;
  landmarks: Landmark[];
  whispers: string[];
}

export const LORE: Lore[] = [
  {
    keeper: {
      name: "Miss Crease",
      lines: ["Oh. A courier. How lovely. Nobody has been delivered to in ages.", "I was a letter once. Never found the address, so I became the post office.", "The lantern on the hill went out. Everything stopped being interesting at once."],
      ask: "What should I do about the lantern?",
      replies: [
        { label: "Gather the sparks", reply: "Quite so. Sparks are only ideas that have not been folded yet." },
        { label: "Fly the old gates", reply: "Ah. The gates remember being a parade. Give them one." },
      ],
      gift: "Take this. It is the corner of a very good idea.",
    },
    landmarks: [
      { title: "The Crane That Stayed", text: "Every crane left. This one said wind was overrated. It is lying, and it knows." },
      { title: "Lighthouse of Folded Maps", text: "It lights nothing. It points, patiently, at everywhere else." },
      { title: "Staircase to Page Two", text: "Nobody has climbed it. The ending is rumoured to be a different staircase." },
      { title: "Boat With No Sea", text: "Complete in every way except one, which it mentions often." },
      { title: "A Very Large Staple", text: "Holds the sky to the horizon. Do not ask what happens if it lets go." },
      { title: "The Unfinished Whale", text: "Left half-folded. It is, by all accounts, relieved." },
    ],
    whispers: ["The sea is one long sheet. Mind the creases.", "Cranes migrate by unfolding southward.", "A hill clears its throat. It was only a crease.", "Nobody has seen the pencil that drew the horizon."],
  },
  {
    keeper: {
      name: "Mother Wick",
      lines: ["Shh. Hear that? That is the dark being comfortable.", "We do not sleep here. We glow a little less and call it dreaming.", "The big lantern went cold. A cold lantern makes the whole marsh feel watched."],
      ask: "Why is the marsh humming?",
      replies: [
        { label: "Hum back", reply: "Oh, you have a lovely voice. Terrible. Lovely." },
        { label: "Ask it to stop", reply: "It cannot stop. It is the sound of being glad." },
      ],
      gift: "Carry a little of my light. It is mostly manners.",
    },
    landmarks: [
      { title: "The Mushroom Choir", text: "Seven caps, one note, held for a century. They are very proud." },
      { title: "Pond That Remembers Faces", text: "Lean in. It returns yours, but slightly kinder." },
      { title: "Bridge of Held Breath", text: "Cross it without exhaling. Nobody has. Everybody insists." },
      { title: "The Tree That Is Mostly Door", text: "It opens onto more tree." },
      { title: "Frog Cathedral", text: "The acoustics are astonishing. The sermon is mostly ribbit, and it is enough." },
      { title: "A Lantern Asleep in Its Bed", text: "Please do not wake it. It has worked so hard at being a mushroom." },
    ],
    whispers: ["The reeds keep a rumour going. It changes hourly.", "Something small just forgave you.", "The fireflies have a union.", "Step lightly. The ground is only agreeing to be ground."],
  },
  {
    keeper: {
      name: "The Orchardist",
      lines: ["Everything here blooms once and keeps it forever. We are terribly sentimental.", "That tree is my best morning. That one is a Tuesday I would rather forget. Both are preserved.", "The lantern clouded over. Our memories are going dull at the edges."],
      ask: "Which one is your morning?",
      replies: [
        { label: "The bright one", reply: "Yes. Everyone says that. Ask about the Tuesday some time." },
        { label: "The Tuesday", reply: "You are the first to ask. Thank you. I will be unbearable for days." },
      ],
      gift: "Hold this. A small clear thing. It will do for hope.",
    },
    landmarks: [
      { title: "Tree of Last Mornings", text: "Every leaf is a sunrise somebody meant to watch." },
      { title: "The Pear That Is a Lens", text: "Look through it. The orchard appears slightly more forgiving." },
      { title: "Hall of Small Thunders", text: "Thunder, bottled young. It still sulks." },
      { title: "Chandelier With No Ceiling", text: "Hangs from a decision nobody made." },
      { title: "Orchard of Apologies", text: "Each fruit is a sorry that arrived late and ripened anyway." },
      { title: "The Lake That Declined", text: "It chose not to reflect. You are welcome to try again later." },
    ],
    whispers: ["A pear somewhere just refracted a rumour.", "The light here is on loan from the future.", "Do not knock. It will ring for an hour.", "Every tree is a photograph that kept growing."],
  },
  {
    keeper: {
      name: "The Last Indexer",
      lines: ["Careful. You are standing between two footnotes.", "Every book here is true on exactly one page. I know which. I am not telling.", "The lamp that read the stories aloud went dark. Now the shelves just mutter."],
      ask: "Can you point me at the right page?",
      replies: [
        { label: "Yes, please", reply: "Page 112. Of everything. Good luck." },
        { label: "No, surprise me", reply: "Splendid. That is how books were meant to be read." },
      ],
      gift: "An index of one entry. It is you. Do not lose your place.",
    },
    landmarks: [
      { title: "The Shelf That Reads Back", text: "It has opinions about your taste. Gently expressed, relentlessly." },
      { title: "Catalogue of Unasked Questions", text: "Forty drawers. All of them are slightly ajar." },
      { title: "A Door Labelled Also", text: "Behind it: more, but politely." },
      { title: "The Reading Lamp Nobody Owns", text: "It lights whoever sits down. It does not ask who." },
      { title: "Wing of Unfinished Endings", text: "Quiet, on purpose. Several are still deciding." },
      { title: "Dust, Collected", text: "Four centuries of it, alphabetised. It is the most honest book." },
    ],
    whispers: ["A book somewhere is flying home to its shelf.", "Silence is shelved under S, and it is heavily borrowed.", "Someone sneezed in 1604 and the echo is still arriving.", "The salt keeps every word it is told."],
  },
  {
    keeper: {
      name: "Tock",
      lines: ["Welcome. You are four minutes early, or forty years late. We hold both.", "We make time here and ship it out in small crates. Quality control is a pigeon.", "The great escapement slipped when the lantern failed. Tuesdays have been arriving in pairs."],
      ask: "Can the clock be fixed?",
      replies: [
        { label: "Wind it", reply: "Gently. It is a clock, not a rumour." },
        { label: "Let it run wild", reply: "A bold position. I will ask the pigeon." },
      ],
      gift: "A spare minute. Please spend it on something you will forget fondly.",
    },
    landmarks: [
      { title: "The Tower That Keeps Yesterday", text: "Neatly boxed, labelled, slightly warm." },
      { title: "Gear Garden", text: "Everything turns at its own pace. Nothing is late. Nothing is early. It is unbearable." },
      { title: "Spare Minutes (Do Not Touch)", text: "Somebody touched. The sign has been updated." },
      { title: "Cuckoo, Colossal", text: "It announces the hour once a year, and the year is always a surprise." },
      { title: "The Escapement", text: "Each tick lets one second escape. They are not caught. They are not chased." },
      { title: "Winding Key, Lost", text: "The size of a ship. The lock is somewhere behind you." },
    ],
    whispers: ["Tick. Tick. That one was early. We are looking into it.", "A cog turned a little quicker. Gossip travels in gear ratios.", "Somewhere a minute is being unpacked.", "Brass remembers every hand that polished it."],
  },
  {
    keeper: {
      name: "Koi 9",
      lines: ["Hi. I am a hologram of a fish. Please do not ask me to be real, it is a whole thing.", "It has been raining since someone said later. Nobody ever said when.", "The great sign went out. Now the whole city is just thinking."],
      ask: "What are you made of?",
      replies: [
        { label: "Light, mostly", reply: "And rent. Do not forget the rent." },
        { label: "Ads", reply: "Rude. Accurate. I am keeping that." },
      ],
      gift: "Here is a small glow. It is not for sale. Everything else is.",
    },
    landmarks: [
      { title: "Noodle Shrine to No God in Particular", text: "The offering is soup. The blessing is that it arrives hot." },
      { title: "The Billboard That Dreams in Ads", text: "At night it advertises things that do not exist yet. They sell out." },
      { title: "Rooftop Garden for Nobody", text: "Immaculate. It is for nobody. It is exactly for nobody." },
      { title: "Lost and Found (Everything)", text: "One umbrella, forty thousand hours, a small sunrise." },
      { title: "The Last Payphone", text: "It rings only for wrong numbers. They are the good ones." },
      { title: "Vending Machine of Small Miracles", text: "Exact change is a feeling. Insert one." },
    ],
    whispers: ["Rain falls upward on the thirtieth floor. Nobody checks.", "A sign flickers: OPEN. Another answers: MAYBE.", "The canals are paying attention.", "Somewhere a window lights up for you specifically, and then explains it was a coincidence."],
  },
  {
    keeper: {
      name: "Pilot Ansa",
      lines: ["Signal received. Four hundred years late, but received.", "Gravity left first. The lantern stayed, out of stubbornness.", "I have been counting the stars since. I keep losing count on purpose."],
      ask: "How do I light it again?",
      replies: [
        { label: "Gather the drifting dust", reply: "Dust remembers being a star. Follow the glitter, it knows the way." },
        { label: "Fly the beacon rings", reply: "Ring after ring, the way a clock learns what time is." },
      ],
      gift: "Take this. A minute I saved. Spend it on something slow.",
    },
    landmarks: [
      { title: "The Last Spacesuit", text: "Still waving. Nobody has told it the shift is over." },
      { title: "A Window With No Ship", text: "It looks out on exactly one star. It has opinions about it." },
      { title: "Orbit Without a Planet", text: "Circling out of habit. Very graceful about it." },
      { title: "The Quiet Antenna", text: "Listening for a voice it already heard once, and kept." },
      { title: "Garden Under Glass", text: "One tomato, enormous, at peace." },
      { title: "The Clock That Slowed", text: "Near the big dark, an hour is a generous thing." },
    ],
    whispers: ["Out here an hour can be a long breath.", "The dark is not empty. It is saving room.", "Somewhere a planet is practising its sunrise.", "Do not look for the end of the quiet. It looks for you."],
  },
  {
    keeper: {
      name: "Old Cinder",
      lines: ["Little courier. You smell of rain. I have not smelled rain since the sky was mine.", "They say my kind are gone. We are only sleeping slowly.", "The lantern is my last coal. I would very much like it kept."],
      ask: "Will you carry me, then?",
      replies: [
        { label: "Fly with me", reply: "Ha. Then hold on. I do not take corners politely." },
        { label: "Rest, I will carry the light", reply: "Kind. Rare. I will remember it for a century or two." },
      ],
      gift: "Take a scale. It is warm. It will stay warm.",
    },
    landmarks: [
      { title: "The Spine", text: "A ridge that is, on reflection, a back. Do not step on it." },
      { title: "Rib Cathedral", text: "Someone built a church inside a sleeping chest. It hums." },
      { title: "Lava Falls", text: "The river here is the wrong colour and entirely sure of itself." },
      { title: "Obsidian Mirror", text: "Shows you the courier you will be. Slightly taller." },
      { title: "The Hoard That Wasn't", text: "Gold, once. Now mostly stories, which weigh less and shine more." },
      { title: "Egg, Warm", text: "Do not wake it. Do not tell it it is late." },
    ],
    whispers: ["Warm air rises. So do you, if you ask nicely.", "A wing-shadow crosses the valley and does not belong to anyone you can see.", "Somewhere below, a mountain turns over in its sleep.", "Smoke writes small letters on the sky. Mostly apologies."],
  },
  {
    keeper: {
      name: "The Weather",
      lines: ["There you are. I was between two ideas.", "I am what is left when every story is told once. Quiet, mostly. Polite about it.", "Eight lanterns relit. That is a lot of someone's attention."],
      ask: "Will it rain again?",
      replies: [
        { label: "I hope so", reply: "Good. A world needs something to complain about." },
        { label: "Only gently", reply: "Noted. I will put it in the forecast of everything." },
      ],
      gift: "Take the whole sky. Return it when you are done.",
    },
    landmarks: [
      { title: "The Pause", text: "Stand here and everything waits for you to finish your thought." },
      { title: "Arch of Maybe", text: "Walk through and be a little more likely." },
      { title: "A Chair, Facing Out", text: "For whoever finally gets to sit." },
    ],
    whispers: ["The quiet here is not empty. It is listening.", "Every place you passed is still turning, softly, in the dark.", "Wind, rehearsing."],
  },
];

export const PROLOGUE = ["The lanterns went out, one by one.", "Each kept a world telling its story.", "You are the last courier of weather. Fly."];

export const ENDING = [
  "The first lantern was never a lamp. It was a question.",
  "Eight worlds answered. The weather leans in.",
  "Paper learned to fold itself toward morning.",
  "The marsh hums in a key it never had before.",
  "Glass remembers the colour of every sky it held.",
  "The library reads itself aloud, finally, in order.",
  "The dunes keep time. Time, for once, keeps them.",
  "The canals run neon over water that dreams of rain.",
  "In the slow orbit, the last hour finally finished its sentence.",
  "Under the mountain, something very large exhaled, and the whole spine glowed.",
  "And the Hush, that long listening, hears the lanterns and has nothing left to say.",
  "All of it lit, at once, and no one hurried it.",
  "Fly on. The courier's work is never done, and never lonely.",
];

export const HINTS = {
  steer: "Lean to steer. Dive to gather speed.",
  boost: "Hold Space to gust.",
  spark: "Sparks refill your gust.",
  gate: "Fly through the lit ring.",
  keeper: "Someone is waiting. Fly close and slow.",
};

/** Short lines for the small moments. */
export const CHEERS = ["Clean.", "Nicely threaded.", "Smooth.", "There it is.", "Effortless.", "Lovely line."];

/** The multiverse frame: one caption per universe, in the voice of a comic narrator. Original writing. */
export const SEAM = {
  prologue: "Every universe has a seam. Yours is fraying. You are the courier who can cross it.",
  epilogue: "Nine seams, stitched. The weather listened. Somewhere, a very patient hand folds the next world.",
};

export const ARRIVALS: string[] = [
  "The seam is loudest here: a world folded by someone who ran out of time.",
  "The dark is warm and the lanterns remember being people.",
  "Glass trees, and every one of them is listening.",
  "A library with no walls, only shelves and a lot of patience.",
  "Gears that keep time for a clock nobody can find.",
  "The city never stops raining, and the signs never stop arguing.",
  "Gravity is optional here. The wells are not.",
  "A dragon's spine, and the fire still means it.",
  "Where every seam meets. Pull the thread.",
];

/** The campaign: eight seams to stitch, then the Still Point. Each world has an act title, what is wrong, and what it feels like when it holds. */
export interface Chapter {
  act: string;
  wrong: string;
  held: string;
}

export const CHAPTERS: Chapter[] = [
  { act: "Act I · The Crease", wrong: "The first seam is splitting. Fill it with sparks", held: "The crease closes. Somewhere, a page turns." },
  { act: "Act II · The Hum", wrong: "The marsh has gone quiet in the wrong places", held: "The hum comes back, a little off key, which is how you know it is real." },
  { act: "Act III · The Echo", wrong: "The orchard hears two of everything", held: "One echo, finally. It sounds relieved." },
  { act: "Act IV · The Margin", wrong: "The shelves are shedding their stories", held: "The last book finds its page and shuts, content." },
  { act: "Act V · The Missed Beat", wrong: "The clocks disagree about now", held: "Every gear lands on the same tick. For one second, it is the same hour everywhere." },
  { act: "Act VI · The Static", wrong: "The signs flicker between three versions of the city", held: "The rain agrees with itself. The signs go home." },
  { act: "Act VII · The Drop", wrong: "Gravity is leaking out of the sky", held: "The wells settle. Up is up again, mostly." },
  { act: "Act VIII · The Ember", wrong: "The spine is cooling from the inside", held: "The fire remembers its name." },
  { act: "Final Act · The Still Point", wrong: "Every thread meets here", held: "Nothing left to stitch. Fly anyway." },
];

// The Ink Gardens and the Aurora Reach sit before the Still Point.
LORE.splice(8, 0,
  {
    keeper: {
      name: "Old Sumi",
      lines: ["Quiet. The paper is still wet.", "Everything here was drawn once and never corrected.", "The big gate lost its red. Without red, nothing here knows where to stop."],
      ask: "Who drew the hills?",
      replies: [
        { label: "Ask the brush", reply: "The brush forgot. That is why the hills are so confident." },
        { label: "Offer a stroke", reply: "Lovely. Only do not lift. A lifted line is a lie." },
      ],
      gift: "Take this. One drop of the good black.",
    },
    landmarks: [
      { title: "The Torii That Left", text: "Only its shadow stayed. The shadow is very proud." },
      { title: "Mountain in Three Lines", text: "A fourth would be showing off." },
      { title: "The Unsigned Wave", text: "Great art. Nobody will confess." },
      { title: "Ink Well, Bottomless", text: "Dropped a stone to measure it. Heard a gasp, not a splash." },
      { title: "A Spot of Red", text: "The only colour for a thousand miles, and it is sure it is the main character." },
      { title: "Brushstroke Bridge", text: "Crosses nothing. Crossing it counts anyway." },
    ],
    whispers: ["Never lift the brush.", "White is not empty. It is room.", "The hills are only as old as the last drying.", "A line drawn fast looks sure of itself."],
  },
  {
    keeper: {
      name: "Keeper Vael",
      lines: ["Look up. No, higher. There.", "The sky here is the only thing that moves on purpose.", "It stopped mid-sweep. Somebody should ask why, politely."],
      ask: "Why did the lights go still?",
      replies: [
        { label: "Ask the sky", reply: "It said it was resting. It lied. A lovely lie." },
        { label: "Sing to it", reply: "Off key. It likes that. It will sing back." },
      ],
      gift: "A little cold. It keeps.",
    },
    landmarks: [
      { title: "The Frozen Applause", text: "A crowd of ice, caught mid-clap." },
      { title: "Glacier With Opinions", text: "Moves one inch a year, mostly in disagreement." },
      { title: "Aurora Seed", text: "A spark the sky dropped. Warm, and a little embarrassed." },
      { title: "The Silent Observatory", text: "Telescopes pointed at each other, politely." },
      { title: "Frost Cathedral", text: "Built by no one, in a hurry." },
      { title: "Snowfall Clock", text: "Counts every flake. Is at a very large number." },
    ],
    whispers: ["Cold is just slow heat.", "The lights bend toward kindness.", "Ice remembers footprints longer than you do.", "Listen: the silence has a pitch."],
  },
);
ARRIVALS.splice(8, 0, "Pale hills, one red gate, and a brush that has not lifted since morning.", "A sky that moves on purpose, over ice that waits.");
CHAPTERS.splice(8, 0,
  { act: "Act IX · The Blot", wrong: "A drop of ink is spreading the wrong way", held: "The line finds its end. The paper sighs, relieved." },
  { act: "Act X · The Hush", wrong: "The lights have stopped mid-sweep", held: "The sky resumes, a little shy." },
);

/** One secret in every world, found like a landmark but farther out, and worth shine. */
const SECRETS: [string, string][] = [
  ["The Folded Door", "Behind the last crease. It opens only inward, which is rude."],
  ["The Quiet Lantern", "The one lantern that never hummed. It was listening."],
  ["The Seventh Reflection", "Every tree has six. This one saved a spare."],
  ["The Unshelved Book", "It is not on any shelf. It is, however, extremely well read."],
  ["The Thirteenth Hour", "It sits between two ticks, rarely visited, never late."],
  ["The Sign That Whispers", "Every sign shouts. This one waited for you to come close."],
  ["The Still Well", "A gravity well that gave up. It is very relaxed about it."],
  ["The Cold Ember", "The only coal on the ridge that is not hot. It is saving itself."],
  ["The Unbrushed Corner", "A square of paper nobody has drawn on. It is almost too brave."],
  ["The Blue Silence", "Where the lights go to rest. Do not wake them. Wave."],
];
SECRETS.forEach(([title, text], i) => LORE[i].landmarks.push({ title, text }));

// The Mirror Dunes and the Sky Market, before the Still Point.
LORE.splice(10, 0,
  {
    keeper: {
      name: "Aunt Glint",
      lines: ["Two suns, and neither will say which one is real.", "Do not look for shadows. Look for the one that blinks first.", "The oasis moved. It does that when it is tired of being found."],
      ask: "Which sun is real?",
      replies: [
        { label: "Pick the left", reply: "Bold. Wrong, but bold." },
        { label: "Pick neither", reply: "Ah. A student." },
      ],
      gift: "A thimble of cool. Do not drink it all.",
    },
    landmarks: [
      { title: "The Silver Well", text: "Bottomless, and unusually polite about it." },
      { title: "Glasswalk Dune", text: "Footprints last here. They are shown to visitors." },
      { title: "The Second Sun's Chair", text: "Empty. Slightly warm. Do not sit." },
      { title: "Mirage Oasis", text: "Real on Tuesdays." },
      { title: "Salted Compass", text: "Points at whichever sun is winning." },
      { title: "Heatwave Chapel", text: "Built from shimmer, by nobody, in a hurry." },
      { title: "The Shadow That Stayed", text: "Everything here is reflected. This is the thing doing the reflecting." },
    ],
    whispers: ["Silver is just sand that practised.", "The horizon is a rumour you can ride into.", "Two suns means a double dawn, and double regrets.", "Shade here is on loan."],
  },
  {
    keeper: {
      name: "Madam Tally",
      lines: ["Browse freely. Anything you break, you are now selling.", "Every stall hangs from a rope, and every rope hangs from a rumour.", "The bell stopped. Nobody wants to be the one to ring it."],
      ask: "Who rings the bell?",
      replies: [
        { label: "Offer to ring it", reply: "A volunteer. How rare. How suspicious." },
        { label: "Ask the price", reply: "Everything. Pay in stories." },
      ],
      gift: "A small receipt for something you cannot remember buying.",
    },
    landmarks: [
      { title: "The Hanging Stall", text: "Sells ropes. Hangs by one." },
      { title: "Lantern Auction", text: "Going once. Going twice. Gone, for no reason." },
      { title: "The Bargain Cloud", text: "Everything is half off, because half of everything is missing." },
      { title: "Brass Scales", text: "They weigh your mood. Today you are heavy with maybe." },
      { title: "Spice Kite", text: "Smells of far places and honest mistakes." },
      { title: "Bell Tower, Unrung", text: "The bell is waiting for someone brave or rude." },
      { title: "The Free Stall", text: "The one stall that gives things away. It is deeply unpopular." },
    ],
    whispers: ["Prices rise with the wind.", "Never haggle with a cloud.", "The best deals fall off the back of a balloon.", "Count your ropes."],
  },
);
ARRIVALS.splice(10, 0, "Silver sand, two suns, and a horizon that answers back.", "A market in the sky, and the sky is open late.");
CHAPTERS.splice(10, 0,
  { act: "Act XI · The Glare", wrong: "Both suns are rising at once", held: "One sun yields. The shadows line up, relieved." },
  { act: "Act XII · The Bell", wrong: "The closing bell is stuck between rings", held: "The bell rings. Every stall exhales." },
);
