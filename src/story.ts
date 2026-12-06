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
      name: "The Weather",
      lines: ["There you are. I was between two ideas.", "I am what is left when every story is told once. Quiet, mostly. Polite about it.", "Six lanterns relit. That is a lot of someone's attention."],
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
  "Six worlds answered. The weather leans in.",
  "Paper learned to fold itself toward morning.",
  "The marsh hums in a key it never had before.",
  "Glass remembers the colour of every sky it held.",
  "The library reads itself aloud, finally, in order.",
  "The dunes keep time. Time, for once, keeps them.",
  "The canals run neon over water that dreams of rain.",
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
