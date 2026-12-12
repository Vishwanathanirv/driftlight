import * as THREE from "three";
import { Craft, Rig, V_MAX, type CamMode, type Input } from "./craft";
import { buildForms } from "./forms";
import { Events, type Ctx } from "./events";
import { Missions, gigText } from "./missions";
import { LENSES, applyLens, variantsFor, type Variant } from "./director";
import { Hazards } from "./hazards";
import { Companion } from "./companion";
import { Warp } from "./warp";
import { Jobs } from "./jobs";
import { VERSES } from "./verses";
import { Portal } from "./portal";
import { Police } from "./police";
import { causeOf } from "./cause";
import { CONTRACTS, PER_WORLD, contractReward } from "./contracts";
import { dailySeed, today, useSlot } from "./save";
import { disposeTree } from "./dispose";
import { UPGRADES, aegisRecharge, buy, coolRate, cutRate, gustRate, level, rewindRecharge, rewindSeconds } from "./upgrades";
import { MARKS } from "./marks";
import { Env } from "./env";
import { Post } from "./post";
import { Terrain, makeWater } from "./terrain";
import { Ambient, Bursts } from "./fx";
import { PLACES, PLACE_COUNT, SEA, STILL, WORLD_R, dominant, groundHeight, setWorldSeed, weights } from "./places";
import { Mech, DEST } from "./mech";
import { Props, clarity, clock } from "./props";
import { Game, NEED, type Hooks } from "./game";
import { UI, type Marker } from "./ui";
import { Sound } from "./audio";
import { Boons } from "./boons";
import { loadOpts, saveOpts } from "./opts";
import { Guardian } from "./guardian";
import { Coins } from "./coins";
import { liveryColor, transact } from "./shop";
import { EchoRecorder, decodeEcho, echoAt, encodeEcho, type EchoPose } from "./echo";
import { CHAPTERS, ENDING, HINTS, LORE, CHEERS } from "./story";
import { GATES, SECRET, beaconPos, keeperPos } from "./layout";
import { fresh, load, store, type Save } from "./save";
import { angDiff, clamp } from "./math";

const canvas = document.getElementById("gl") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setClearColor(0x000000);
const scene = new THREE.Scene();
const env = new Env();
scene.add(env.sky, env.sun, env.sun.target, env.hemi);
scene.fog = env.fog;
const terrain = new Terrain();
const props = new Props();
const water = makeWater();
const bursts = new Bursts();
const ambient = new Ambient();
scene.add(terrain.group, props.group, water.mesh, bursts.points, ambient.points, ambient.lines);
const craft = new Craft();
const rig = new Rig();
rig.reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const body = buildForms(new THREE.Color(PLACES[0].accent));
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
scene.add(body.group, body.scarf, shadow);
const opts = loadOpts();
const post = new Post(renderer, opts.low ? 2 : 4);
const hazards = new Hazards(bursts);
const police = new Police(bursts);
let smashCd = 0;
let sirenT = 0;
let lastStars = 0;
const wick = new Companion(new THREE.Color(PLACES[0].accent));
scene.add(hazards.group, wick.group, police.group);
import { BreakPacer, commercial, gameplay, portal, rewarded, rewardedAvailable } from "./ads";
import { CARD_H, CARD_W, drawCard } from "./card";
import { paceCalm } from "./pace";
import { advance as advanceStreak, loadStreak, saveStreak } from "./streak";
import { WAYS_PER_WORLD, WAY_R, makeWaystone, wayPos, type Waystone } from "./waystones";
const HULL = 1;
let hull = HULL;
let invulnT = 0;
let hurtLock = 0;
let aegis = 1;
let inDaily = false;
let combo = 0;
let comboT = 0;
const boons = new Boons();

// ---------------------------------------------------------------- the Time-Echo
const echoRec = new EchoRecorder();
let echoPrev: number[] | null = null;
const readKey = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeKey = (k: string, v: string): void => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};
echoRec.load(decodeEcho(readKey("driftlight.echo.cur")));
echoPrev = decodeEcho(readKey("driftlight.echo.prev"));
function saveEcho(): void {
  if (echoRec.pts.length >= 50) writeKey("driftlight.echo.cur", encodeEcho(echoRec.pts));
}
/** A new journey: the one you just finished becomes the echo, and a fresh path starts. */
function rotateEcho(): void {
  saveEcho();
  if (echoRec.pts.length >= 50) {
    echoPrev = echoRec.pts.slice();
    writeKey("driftlight.echo.prev", encodeEcho(echoPrev));
  }
  echoRec.clear();
  writeKey("driftlight.echo.cur", "[]");
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveEcho();
});
window.addEventListener("pagehide", saveEcho);
const echoBody = new THREE.Group();
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.4, 6), mat);
  hull.rotation.x = Math.PI / 2;
  echoBody.add(hull);
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0.05, 1.6, -4.2, 0.35, -1.4, 0, 0.05, -0.9, 0, 0.05, 1.6, 0, 0.05, -0.9, 4.2, 0.35, -1.4]), 3));
  echoBody.add(new THREE.Mesh(wg, mat));
  echoBody.scale.setScalar(1.5);
  echoBody.visible = false;
  scene.add(echoBody);
}
// ---------------------------------------------------------------- guardians, coins, the shop
const guardian = new Guardian();
const coins = new Coins();
scene.add(guardian.group, guardian.ring, coins.group);
let guardWorld = -1;
const GUARD_NAMES = ["Fold-Wraith", "Wick-Eater", "Glass Choir", "Margin Beast", "Clockwork Tyrant", "Static Saint", "Well-Warden", "Cinder Wyrm", "Blot", "Aurora Shade", "Twin-Sun Mirage", "Bell Ringer", "Stillness"];
function defeatGuardian(): void {
  const i = guardWorld;
  bursts.burst(guardian.pos.x, guardian.pos.y, guardian.pos.z, 60, 60, new THREE.Color(PLACES[Math.max(0, i)].accent));
  if (i >= 0 && !save.deeds.includes(`g:${i}`)) save.deeds.push(`g:${i}`);
  save.shine += 30;
  save.stats.guardians = (save.stats.guardians ?? 0) + 1;
  hazards.clear();
  ui.setBoss(null, 0);
  ui.toast("Guardian down · +30 shine", 3000);
  buzz([30, 40, 70]);
  sound.hit("win");
  flashV = 0.5;
  rig.shake = Math.max(rig.shake, 0.6);
  store(save);
}
function updateGuardian(dt: number): void {
  const pi = dominant(w);
  const ready = playing && !dead && !warp.active && pi < STILL && !save.lit[pi] && save.got[pi] >= NEED[pi] && save.gates[pi] && save.keeper[pi] && !save.deeds.includes(`g:${pi}`);
  if (guardian.active && (!ready || pi !== guardWorld)) {
    guardian.reset();
    ui.setBoss(null, 0);
  }
  if (!guardian.active && ready) {
    const b = beaconPos(pi);
    if ((b.x - craft.pos.x) ** 2 + (b.z - craft.pos.z) ** 2 < 1100 * 1100) {
      guardWorld = pi;
      guardian.spawn(b.x, b.y, b.z, new THREE.Color(PLACES[pi].accent));
      ui.toast(`${GUARD_NAMES[pi] ?? "A Guardian"} wakes · fly through the lit ring`, 3600);
    }
  }
  if (!guardian.active) return;
  guardian.update(dt, craft, time, (x, y, z) => hazards.summon(x, y, z));
  ui.setBoss(GUARD_NAMES[guardWorld] ?? "Guardian", guardian.hp / 12);
  if (invulnT <= 0 && guardian.touches(craft)) hurt("mine", guardian.pos.x, guardian.pos.z);
  if (guardian.weave(craft)) {
    bursts.burst(guardian.pos.x, guardian.pos.y, guardian.pos.z, 18, 30, new THREE.Color(0xffd08a));
    sound.crack();
    buzz(18);
    if (guardian.hit() || (opts.assist && guardian.active && guardian.hit())) defeatGuardian();
    else ui.toast("Ring taken", 600);
  }
}
function updateCoins(dt: number): void {
  const live = playing && !dead && !walker.on && !warp.active && !journalOpen;
  const r = coins.update(dt, craft, time, (x, z) => groundHeight(x, z), live);
  if (r.got > 0) {
    save.shine += r.got * (1 + boons.shineBonus());
    sound.spark(dominant(w), r.chain);
    buzz(8);
  }
  ui.setCoins(save.shine);
}
function applyLivery(): void {
  const lv = liveryColor(save);
  if (!lv) return;
  (body.scarf.material as THREE.MeshBasicMaterial).color.set(lv);
  body.wingMat.color.set(lv);
  body.wingMat.emissive.set(lv);
}

const echoPose: EchoPose = { x: 0, y: 0, z: 0, yaw: 0 };
let echoMet = false;
function updateEcho(dt: number): void {
  const live = playing && !dead && !walker.on && echoPrev !== null && echoAt(echoPrev, save.time, echoPose);
  echoBody.visible = live;
  if (!live) return;
  const gy = Math.max(groundHeight(echoPose.x, echoPose.z), SEA) + 24;
  echoBody.position.set(echoPose.x, Math.max(echoPose.y, gy), echoPose.z);
  echoBody.rotation.y = echoPose.yaw;
  if (echoBody.position.distanceTo(craft.pos) < 45) {
    craft.gust = Math.min(1, craft.gust + dt * 0.06);
    if (!echoMet) {
      echoMet = true;
      ui.toast("Your echo flies with you", 2600);
    }
  }
}
const comboMult = (): number => 1 + Math.min(4, Math.floor(combo / 4)) + boons.shineBonus();
function bump(n: number): void {
  const before = comboMult();
  combo += n;
  comboT = 6;
  const now = comboMult();
  if (now > before) {
    ui.toast(`Combo x${now}`, 1100);
    sound.chirp("happy");
  }
}
/** A journey code: the land, the lenses and the colour of a journey, from one seed. A friend opens the link and flies the same world. */
const codeOf = (seed: number): string => seed.toString(36);
/** A shared world link: open it, start flying, and you are taken straight to that world. */
let pendingWorld: number = (() => {
  const id = new URLSearchParams(location.search).get("world");
  const i = id ? PLACES.findIndex((p) => p.id === id) : -1;
  return i >= 0 && i < STILL ? i : -1;
})();
let pendingSeed: number | null = (() => {
  const j = new URLSearchParams(location.search).get("j");
  const n = j ? parseInt(j.slice(0, 8), 36) : NaN;
  return Number.isFinite(n) && n > 0 && n < 2 ** 31 ? n : null;
})();

function share(): void {
  const gold = Object.values(save.medals).filter((v) => v >= 3).length;
  const lit = save.lit.slice(0, STILL).filter(Boolean).length;
  const row = Array.from({ length: STILL }, (_, i) => (save.lit[i] ? "\u{1F7E1}" : "\u26AB")).join("");
  const text = `Driftlight · ${save.daily || "journey"}\n${row}\n\u{1F525} ${closeTotal} close${streak.days > 1 ? ` \u00B7 day ${streak.days}` : ""}\n${lit}/${STILL} lanterns · ${gold} gold · ${save.marks.length} marks · ${save.stats.deaths ?? 0} falls · ${Math.round(save.time / 60)} min\n${location.origin}${location.pathname}?j=${codeOf(save.seed)}&l=${lensForce}`;
  const done = (): void => ui.toast("Copied", 1600);
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => ui.toast(text.replace("\n", " · "), 6000));
  else ui.toast(text.replace("\n", " · "), 6000);
}
let anchor: { x: number; y: number; z: number; yaw: number } | null = null;
let anchorT = 0;
let missCd = 0;
/** One free hit every so often: the first crash is a close call, never the end. */
let mercyT = 0;
function applyUpgrades(): void {
  craft.gustRate = gustRate(level(save, "gust")) * boons.gustMul();
  police.cool = coolRate(level(save, "cool")) * boons.coolMul();
  craft.cruiseMul = boons.cruiseMul();
  craft.thinLift = boons.thinLift();
}

/** Offer three boons and pause the world until one is taken. */
function draftBoon(title: string): void {
  const o = boons.offer(Math.random);
  if (!o.length || ui.drafting) return;
  freeze = true;
  ui.draft(title, o.map((b) => ({ name: b.name, text: b.text, have: boons.stack(b.id) })), (i) => {
    boons.add(o[i].id);
    applyUpgrades();
    sound.hit("win");
    ui.toast(`${o[i].name} · level ${boons.stack(o[i].id)}`, 2200);
    freeze = false;
  });
}
let dead = false;
let deadT = 0;
let gateCool = 0;
let verseAt = -1;
let verseSeen = false;
let alertT = 0;
let nearD = Infinity;
let prevNear = Infinity;
let closeStreak = 0;
/** A burst of speed and a wider view after a close pass. It fades out by itself. */
let slip = 0;
/** A very short hold on the world, for the moment you leave the ground on foot. */
let holdT = 0;
let closeTotal = 0;

let save: Save = load();
const sound = new Sound();
sound.enabled = save.sound;
setWorldSeed(save.seed);
let game = new Game(save, bursts);
scene.add(game.group);
let variants: Variant[] = variantsFor(save.seed);
let camAuto = false;
let cutT = 9;
let wasBoost = false;
let lastEv: string | null = null;
let curLens = variants[0].lens;
let lensK = 1;
let barsT = 0;
let missions = new Missions(save, (g, text) => {
  sound.hit("win");
  ui.toast(`Gig done · ${text} · +${g.r} shine`, 3200);
});
const EV_CAM: Record<string, CamMode> = { hush: "dutch", rival: "low", wind: "dutch", rift: "dolly", melody: "chase" };

let scale = 1;
let W = 1;
let H = 1;
function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * scale;
  W = Math.max(2, Math.floor(window.innerWidth * dpr));
  H = Math.max(2, Math.floor(window.innerHeight * dpr));
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  post.resize(W, H);
  rig.resize(W, H);
  bursts.setScale(H);
  ambient.setScale(H);
}
window.addEventListener("resize", resize);
resize();

// ---------------------------------------------------------------- input
const keys = new Set<string>();
const input: Input = { steer: 0, pitch: 0, boost: false, slow: false };
let pointerSteer = 0;
let pointerPitch = 0;
let pointers = 0;
let touchBoost = false;
let touchFire = false;
let journalOpen = false;
let playing = false;
let freeze = false;

const ui = new UI(
  {
    begin: (cont, daily) => begin(cont, daily === true),
    share: () => share(),
    postcard: () => void postcard(),
    travelTo: (i) => travelTo(i),
    walk: () => toggleWalk(),
    cam: () => cycleCam(),
    sound: () => {
      save.sound = !save.sound;
      sound.setEnabled(save.sound);
      ui.setSound(save.sound);
      store(save);
    },
    journal: (open) => toggleJournal(open),
    boost: (on) => (touchBoost = on),
    shop: (id) => {
      const r = transact(save, id);
      if (r === "poor") sound.hit("lose");
      else if (r !== "none") {
        sound.hit("win");
        if (r === "bought" && id === "hull") {
          aegis = 1;
          ui.toast("Aegis restored", 1800);
        } else if (r === "bought" && id === "flask") {
          craft.gust = 1;
          ui.toast("Gust filled", 1800);
        } else ui.toast(r === "off" ? "Livery off" : "Livery worn", 1600);
        applyLivery();
        store(save);
      }
      ui.openJournal(save, true, dominant(weights(craft.pos.x, craft.pos.z, w)));
    },
    opt: (key, value) => {
      const o = opts as unknown as Record<string, number | boolean>;
      if (!(key in o)) return;
      o[key] = value;
      saveOpts(opts);
      applyOpts();
      if (key === "low") resize();
    },
    buy: (id) => {
      if (buy(save, id)) {
        sound.hit("win");
        ui.toast(`${UPGRADES.find((u) => u.id === id)?.name} upgraded`, 2000);
        applyUpgrades();
        store(save);
      } else sound.hit("lose");
      ui.openJournal(save, true, dominant(weights(craft.pos.x, craft.pos.z, w)));
    },
    rewind: () => rewind(),
    fire: (on) => {
      touchFire = on;
      if (on && (jobs.active === "stealth" || jobs.active === "defend")) jobs.fire(craft);
      else if (on) breathe();
    },
    choose: (n) => choose(n),
  },
  save,
);
function applyOpts(): void {
  sound.setVolume(opts.vol);
  rig.reduced = opts.reduce;
  document.body.classList.toggle("big", opts.big);
  document.body.classList.toggle("clear", opts.clear);
  clarity.value = opts.clear ? 1 : 0;
  ui.opts = opts;
}
/** A short buzz on phones: coins, hits, Guardians. */
function buzz(ms: number | number[]): void {
  if (!opts.haptics || opts.reduce || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* not allowed */
  }
}
applyOpts();
ui.setSound(save.sound);
if (pendingSeed !== null) window.setTimeout(() => ui.toast("A shared journey is ready · choose New Journey", 5200), 900);

window.addEventListener("keydown", (e) => {
  if (e.repeat || (import.meta.env.DEV && (window as unknown as { __noKeys?: boolean }).__noKeys)) return;
  keys.add(e.code);
  if (ui.drafting) {
    if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") ui.pickDraft(Number(e.code.slice(5)) - 1);
    e.preventDefault();
    return;
  }
  if (playing && (e.code === "Space" || e.code.startsWith("Arrow"))) {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }
  if (!playing) return;
  if (e.code === "KeyC") cycleCam();
  else if (e.code === "KeyL") cycleLens();
  else if (e.code === "KeyJ" || e.code === "Tab") {
    e.preventDefault();
    toggleJournal(!journalOpen);
  } else if (e.code === "Escape") toggleJournal(false);
  else if (e.code === "KeyR") rewind();
  else if (e.code === "KeyP") void postcard();
  else if (e.code === "KeyF" && (jobs.active === "stealth" || jobs.active === "defend")) jobs.fire(craft);
  else if (e.code === "KeyF") breathe();
  else if (e.code === "KeyV") toggleWalk();
  else if (e.code === "KeyM") {
    save.sound = !save.sound;
    sound.setEnabled(save.sound);
    ui.setSound(save.sound);
    store(save);
  } else if (e.code === "KeyI") {
    save.invert = !save.invert;
    store(save);
    ui.toast(save.invert ? "Pitch inverted" : "Pitch normal");
  } else if (e.code === "Digit1") ui.pick(0);
  else if (e.code === "Digit2") ui.pick(1);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
function resetInput(): void {
  keys.clear();
  active.clear();
  pointers = 0;
  pointerSteer = 0;
  pointerPitch = 0;
  touchBoost = false;
}
window.addEventListener("blur", resetInput);
document.addEventListener("visibilitychange", () => {
  sound.suspend(document.visibilityState === "hidden");
  if (document.visibilityState !== "hidden") return;
  resetInput();
  if (playing) {
    save.at = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    store(save);
  }
});
window.addEventListener("pagehide", () => {
  if (playing) {
    save.at = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    store(save);
  }
});
function pointerAxes(e: PointerEvent): void {
  pointerSteer = clamp((e.clientX - window.innerWidth / 2) / (window.innerWidth * 0.22), -1, 1);
  pointerPitch = clamp(-(e.clientY - window.innerHeight * 0.55) / (window.innerHeight * 0.2), -1, 1);
}
const active = new Set<number>();
canvas.addEventListener("pointerdown", (e) => {
  active.add(e.pointerId);
  pointers = active.size;
  pointerAxes(e);
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (pointers > 0) pointerAxes(e);
});
const release = (e: PointerEvent): void => {
  active.delete(e.pointerId);
  pointers = active.size;
  if (pointers === 0) {
    pointerSteer = 0;
    pointerPitch = 0;
  }
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("lostpointercapture", release);

/** The five views worth having. The cinematic director and the odd angles are gone. */
const CHOICE_CAMS: CamMode[] = ["chase", "wide", "low", "cockpit", "top"];
/** Fable is the clearest picture and the default. Each lit lantern opens three more styles. */
let lensForce = (() => {
  const n = Number(new URLSearchParams(location.search).get("l"));
  return Number.isInteger(n) && n >= 0 && n < LENSES.length && new URLSearchParams(location.search).get("j") ? n : 0;
})();
const lensesOpen = (): number => Math.min(LENSES.length, 4 + 3 * game.litCount());
/** L: step through the styles you have opened. */
function cycleLens(): void {
  const open = lensesOpen();
  lensForce = lensForce + 1 >= open ? 0 : lensForce + 1;
  ui.toast(`Style · ${LENSES[lensForce].name} · ${open} of ${LENSES.length} open${open < LENSES.length ? ". Light lanterns for more" : ""}`, 1800);
}
function cycleCam(): void {
  const order: string[] = [...CHOICE_CAMS];
  const i = camAuto ? -1 : order.indexOf(rig.mode);
  const n = order[(i + 1) % order.length];
  camAuto = n === "director";
  if (!camAuto) rig.mode = n as CamMode;
  else cutT = 8;
  save.cam = n;
  ui.setCamLabel(n);
  ui.toast(camAuto ? "Camera · director" : `Camera · ${n}`, 1400);
}

function travelTo(i: number): void {
  if (dead || jobs.active || warp.active || rewinding > 0 || !playing) {
    ui.toast("Not now", 1400);
    return;
  }
  if (i === STILL && game.litCount() < STILL) return;
  toggleJournal(false);
  travel(i);
}

/** The address printed on a card and used in a shared link: this site, plus the world being flown over. */
function worldUrl(place: number): string {
  const u = new URL(location.origin + location.pathname);
  if (place < STILL) u.searchParams.set("world", PLACES[place].id);
  return u.toString();
}

/** A tall picture of where you are. The game's own frame, so no menu or readout is in it. On a phone it opens the share sheet; elsewhere it downloads. */
async function postcard(): Promise<void> {
  if (!playing || dead) {
    ui.toast("Start flying first", 1600);
    return;
  }
  const here = dominant(weights(craft.pos.x, craft.pos.z, w));
  // Draw a fresh frame and copy it in the same turn, before the browser clears the drawing buffer.
  drawFrame();
  const c = document.createElement("canvas");
  c.width = CARD_W;
  c.height = CARD_H;
  const x = c.getContext("2d");
  if (!x) {
    ui.toast("Couldn't make the card on this browser", 2400);
    return;
  }
  const lit = save.lit.slice(0, STILL).filter(Boolean).length;
  drawCard(x, {
    frame: renderer.domElement,
    world: PLACES[here].name,
    line: PLACES[here].line,
    stats: [`${lit} of ${STILL} lanterns`, `${Math.round(save.time / 60)} min airborne`],
    url: worldUrl(here).replace(/^https?:\/\//, ""),
    accent: PLACES[here].accent,
  });
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
  if (!blob) {
    ui.toast("Couldn't make the card on this browser", 2400);
    return;
  }
  const name = `driftlight-${PLACES[here].id}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${PLACES[here].name} · ${worldUrl(here)}` });
      return;
    } catch (e) {
      // Closing the sheet is a choice, not a failure; anything else falls through to a download.
      if ((e as Error).name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  ui.toast("Postcard saved", 1800);
}

function toggleJournal(open: boolean): void {
  journalOpen = open;
  if (playing) gameplay(!open && !dead);
  ui.openJournal(save, open, dominant(weights(craft.pos.x, craft.pos.z, w)));
}

// ---------------------------------------------------------------- story beats
const w = new Array(PLACE_COUNT).fill(0);
let time = 0;
let last = performance.now();
let focusUntil = 0;
let hintStage = 0;
let sinceBegin = 0;
let flashV = 0;
let fadeV = 1;
let endingT = -1;
let talkPlace = -1;
let ending = false;

function focusOn(p: THREE.Vector3, secs: number): void {
  rig.focus = p.clone();
  focusUntil = time + secs;
}

function names(i: number): string {
  return PLACES[i].name.replace(/^The /, "");
}

const hooks: Hooks = {
  enter(i) {
    ui.placeTitle(i);
    ui.setPlaceName(i);
    (body.wingMat.color as THREE.Color).set(variants[i].livery);
    body.wingMat.emissive.set(variants[i].livery);
    body.trimMat.emissive.set(PLACES[i].accent);
    (body.scarf.material as THREE.MeshBasicMaterial).color.set(PLACES[i].accent);
    applyLivery();
    sound.ping();
    save.at = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    store(save);
  },
  spark(chain, place) {
    sound.spark(place, chain);
    bump(1);
    missions.notify("chain", chain);
    missions.notify("sparks");
    if (chain >= 5 && chain % 5 === 0) ui.toast(`${chain} in a row. ${CHEERS[chain % CHEERS.length]}`, 1500);
    if (hintStage === 3) {
      ui.hint(HINTS.spark);
      hintStage = 4;
    }
    if (save.got[place] % 6 === 0 && save.got[place] < NEED[place]) ui.toast(`${save.got[place]} of ${NEED[place]} sparks`, 1600);
  },
  discover(i, k, at) {
    ui.discover(i, k);
    if (k === SECRET) {
      save.shine += 25;
      ui.toast("Secret found · +25 shine", 2800);
    }
    sound.discover();
    missions.notify("find");
    barsT = 3;
    focusOn(at, 2.4);
    store(save);
  },
  thread(i, which) {
    const t = which === "sparks" ? "Sparks gathered" : which === "gates" ? "Course flown" : "Keeper heard";
    ui.toast(`${t} · ${names(i)}`, 2400);
    sound.chord(i);
    flashV = 0.25;
    store(save);
  },
  gate(k) {
    sound.gate(k, game.currentPlace());
    if (k === 0) ui.toast("Course begun. Follow the light.", 2200);
  },
  keeper(i) {
    talkPlace = i;
    const kp = LORE[i].keeper;
    ui.say([...kp.lines.map((t) => ({ who: kp.name, text: t })), { who: kp.name, text: kp.ask }], () => ui.ask(kp.replies));
  },
  lit(i) {
    sound.chord(i);
    flashV = 0.6;
    ui.setLit(save.lit);
    env.glow = game.litCount() / STILL;
    rig.shake = 0.2;
    window.setTimeout(() => draftBoon("Anchor held · choose a boon"), 5200);
    ui.say([{ text: `The lantern of ${names(i)} burns again. ${CHAPTERS[i].held}` }, ...(game.litCount() === STILL ? [{ text: "Every lantern burns. The Still Point is open." }] : [])]);
    store(save);
  },
  ending() {
    ending = true;
    endingT = 0;
    ui.flash(true);
    sound.chord(STILL);
  },
  whisper(text) {
    if (!ui.speaking) ui.say([{ text }]);
  },
};

const events = new Events(bursts, {
  start(id, title, line) {
    ui.setBanner(id, title, "");
    ui.toast(line, 4200);
    sound.hit(id === "rift" ? "rift" : id === "hush" ? "warn" : "win");
    barsT = 3.2;
    flashV = Math.max(flashV, 0.18);
  },
  end(id, win, line, shine) {
    ui.setBanner(null);
    if (line) ui.toast(line, 3600);
    if (win) {
      save.shine += Math.round(shine * cutRate(level(save, "cut")));
      save.stats[id] = (save.stats[id] ?? 0) + 1;
      const map: Record<string, string> = { hush: "hush", rival: "rival", rift: "rift", signal: "signal", melody: "melody", drop: "drop" };
      if (map[id]) missions.notify(map[id]);
      if (id !== "rift") {
        sound.hit("win");
        wick.set("happy", 1.6);
        sound.chirp("happy");
        craft.gust = Math.min(1, craft.gust + 0.5);
        if (id === "drop") heal(2);
        else if (id === "signal") heal(1);
      }
      flashV = Math.max(flashV, 0.15);
    } else sound.hit("lose");
    store(save);
  },
  hit() {
    hurt("hush", craft.pos.x - craft.fwd.x * 10, craft.pos.z - craft.fwd.z * 10);
  },
  ambush() {
    hazards.ambush(craft);
    sound.hit("warn");
    rig.shake = 0.5;
  },
  note(k) {
    sound.melody(k);
  },
  rift(to) {
    jumpTo(to);
  },
  say(line) {
    ui.toast(line, 3000);
  },
});
function jumpTo(to: number): void {
  const p = PLACES[to];
  const a = Math.random() * Math.PI * 2;
  const r = 500 + Math.random() * 400;
  const x = p.x + Math.cos(a) * r;
  const z = p.z + Math.sin(a) * r;
  craft.reset(x, Math.max(groundHeight(x, z), 0) + 150, z, a + Math.PI);
  terrain.prime(x, z);
  settle();
  trail.length = 0;
  hazards.clear();
  police.clear(true);
  jobs.cancel();
  anchor = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
  rig.snap();
  scarfReady = false;
  flashV = 1;
  rig.shake = 0.8;
  invulnT = 3;
  sound.hit("rift");
  ui.setBanner(null);
  ui.toast(`Rift · ${names(to)}`, 3000);
  missions.notify("rift");
  save.stats.rift = (save.stats.rift ?? 0) + 1;
  camAuto && (cutT = 6);
}
scene.add(events.group);

function heal(n: number): void {
  hull = Math.min(HULL, hull + n);
  ui.setHull(hull, HULL);
}

let lastKind = "";

// ---------------------------------------------------------------- on foot, wells, braziers, relics
const walker = { on: false, x: 0, y: 0, z: 0, vy: 0, yaw: 0, t: 0, grounded: true };
const walkMesh = new THREE.Group();
const legs: THREE.Group[] = [];
{
  const jacket = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.7, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.6, flatShading: true });
  const trim = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.8, 3, 6), jacket);
  torso.position.y = 1.35;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), skin);
  head.position.y = 2.1;
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 1.5), trim);
  scarf.position.set(0, 1.85, -0.7);
  scarf.rotation.x = 0.3;
  walkMesh.add(torso, head, scarf);
  for (const x of [-0.18, 0.18]) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.85, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 0.24), jacket);
    m.position.y = -0.42;
    leg.add(m);
    walkMesh.add(leg);
    legs.push(leg);
  }
  walkMesh.visible = false;
  scene.add(walkMesh);
}
/** Where you will land: a dark disc and a bright ring on the ground directly below, wherever you are in a jump. */
const landRing = new THREE.Group();
{
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.1, 36), new THREE.MeshBasicMaterial({ color: 0x0b0e14, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.24, 40), new THREE.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  landRing.add(disc, ring);
  landRing.rotation.x = -Math.PI / 2;
  landRing.visible = false;
  scene.add(landRing);
}
/** A ring of air that spreads out from where you left the ground. */
const airRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xe9f6ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
airRing.rotation.x = -Math.PI / 2;
airRing.visible = false;
scene.add(airRing);
let airT = 0;
let wasJump = false;
function walk(dt: number): void {
  const f = save.invert ? -input.pitch : input.pitch;
  walker.yaw -= input.steer * 2.4 * dt;
  let v = f > 0.05 ? 13 : f < -0.05 ? -5 : 0;
  if (input.slow && v > 0) v *= 1.7;
  const nx = walker.x + Math.sin(walker.yaw) * v * dt;
  const nz = walker.z + Math.cos(walker.yaw) * v * dt;
  const gh = groundHeight(nx, nz);
  const solid = props.collide(nx, gh + 1.6, nz, 2.0);
  const steep = walker.grounded && gh - walker.y > 2.4;
  if (gh > SEA + 0.3 && !(solid && solid.kind === 2) && Math.hypot(nx, nz) < WORLD_R - 800 && !steep) {
    walker.x = nx;
    walker.z = nz;
  } else v = 0;
  const jump = input.boost && !wasJump;
  wasJump = input.boost;
  if (jump && walker.grounded) {
    walker.vy = 11;
    walker.grounded = false;
  }
  walker.vy -= 32 * dt;
  walker.y += walker.vy * dt;
  const floor = Math.max(groundHeight(walker.x, walker.z), SEA + 0.2);
  if (walker.y <= floor) {
    walker.y = floor;
    walker.vy = 0;
    walker.grounded = true;
  } else walker.grounded = false;
  walker.t += dt * (Math.abs(v) / 5);
  craft.place(walker.x, walker.y + 2.6, walker.z, walker.yaw, Math.abs(v) * 0.7);
  craft.contact = { skim: true, water: false, ground: walker.y };
  walkMesh.position.set(walker.x, walker.y, walker.z);
  walkMesh.rotation.y = walker.yaw;
  // The ring stays on the ground. The higher you are, the wider and fainter it gets.
  const up = Math.max(0, walker.y - floor);
  landRing.visible = true;
  landRing.position.set(walker.x, floor + 0.09, walker.z);
  landRing.scale.setScalar(1 + up * 0.05);
  ((landRing.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0.25, 0.85 - up * 0.04);
  const sw = Math.sin(walker.t * 6) * (v === 0 ? 0 : 0.8);
  legs[0].rotation.x = sw;
  legs[1].rotation.x = -sw;
  invulnT = Math.max(invulnT, 0.6);
  if (events.active) events.cancel();
}

function toggleWalk(): void {
  if (!playing || dead || warp.active || rewinding > 0 || jobs.active || game.talking) {
    ui.toast("Not now", 1200);
    return;
  }
  if (!walker.on) {
    const gh = groundHeight(craft.pos.x, craft.pos.z);
    if (craft.pos.y - gh > 70) {
      ui.toast("Fly lower to land", 1600);
      return;
    }
    if (gh < SEA + 0.4) {
      ui.toast("No footing here", 1600);
      return;
    }
    walker.on = true;
    walker.x = craft.pos.x;
    walker.z = craft.pos.z;
    walker.y = gh;
    walker.vy = 0;
    walker.yaw = craft.yaw;
    walker.grounded = true;
    hazards.clear();
    police.clear(true);
    events.cancel();
    trail.length = 0;
    walkMesh.visible = true;
    landRing.visible = true;
    sound.chirp("happy");
    ui.toast("On foot · V to take off", 2600);
  } else {
    walker.on = false;
    walkMesh.visible = false;
    landRing.visible = false;
    // Leaving the ground: a short hold, a ring of air, a burst and a chord that opens up.
    holdT = 0.035;
    airRing.position.set(walker.x, walker.y + 0.15, walker.z);
    airRing.scale.setScalar(1);
    airRing.visible = true;
    airT = 0.7;
    bursts.burst(walker.x, walker.y + 1.2, walker.z, 26, 34, new THREE.Color(0xe9f6ff), 1.8);
    sound.chord(dominant(weights(walker.x, walker.z, w)));
    craft.reset(walker.x, walker.y + 45, walker.z, walker.yaw);
    settle();
    trail.length = 0;
    invulnT = 2;
    rig.snap();
    ui.toast("Airborne", 1400);
  }
}

const mech = new Mech(bursts, {
  sling() {
    bump(2);
    save.shine += comboMult();
    save.stats.sling = (save.stats.sling ?? 0) + 1;
    sound.chirp("happy");
    ui.toast("Slingshot", 1200);
  },
  core(x, z) {
    hurt("well", x, z);
  },
  brazier(n) {
    bump(2);
    save.shine += 3 * comboMult();
    sound.chirp("happy");
    sound.hit("win");
    ui.toast(n >= 18 ? "Dragonlight · every brazier burns · +40 shine" : `Brazier · ${n} of 18`, 2200);
    if (n >= 18) save.shine += 40;
    store(save);
  },
  dest(n, place) {
    bump(3);
    save.shine += 12 * comboMult();
    anchor = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    sound.chirp("happy");
    sound.hit("win");
    ui.toast(n >= DEST ? `Route complete · ${names(place)} · +60 shine` : `Checkpoint ${n} of ${DEST} · ${names(place)}`, 2600);
    if (n >= DEST) save.shine += 60;
    store(save);
  },
  corps() {
    bump(1);
    ui.toast("Corps · cleared", 1100);
  },
  relic(n, place) {
    bump(1);
    save.shine += 6;
    sound.chirp("happy");
    ui.toast(n >= 6 ? `Every relic in ${names(place)} · +30 shine` : `Relic · ${n} of 6`, 2200);
    if (n >= 6) save.shine += 30;
    store(save);
  },
});
scene.add(mech.group);

let pulseCool = 0;
/** F outside a job: a pulse that breaks mines and spikes ahead; the dragon also breathes fire. */
function breathe(): void {
  if (walker.on || dead || jobs.active || !playing || warp.active) return;
  if (mech.breathe(craft, save.deeds, dominant(w))) sound.chirp("alert");
  if (pulseCool > 0) return;
  pulseCool = 0.28;
  sound.chirp("alert");
  for (let i = 0; i < 10; i++) {
    const s = 160 + Math.random() * 60;
    bursts.spawn(craft.pos.x + craft.fwd.x * 6, craft.pos.y + craft.fwd.y * 6 - 0.6, craft.pos.z + craft.fwd.z * 6, craft.fwd.x * s, craft.fwd.y * s, craft.fwd.z * s, 0.35, 2.2, tmpColor.set(PLACES[dominant(w)].accent));
  }
  const n = hazards.shoot(craft);
  if (n > 0) {
    bump(2);
    save.shine += n * comboMult();
    save.stats.shot = (save.stats.shot ?? 0) + n;
    ui.toast("Hit", 700);
  }
}
/** A conversation holds everything still. Timed jobs never wait on it. */
const hushed = (): boolean => playing && !jobs.active && (game.talking || ui.speaking);

function hurt(kind: string, fx = 0, fz = 0): void {
  if (invulnT > 0 || dead || rewinding > 0 || hurtLock > 0 || hushed()) return;
  // Free flight: a hit is only a nudge. It cannot cost a boon, a shield or the run.
  if (opts.zen && save.lit.slice(0, STILL).every(Boolean)) {
    invulnT = 1.2;
    rig.shake = Math.max(rig.shake, 0.25);
    sound.hit("warn");
    return;
  }
  buzz(45);
  if (mercyT <= 0 || sinceBegin < 45) {
    // A close call: a free hit every 25 seconds, and nothing ends the run in the first 45.
    mercyT = 25;
    invulnT = 1.8;
    combo = Math.floor(combo / 2);
    craft.speed = Math.max(34, craft.speed * 0.8);
    rig.shake = Math.max(rig.shake, 0.5);
    sound.hit("warn");
    flashV = Math.max(flashV, 0.4);
    ui.toast("Close call", 1100);
    return;
  }
  if (level(save, "aegis") > 0 && aegis >= 1) {
    aegis = 0;
    combo = Math.floor(combo / 2);
    invulnT = 2.2;
    rig.shake = Math.max(rig.shake, 0.8);
    flashV = Math.max(flashV, 0.5);
    sound.hit("warn");
    wick.set("hurt", 1.2);
    ui.toast(`Warning · ${causeOf(kind).what.toLowerCase()}. The next hit ends the run`, 3600);
    ui.flashWarn();
    bursts.burst(craft.pos.x, craft.pos.y, craft.pos.z, 30, 36, new THREE.Color(0x9dffd8));
    const ax = craft.pos.x - fx;
    const az = craft.pos.z - fz;
    const ad = Math.max(1, Math.hypot(ax, az));
    craft.pos.x += (ax / ad) * 22;
    craft.pos.z += (az / ad) * 22;
    craft.pos.y += 8;
    return;
  }
  lastKind = kind;
  combo = 0;
  hull--;
  invulnT = 1.8;
  rig.shake = Math.max(rig.shake, 0.9);
  flashV = Math.max(flashV, 0.4);
  sound.hit("lose");
  wick.set("hurt", 1.6);
  sound.chirp("hurt");
  craft.gust = Math.max(0, craft.gust - 0.12);
  const dx = craft.pos.x - fx;
  const dz = craft.pos.z - fz;
  const d = Math.max(1, Math.hypot(dx, dz));
  craft.pos.x += (dx / d) * 16;
  craft.pos.z += (dz / d) * 16;
  craft.pos.y += 6;
  ui.setHull(hull, HULL);
  if (hull <= 0) die();
}

function die(): void {
  gameplay(false);
  dead = true;
  deadT = 0;
  save.stats.deaths = (save.stats.deaths ?? 0) + 1;
  flashV = 0.9;
  sound.hit("lose");
  wick.set("hurt", 99);
  events.cancel();
  jobs.cancel();
  ui.say([]);
  ui.setBanner(null);
  store(save);
}

/** After the free rewinds are spent, a portal can offer one more for watching a short video. */
function adRewind(): void {
  sound.suspend(true);
  void rewarded().then((ok) => {
    sound.suspend(false);
    if (!ok) {
      ui.toast("No video right now", 2000);
      return;
    }
    rewindCharge = 1;
    rewind();
  });
}

function showGameOver(): void {
  const sparks = save.got.reduce((a, b) => a + b, 0);
  ui.showOver(dominant(w), [`${sparks} sparks gathered`, `${save.lit.slice(0, STILL).filter(Boolean).length} of ${STILL} lanterns lit`, `${save.shine} shine kept`], respawn, canRewind() ? rewind : null, causeOf(lastKind), !canRewind() && rewardedAvailable() ? adRewind : null);
}

/** Time runs backwards for a moment: the last seconds replay in reverse and whatever was hunting you is undone. */
const trail: { x: number; y: number; z: number; yaw: number; pitch: number; speed: number }[] = [];
let trailT = 0;
let rewindCharge = 1;
let rewinding = 0;
let rewindFrom = 0;
const REWIND_S = 1.2;
const canRewind = (): boolean => playing && !walker.on && rewindCharge >= 1 && rewinding <= 0 && trail.length > 24 && !dims_travelling();
function dims_travelling(): boolean {
  return warp.active;
}
function rewind(): void {
  if (!canRewind()) return;
  rewindCharge = 0;
  combo = 0;
  save.stats.rewind = (save.stats.rewind ?? 0) + 1;
  rewinding = REWIND_S;
  rewindFrom = trail.length - 1;
  if (dead) {
    dead = false;
    hull = HULL;
    ui.hideOver();
    wick.set("calm", 0.1);
  }
  hazards.clear();
  police.clear(true);
  police.heat *= 0.5;
  hurtLock = REWIND_S + 2.6;
  ui.setBars(true);
  barsT = REWIND_S + 0.4;
  sound.rewind();
  flashV = 0.5;
  rig.shake = 0.4;
  ui.toast("Rewind", 1800);
}

/** Never land inside a building: slide the craft clear of anything solid. */
function settle(): void {
  props.update(craft.pos.x, craft.pos.z, 900, true);
  for (let i = 0; i < 14; i++) {
    if (!props.collide(craft.pos.x, craft.pos.y, craft.pos.z, 16)) break;
    craft.pos.x += Math.sin(craft.yaw + 1.1) * 90;
    craft.pos.z += Math.cos(craft.yaw + 1.1) * 90;
  }
}

function respawn(): void {
  gameplay(true);
  dead = false;
  hull = HULL;
  invulnT = 3;
  hazards.clear();
  const p = PLACES[dominant(w)];
  const a = Math.random() * Math.PI * 2;
  const x = anchor ? anchor.x : p.x + Math.cos(a) * 380;
  const z = anchor ? anchor.z : p.z + Math.sin(a) * 380;
  trail.length = 0;
  craft.reset(x, anchor ? anchor.y : Math.max(groundHeight(x, z), 0) + 150, z, anchor ? anchor.yaw : Math.atan2(p.x - x, p.z - z));
  aegis = Math.max(aegis, 0.5);
  settle();
  police.clear();
  rig.snap();
  scarfReady = false;
  wick.set("calm", 0.1);
  ui.setHull(hull, HULL);
  rig.mode = "chase";
  cutT = 8;
}

/** A portal in every world crosses to another one. Quest stones offer the side quests. */
function portalDest(i: number): number {
  const j = (i + 1) % PLACE_COUNT;
  return j === STILL && game.litCount() < STILL ? 0 : j;
}
const gates: { i: number; x: number; y: number; z: number; dest: number; portal: Portal }[] = [];
const quests: { i: number; x: number; y: number; z: number; jobs: string[]; mesh: THREE.Group }[] = [];
for (let i = 0; i < PLACE_COUNT; i++) {
  const b = beaconPos(i);
  const x = b.x + Math.cos(2.4) * (i === STILL ? 200 : 300);
  const z = b.z + Math.sin(2.4) * (i === STILL ? 200 : 300);
  const y = Math.max(groundHeight(x, z), 0) + 95;
  const dest = portalDest(i);
  const portal = new Portal(32, new THREE.Color(PLACES[dest].accent), new THREE.Color(PLACES[i].accent));
  portal.group.position.set(x, y, z);
  scene.add(portal.group);
  gates.push({ i, x, y, z, dest, portal });
  const qx = b.x + Math.cos(4.0) * 260;
  const qz = b.z + Math.sin(4.0) * 260;
  const qy = Math.max(groundHeight(qx, qz), 0) + 60;
  const jobList = VERSES[i].jobs;
  const col = new THREE.Color(PLACES[i].accent);
  const mesh = new THREE.Group();
  mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(11, 0), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })));
  mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(17, 0), new THREE.MeshBasicMaterial({ color: col, wireframe: true, toneMapped: false })));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 420, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  beam.position.y = 190;
  mesh.add(beam);
  mesh.position.set(qx, qy, qz);
  scene.add(mesh);
  quests.push({ i, x: qx, y: qy, z: qz, jobs: jobList, mesh });
}

/** A dark disc and a thin light beam straight under the craft: the eye reads height from them. */
const dropShadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
dropShadow.rotation.x = -Math.PI / 2;
dropShadow.renderOrder = 2;
const dropBeam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
);
scene.add(dropShadow, dropBeam);
/** A soft dark halo just behind the craft so it stays readable on pale ground. */
const haloTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 6, 32, 32, 32);
  r.addColorStop(0, "rgba(12,14,22,0.5)");
  r.addColorStop(0.55, "rgba(12,14,22,0.22)");
  r.addColorStop(1, "rgba(12,14,22,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const craftHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false }));
craftHalo.scale.setScalar(15);
craftHalo.renderOrder = 1;
scene.add(craftHalo);
function dropStep(): void {
  const on = playing && !dead && !walker.on;
  dropShadow.visible = dropBeam.visible = craftHalo.visible = on;
  if (!on) return;
  const back = rig.cam.position.clone().sub(craft.pos).normalize();
  craftHalo.position.copy(craft.pos).addScaledVector(back, -3.5);
  const gy = Math.max(craft.contact.ground, 0) + 0.4;
  const h = Math.max(0, craft.pos.y - gy);
  const k = Math.max(0.35, 1 - h / 320);
  dropShadow.position.set(craft.pos.x, gy, craft.pos.z);
  dropShadow.scale.setScalar(5 + 9 * k);
  (dropShadow.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.3 * k;
  dropBeam.position.set(craft.pos.x, gy + h / 2, craft.pos.z);
  dropBeam.scale.set(1, Math.max(0.01, h), 1);
  dropBeam.visible = h > 6;
}

/** Waystones: checkpoints, three to a world. */
const ways: Waystone[] = [];
for (let i = 0; i < PLACE_COUNT; i++) {
  const b = beaconPos(i);
  for (let k = 0; k < WAYS_PER_WORLD; k++) {
    const p = wayPos(b.x, b.z, i, k);
    const wy = Math.max(groundHeight(p.x, p.z), 0) + 90 + k * 26;
    const wsn = makeWaystone(i, k, p.x, wy, p.z, new THREE.Color(PLACES[i].accent));
    scene.add(wsn.mesh);
    ways.push(wsn);
  }
}
function waysTaken(world: number): number {
  let n = 0;
  for (const w of ways) if (w.world === world && w.taken) n++;
  return n;
}
function nextWay(world: number): Waystone | null {
  let best: Waystone | null = null;
  let bd = Infinity;
  for (const w of ways) {
    if (w.world !== world || w.taken) continue;
    const d = Math.hypot(w.x - craft.pos.x, w.z - craft.pos.z);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}
function wayText(world: number): string {
  if (world >= STILL) return "";
  const n = waysTaken(world);
  if (n >= WAYS_PER_WORLD) return "Checkpoints set";
  const w = nextWay(world);
  return w ? `Waystone ${n + 1}/${WAYS_PER_WORLD} · ${Math.round(Math.hypot(w.x - craft.pos.x, w.z - craft.pos.z))} m` : "";
}
function waysStep(dt: number): void {
  for (const w of ways) {
    const dx = w.x - craft.pos.x;
    const dz = w.z - craft.pos.z;
    const near = Math.abs(dx) + Math.abs(dz) < 2600;
    w.mesh.visible = near;
    if (!near) continue;
    w.mesh.rotation.y += dt * (w.taken ? 0.3 : 1.2);
    if (w.taken || dead || walker.on || jobs.active) continue;
    if (Math.hypot(dx, w.y - craft.pos.y, dz) < WAY_R) {
      w.taken = true;
      w.mat.color.set(0xffd98a);
      anchor = { x: w.x, y: w.y, z: w.z, yaw: craft.yaw };
      anchorT = 90;
      sound.chord(w.world);
      bursts.burst(w.x, w.y, w.z, 26, 34, new THREE.Color(0xffd98a));
      const n = waysTaken(w.world);
      ui.toast(n >= WAYS_PER_WORLD ? "Checkpoint saved · all three waystones lit" : `Checkpoint saved · waystone ${n} of ${WAYS_PER_WORLD}`, 2600);
      buzz(25);
    }
  }
}

/** Cross to another world: the gate opens, the iris closes, and we are there. */
function travel(dest: number): void {
  gateCool = 14;
  events.cancel();
  hazards.clear();
  ui.setBanner(null);
  ui.setBars(false);
  resetInput();
  sound.hit("rift");
  if (!opts.low && scale < 0.95) {
    scale = 1;
    resize();
  }
  warp.travel(PLACES[dest].accent, () => {
    guardian.reset();
    ui.setBoss(null, 0);
    coins.clear();
    jumpTo(dest);
    window.setTimeout(() => draftBoon("New world · choose a boon"), 2600);
  });
}

const warp = new Warp((k, v) => sound.dim(k, v));

const jobs = new Jobs(bursts, {
  start(_id, _title, line) {
    if (camAuto) {
      rig.mode = "wide";
      cutT = 6;
    }
    events.cancel();
    ui.setBars(true);
    ui.toast(line, 5200);
    sound.hit("rift");
    wick.set("alert", 1.2);
  },
  end(id, win, line, shine, medal) {
    ui.setBars(false);
    ui.setBanner(null);
    const ac = activeContract;
    activeContract = null;
    if (win && ac && ac.job === id) {
      const reward = contractReward(ac.n);
      save.contracts[ac.place] = Math.max(save.contracts[ac.place] ?? 0, ac.n + 1);
      save.shine += reward;
      const done = save.contracts[ac.place] >= PER_WORLD;
      window.setTimeout(() => ui.toast(done ? `All contracts done · ${names(ac.place)} · +${reward} shine` : `Contract paid · +${reward} shine · next: ${CONTRACTS[ac.place][ac.n + 1].title}`, 4200), 1600);
    }
    if (win) {
      const first = !save.sigils.includes(id);
      if (first) save.sigils.push(id);
      const best = save.medals[id] ?? 0;
      if (medal > best) save.medals[id] = medal;
      const gain = Math.round(shine * cutRate(level(save, "cut")) * (1 + 0.15 * (comboMult() - 1))) + (first ? 15 : 0);
      save.shine += gain;
      save.stats.dims = (save.stats.dims ?? 0) + 1;
      missions.notify("job");
      craft.gust = 1;
      wick.set("happy", 2);
      sound.chirp("happy");
      sound.hit("win");
      flashV = 0.7;
      ui.toast(`${["", "Bronze", "Silver", "Gold"][medal]} · ${line} · +${gain} shine${first ? " · first time" : ""}`, 4200);
    } else {
      sound.hit("lose");
      ui.toast(line || "Job lost.", 3200);
      if (id !== "escape") police.add(1);
    }
    store(save);
  },
  hit(kind, x, z) {
    hurt(kind, x, z);
  },
  shake(v) {
    rig.shake = Math.max(rig.shake, v);
  },
  say(line) {
    ui.toast(line, 3000);
  },
  beat(n) {
    bump(n);
  },
  ambush(n) {
    hazards.ambush(craft, n);
    sound.hit("warn");
    ui.toast("Mines closing in", 2200);
  },
});
scene.add(jobs.group);

let activeContract: { place: number; n: number; job: string } | null = null;
/** The stone offers the next contract in its world, then goes back to random jobs. */
function startQuest(place: number, list: string[]): void {
  if (jobs.active || dead || rewinding > 0) return;
  const n = save.contracts[place] ?? 0;
  const c = CONTRACTS[place]?.[n];
  if (!c || n >= PER_WORLD) {
    activeContract = null;
    startJob(list);
    return;
  }
  activeContract = { place, n, job: c.job };
  gateCool = 6;
  ui.toast(`Contract ${n + 1} of ${PER_WORLD} · ${c.title}`, 4200);
  jobs.start(c.job, craft, c.diff);
}

function startJob(list: string | string[]): void {
  activeContract = null;
  if (jobs.active || dead || rewinding > 0) return;
  const id = Array.isArray(list) ? list[Math.floor(Math.random() * list.length)] : list;
  gateCool = 6;
  jobs.start(id, craft);
}

function choose(n: number): void {
  const i = talkPlace;
  if (i < 0) return;
  const kp = LORE[i].keeper;
  const boon = n === 0 ? "Three sparks, and a full Aegis" : "25 shine, and Rewind restored";
  ui.say([{ who: kp.name, text: kp.replies[n].reply }, { who: kp.name, text: kp.gift }], () => {
    save.keeper[i] = true;
    if (n === 0) {
      const before = save.got[i];
      save.got[i] = Math.min(NEED[i], save.got[i] + 3);
      if (before < NEED[i] && save.got[i] >= NEED[i]) hooks.thread(i, "sparks");
      aegis = 1;
    } else {
      save.shine += 25;
      rewindCharge = 1;
    }
    ui.toast(boon, 3200);
    game.talking = false;
    talkPlace = -1;
    rig.focus = null;
    hooks.thread(i, "keeper");
  });
}

let streak = loadStreak();
function countToday(): void {
  const next = advanceStreak(streak, today());
  if (next !== streak) {
    streak = next;
    saveStreak(streak);
  }
}

/** Time spent actually flying, for pacing portal breaks. A break only ever happens here, on the way into a new journey. */
const pacer = new BreakPacer();
let onBreak = false;

function begin(cont: boolean, daily = false): void {
  if (onBreak) return;
  if (!cont && pacer.restart() && portal() !== "none") {
    onBreak = true;
    // The portal's ad has its own sound, so ours stops until it is over.
    sound.suspend(true);
    void commercial().then(() => {
      onBreak = false;
      sound.suspend(false);
      beginNow(cont, daily);
    });
    return;
  }
  beginNow(cont, daily);
}

function beginNow(cont: boolean, daily = false): void {
  gameplay(true);
  countToday();
  if (daily) {
    const day = today();
    useSlot(day);
    let s = load();
    if (s.daily !== day) {
      s = fresh();
      s.daily = day;
      s.seed = dailySeed(day);
      s.sound = save.sound;
      s.invert = save.invert;
      s.cam = save.cam;
    }
    save = s;
    inDaily = true;
    game = rebuildGame();
    cont = save.at !== null;
  } else {
    useSlot(null);
    if (!cont) {
      rotateEcho();
      echoMet = false;
      coins.clear();
      guardian.reset();
      const keep = { sound: save.sound, invert: save.invert, cam: save.cam };
      save = Object.assign(fresh(), keep);
      if (pendingSeed !== null) {
        save.seed = pendingSeed;
        pendingSeed = null;
      }
      game = rebuildGame();
    } else if (inDaily) {
      save = load();
      game = rebuildGame();
    }
    inDaily = false;
  }
  combo = 0;
  comboT = 0;
  events.cancel();
  sound.start();
  sound.setEnabled(save.sound);
  scarfReady = false;
  hull = HULL;
  dead = false;
  invulnT = 2;
  hazards.clear();
  ui.hideOver();
  ui.setHull(hull, HULL);
  const st = cont ? save.at : null;
  if (st) craft.reset(st.x, st.y, st.z, st.yaw);
  else craft.reset(PLACES[0].x, 120, PLACES[0].z, 0);
  police.clear();
  trail.length = 0;
  rewinding = 0;
  hurtLock = 0;
  rewindCharge = 1;
  jobs.cancel();
  settle();
  applyUpgrades();
  aegis = 1;
  anchor = null;
  for (const w of ways) {
    w.taken = false;
    w.mat.color.set(new THREE.Color(PLACES[w.world].accent));
  }
  camAuto = false;
  rig.mode = CHOICE_CAMS.includes(save.cam as CamMode) ? (save.cam as CamMode) : "chase";
  cutT = 4;
  barsT = 3;
  rig.snap();
  ui.setCamLabel(camAuto ? "director" : rig.mode);
  ui.setLit(save.lit);
  ui.hideTitle();
  playing = true;
  sinceBegin = 0;
  if (pendingWorld >= 0) {
    const i = pendingWorld;
    pendingWorld = -1;
    window.setTimeout(() => {
      if (playing && !dead && !warp.active) travel(i);
    }, 2600);
  }
  invulnT = Math.max(invulnT, 8);
  mercyT = 0;
  env.glow = game.litCount() / STILL;
  if (!save.intro) {
    save.intro = true;
    hintStage = 0;
  } else hintStage = 9;
  store(save);
}

function reseat(): void {
  for (const g of gates) {
    g.y = Math.max(groundHeight(g.x, g.z), 0) + 95;
    g.portal.group.position.y = g.y;
  }
  for (const q of quests) {
    const b = beaconPos(q.i);
    const qx = b.x + Math.cos(4.0) * 260;
    const qz = b.z + Math.sin(4.0) * 260;
    q.y = Math.max(groundHeight(qx, qz), 0) + 60;
    q.mesh.position.y = q.y;
  }
}

function rebuildGame(): Game {
  boons.clear();
  applyUpgrades();
  scene.remove(game.group);
  disposeTree(game.group);
  setWorldSeed(save.seed);
  terrain.invalidate();
  reseat();
  props.update(craft.pos.x, craft.pos.z, 900, true);
  variants = variantsFor(save.seed);
  curLens = variants[0].lens;
  lensK = 1;
  missions = new Missions(save, (g, text) => {
    sound.hit("win");
    ui.toast(`Gig done · ${text} · +${g.r} shine`, 3200);
  });
  const g = new Game(save, bursts);
  scene.add(g.group);
  ui.setLit(save.lit);
  return g;
}

// ---------------------------------------------------------------- the frame
terrain.prime(craft.pos.x, craft.pos.z);
props.update(craft.pos.x, craft.pos.z, 900, true);
craft.reset(PLACES[0].x, 110, PLACES[0].z, 0.5);
rig.mode = "drift";
rig.snap();
ui.setPlaceName(0);

const scarfPts: THREE.Vector3[] = Array.from({ length: 12 }, () => new THREE.Vector3());
let scarfReady = false;
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpR = new THREE.Vector3();
let poseStep = -1;
let poseP = 0;
let poseR = 0;
let frameAvg = 16;
/** After a crossing the picture is kept at full quality for a few seconds: the world swap is a heavy frame, and it must not drag the resolution down. */
let crossHold = 0;
let adaptT = 0;
let uiT = 0;
let flyAcc = 0;
let lowAcc = 0;

let litAt = -1;
let litV = false;
function nearLit(): boolean {
  if (litAt === time) return litV;
  litAt = time;
  litV = false;
  for (let i = 0; i < STILL; i++) {
    if (!save.lit[i]) continue;
    const b = beaconPos(i);
    if ((b.x - craft.pos.x) ** 2 + (b.z - craft.pos.z) ** 2 < 480 * 480) {
      litV = true;
      break;
    }
  }
  return litV;
}
let saveT = 0;

function updateScarf(dt: number, fps: number): void {
  const f = craft.fwd;
  tmpR.set(Math.cos(craft.yaw), 0, -Math.sin(craft.yaw));
  tmpA.copy(craft.pos).addScaledVector(f, 0.2);
  tmpA.y += 1.2;
  if (!scarfReady) {
    for (const p of scarfPts) p.copy(tmpA);
    scarfReady = true;
  }
  scarfPts[0].copy(tmpA);
  const step = fps > 0 ? Math.floor(time * fps) / fps : time;
  const k = 1 - Math.exp(-dt * (fps > 0 ? 9 : 14));
  for (let i = 1; i < scarfPts.length; i++) {
    tmpB.copy(scarfPts[i - 1]).addScaledVector(f, -0.95);
    tmpB.y += Math.sin(step * 7 - i * 0.7) * 0.18 * (i / scarfPts.length) - 0.04;
    scarfPts[i].lerp(tmpB, k);
    // Keep every link short: at speed the lerp alone stretches the scarf across the screen.
    tmpB.copy(scarfPts[i]).sub(scarfPts[i - 1]);
    const len = tmpB.length();
    if (len > 1.15) scarfPts[i].copy(scarfPts[i - 1]).addScaledVector(tmpB, 1.15 / len);
  }
  const pos = body.scarf.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < scarfPts.length; i++) {
    const wd = 0.38 * (1 - i / scarfPts.length) + 0.05;
    pos.setXYZ(i * 2, scarfPts[i].x + tmpR.x * wd, scarfPts[i].y, scarfPts[i].z + tmpR.z * wd);
    pos.setXYZ(i * 2 + 1, scarfPts[i].x - tmpR.x * wd, scarfPts[i].y, scarfPts[i].z - tmpR.z * wd);
  }
  pos.needsUpdate = true;
}

const perf = { js: [] as number[], dt: [] as number[], on: false };
let perfLast = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  try {
    if (import.meta.env.DEV && perf.on) {
      const t0 = performance.now();
      frameBody(now);
      perf.js.push(performance.now() - t0);
      if (perfLast) perf.dt.push(now - perfLast);
      perfLast = now;
    } else frameBody(now);
  } catch (e) {
    console.error(e);
    rewinding = 0;
    last = performance.now();
  }
}

/** One frame of the world through the whole post pipeline. The loop calls it, and so does the postcard. */
function drawFrame(): void {
  post.render(scene, rig.cam, time, env.style, { flash: flashV * (((window as unknown as { ccCalm?: { on: boolean } }).ccCalm?.on) ? 0.55 : 1), fade: fadeV, swirl: warp.swirl, hue: ((((save.seed >>> 3) % 1000) / 1000) - 0.5) * 1.6, wash: warp.wash, washK: warp.washK });
}

function frameBody(now: number): void {
  const rawDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.05, rawDt);
  last = now;
  if (playing && !dead && !journalOpen && !freeze) pacer.play(dt);
  if (warp.active) crossHold = Math.max(crossHold, 6);
  else if (crossHold > 0) crossHold -= rawDt < 0.5 ? rawDt : 0.5;
  if (rawDt < 0.25 && crossHold <= 0) frameAvg += (rawDt * 1000 - frameAvg) * 0.05;
  if (crossHold > 0) {
    frameAvg = 16;
    adaptT = 0;
  }
  adaptT += dt;
  if (adaptT > 2.5) {
    adaptT = 0;
    if (frameAvg > 20 && scale > 0.55) {
      scale = Math.max(0.55, scale - 0.15);
      resize();
    } else if (frameAvg < 14 && scale < 1) {
      scale = Math.min(1, scale + 0.1);
      resize();
    }
  }
  time += dt;
  if (warp.active) {
    warp.frame(dt);
    invulnT = Math.max(invulnT, 0.4);
  }
  weights(craft.pos.x, craft.pos.z, w);
  const pi = dominant(w);
  if (playing && w[pi] > 0.62 && pi !== verseAt) {
    verseAt = pi;
    const v = VERSES[pi];
    craft.setMode(v.mode);
    if (verseSeen) ui.toast(`${v.genre}${v.hint ? " · " + v.hint : ""}`, 3600);
    verseSeen = true;
    if (jobs.active) jobs.cancel();
  }
  let pull = 0;
  let gust = 0;
  let fps = 0;
  for (let i = 0; i < PLACE_COUNT; i++) {
    pull += PLACES[i].air.pull * w[i];
    gust += PLACES[i].air.gust * w[i];
    if (w[i] > 0.55) fps = PLACES[i].fps;
  }
  const paused = journalOpen || freeze || dead || holdT > 0;
  if (holdT > 0) holdT -= dt;
  slip = Math.max(0, slip - dt * 1.3);
  if (playing) {
    const kx = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    const ky = ((keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0)) * (save.invert ? -1 : 1);
    input.steer = clamp(kx + pointerSteer, -1, 1);
    input.pitch = clamp(ky + pointerPitch * (save.invert ? -1 : 1), -1, 1);
    input.boost = keys.has("Space") || touchBoost || pointers > 1;
    input.slow = keys.has("ShiftLeft") || keys.has("ShiftRight") || game.talking;
    sinceBegin += dt;
    save.time += dt;
    if (!walker.on && !dead) echoRec.add(save.time, craft.pos.x, craft.pos.y, craft.pos.z, craft.yaw);
  } else {
    // Under the title the craft circles slowly.
    input.steer = 0.2;
    input.pitch = 0;
    input.boost = false;
    input.slow = false;
    if (craft.pos.y < 80) craft.pos.y = 80;
  }
  if (rewinding > 0) {
    rewinding = Math.max(0, rewinding - dt);
    const p = 1 - rewinding / REWIND_S;
    const idx = Math.max(0, Math.round(rewindFrom - p * Math.min(rewindFrom, Math.round(rewindSeconds(level(save, "depth")) * 20))));
    const s = trail[idx];
    if (s) {
      craft.pos.set(s.x, s.y, s.z);
      craft.yaw = s.yaw;
      craft.pitch = s.pitch;
      craft.speed = s.speed;
      if (rewinding <= 0) trail.length = idx + 1;
    } else rewinding = 0;
  }
  hurtLock = Math.max(0, hurtLock - dt);
  if (!paused && rewinding <= 0) {
    if (walker.on) walk(dt);
    else if (!hushed()) craft.update(dt, input, { pull, gust }, game.lift(craft.pos.x, craft.pos.z), time);
    if (playing) {
      pulseCool -= dt;
      mech.update(dt, craft, w, time, walker.on, save.deeds, pi);
      if (mech.wingReady(dt, w[6] > 0.5 && !walker.on && !dead && !jobs.active)) {
        const n = hazards.shoot(craft, 340, -1, 1);
        if (n > 0) {
          const p = mech.wingPos(0);
          for (let i = 0; i < 8; i++) bursts.spawn(p.x, p.y, p.z, craft.fwd.x * 120, craft.fwd.y * 120, craft.fwd.z * 120, 0.4, 2, tmpColor.setHex(0x7fd0ff));
          save.stats.corps = (save.stats.corps ?? 0) + n;
          mech.hooksCorps();
        }
      }
    }
    trailT += dt;
    if (playing && trailT >= 0.05) {
      trailT = 0;
      trail.push({ x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw, pitch: craft.pitch, speed: craft.speed });
      if (trail.length > 130) trail.shift();
    }
    comboT -= dt;
    if (comboT <= 0) combo = 0;
    rewindCharge = Math.min(1, rewindCharge + dt / rewindRecharge(level(save, "rewind")));
    if (level(save, "aegis") > 0) aegis = Math.min(1, aegis + dt / (aegisRecharge(level(save, "aegis")) * boons.aegisMul() * (opts.assist ? 0.5 : 1)));
    if (playing) {
      game.update(dt, craft, time, hooks, fps);
      const ctx: Ctx = { place: pi, safe: nearLit(), busy: game.talking || ending || ui.speaking || sinceBegin < 30 || !!jobs.active || police.stars >= 2, lit: save.lit, pulse: sound.pulse };
      events.update(dt, craft, time, ctx);
      flyAcc += (craft.speed * dt) / 1000;
      if (craft.pos.y - Math.max(craft.contact.ground, 0) < 26) lowAcc += dt;
      if (flyAcc > 0.25) (missions.notify("fly", flyAcc), (flyAcc = 0));
      if (lowAcc > 1) (missions.notify("low", lowAcc), (lowAcc = 0));
      const hit = hazards.update(dt, craft, time, pi, nearLit() || sinceBegin < 40 || ending || ui.speaking || paceCalm(sinceBegin), 0.85 + 0.1 * game.litCount());
      if (hit) {
        hurt(hit.kind, hit.x, hit.z);
        closeStreak = 0;
      }
      nearD = Math.min(hazards.nearestAhead(craft), props.solidAhead(craft.pos.x, craft.pos.y, craft.pos.z, Math.sin(craft.yaw), Math.cos(craft.yaw), 90 + craft.speed * 2.2));
      // A hazard that was almost touching and is now behind: a close call, paid with combo.
      if (prevNear < 44 && prevNear > 4 && nearD > prevNear + 90 && !hit && invulnT <= 0 && !hushed()) {
        closeStreak = Math.min(6, closeStreak + 1);
        closeTotal++;
        bump(1 + closeStreak);
        save.shine += closeStreak * comboMult();
        ui.toast(closeStreak > 1 ? `Close call x${closeStreak}` : "Close call", 900);
        sound.chirp("happy");
        sound.swell(closeStreak);
        buzz(15);
        // Slipstream: the air you cut through carries you forward for a moment.
        craft.speed = Math.min(V_MAX, craft.speed * 1.04);
        slip = Math.min(0.7, 0.42 + 0.05 * closeStreak);
        bursts.burst(craft.pos.x, craft.pos.y, craft.pos.z, 16, 44, new THREE.Color(0xdff3ff), 1.5);
      }
      prevNear = nearD;
      if (nearD < 230 && alertT <= 0) {
        wick.set("alert", 0.9);
        sound.chirp("alert");
        alertT = 3.5;
      }
      smashCd = Math.max(0, smashCd - dt);
      mercyT = Math.max(0, mercyT - dt);
      if (invulnT <= 0 && !dead) {
        const hit = props.collide(craft.pos.x, craft.pos.y, craft.pos.z, 3.4);
        if (hit && hit.kind === 2) hurt("wall", hit.x, hit.z);
        else if (hit && smashCd <= 0) {
          smashCd = 0.6;
          props.smash(hit.key);
          save.stats.smash = (save.stats.smash ?? 0) + 1;
          bursts.burst(craft.pos.x, craft.pos.y, craft.pos.z, 18, 26, new THREE.Color(0xf2e6c8));
          craft.speed = Math.max(30, craft.speed * 0.86);
          rig.shake = Math.max(rig.shake, 0.35);
          sound.crack();
          if (police.add(0.34 / (1 + 0.25 * level(save, "cool"))) > 0 || lastStars === 0) ui.toast("Wardens alerted", 2200);
        }
      }
      missCd = Math.max(0, missCd - dt);
      if (missCd <= 0 && invulnT <= 0 && !dead) {
        const near = props.collide(craft.pos.x, craft.pos.y, craft.pos.z, 24);
        if (near && near.kind === 2 && !props.collide(craft.pos.x, craft.pos.y, craft.pos.z, 7)) {
          missCd = 2.2;
          save.stats.close = (save.stats.close ?? 0) + 1;
          bump(2);
          save.shine += comboMult();
          craft.gust = Math.min(1, craft.gust + 0.1);
          sound.chirp("happy");
          ui.toast(`Close · +${comboMult()}`, 1100);
        }
      }
      const verdict = police.update(dt, craft, time, nearLit(), sinceBegin < 40 || ending || dead);
      if (verdict === "caught") {
        ui.toast("Caught", 1600);
        hurt("caught", craft.pos.x, craft.pos.z);
      }
      const stars = police.stars;
      if (stars >= 3 && lastStars < 3) save.stats.star3 = (save.stats.star3 ?? 0) + 1;
      if (stars === 0 && lastStars >= 3) save.stats.shaken = (save.stats.shaken ?? 0) + 1;
      if (stars > lastStars) {
        sound.hit("warn");
        wick.set("alert", 1.4);
      }
      lastStars = stars;
      sirenT -= dt;
      if (stars > 0 && police.count > 0 && sirenT <= 0) {
        sirenT = 0.55;
        sound.siren(Math.floor(time / 0.55) % 2 === 0);
      }
      anchorT -= dt;
      if (anchorT <= 0 && (nearLit() || !anchor) && !jobs.active && police.stars === 0) {
        anchorT = 4;
        anchor = { x: craft.pos.x, y: Math.max(craft.pos.y, craft.contact.ground + 80), z: craft.pos.z, yaw: craft.yaw };
      }
      gateCool = Math.max(0, gateCool - dt);
      jobs.update(dt, craft, time);
      if (jobs.active === "gunship" && (keys.has("KeyF") || pointers > 0 || touchFire)) jobs.fire(craft);
      for (const g of gates) {
        if (Math.abs(g.x - craft.pos.x) + Math.abs(g.z - craft.pos.z) < 3500) {
          g.portal.group.lookAt(craft.pos);
          g.portal.update(dt, time);
        }
        if (gateCool <= 0 && !dead && !walker.on && Math.hypot(g.x - craft.pos.x, g.y - craft.pos.y, g.z - craft.pos.z) < 36) travel(portalDest(g.i));
      }
      waysStep(dt);
      for (const q of quests) {
        q.mesh.rotation.y += dt * 0.9;
        if (gateCool <= 0 && !dead && !walker.on && !jobs.active && Math.hypot(q.x - craft.pos.x, q.z - craft.pos.z) < 60 && craft.pos.y - q.y < 140) startQuest(q.i, q.jobs);
      }
    }
  }
  terrain.update(craft.pos.x, craft.pos.z);
  dropStep();
  clock.time.value = time;
  props.update(craft.pos.x, craft.pos.z, Math.min(1000, env.fog.far * 0.8));
  env.update(w, time, craft.pos);
  // The director: a lens per world that fades as you cross over, and cuts between cameras.
  const want = lensForce >= 0 ? lensForce : variants[pi].lens;
  if (want !== curLens) {
    lensK -= dt * 1.4;
    if (lensK <= 0) {
      curLens = want;
      lensK = 0;
    }
  } else lensK = Math.min(1, lensK + dt * 1.1);
  applyLens(env.style, LENSES[curLens], playing ? lensK : 0.4, sound.pulse);
  // No blocky pixels while crossing or just after: the new world always arrives sharp.
  if (crossHold > 0) env.style.pixel = 1 + (env.style.pixel - 1) * Math.max(0, Math.min(1, 1 - crossHold / 2.5));
  const es = env.style;
  es.glitch += events.fx.glitch + (rewinding > 0 ? 0.35 : 0);
  if (rewinding > 0) {
    es.chroma += 0.9;
    es.vignette += 0.25;
  }
  es.vignette += events.fx.red * 0.35;
  es.tint[1] *= 1 - events.fx.red * 0.35;
  es.tint[2] *= 1 - events.fx.red * 0.4;
  rig.shake = Math.max(rig.shake, events.fx.shake);
  // A conversation holds everything still: the craft waits, the camera stays where it is, nothing can touch you.
  const hush = hushed();
  if (playing && camAuto && !paused && !hush) {
    cutT -= dt;
    const ev = events.active;
    if (ev !== lastEv) {
      lastEv = ev;
      cutT = 16;
      rig.mode = ev && EV_CAM[ev] ? EV_CAM[ev] : "chase";
    } else if (cutT <= 0 && !game.talking) {
      const cuts = variants[pi].cuts;
      let next: CamMode = Math.random() < 0.2 ? "chase" : cuts[Math.floor(Math.random() * cuts.length)];
      if (next === rig.mode) next = cuts[(Math.max(0, cuts.indexOf(next)) + 1) % cuts.length];
      rig.mode = next;
      cutT = 5 + Math.random() * 6;
    }
    // Moments get their own shot.
    const boosting = craft.boosting > 0.6;
    if (boosting && !wasBoost && !ev && !game.talking) {
      rig.mode = (["side", "dolly", "low", "wide"] as CamMode[])[Math.floor(Math.random() * 4)];
      cutT = Math.max(cutT, 3.2);
    }
    wasBoost = boosting;
  }
  barsT = Math.max(0, barsT - dt);
  ui.setBars(playing && (barsT > 0 || game.talking || ending));
  if (focusUntil > 0 && time > focusUntil && !game.talking) {
    rig.focus = null;
    focusUntil = 0;
  }
  rig.update(dt, craft, time);
  // The craft: stepped in places that animate on twos, smooth elsewhere.
  body.group.position.copy(craft.pos);
  body.group.rotation.set(0, craft.yaw, 0);
  const stepIdx = fps > 0 ? Math.floor(time * fps) : -1;
  if (stepIdx !== poseStep || fps === 0) {
    poseStep = stepIdx;
    poseP = craft.pitch;
    poseR = craft.roll;
  }
  body.pose.rotation.set(-poseP, 0, poseR);
  const wob = Math.sin((fps > 0 ? Math.floor(time * fps) / fps : time) * 9) * 0.04 * (0.3 + craft.boosting);
  body.pose.rotation.z += wob;
  if (w[pi] > 0.5) {
    body.set(pi);
    wick.setAccent(tmpColor.set(PLACES[pi].accent));
  }
  invulnT = Math.max(0, invulnT - dt);
  alertT -= dt;
  body.group.visible = !walker.on && (invulnT <= 0 || Math.floor(time * 14) % 2 === 0);
  body.scarf.visible = !walker.on;
  shadow.visible = !walker.on;
  wick.update(dt, craft, time, nearD < 320 ? hazards.threat : null);
  if (dead && !ui.overShown) {
    deadT += dt;
    if (deadT > 1.4) showGameOver();
  }
  body.animate(dt, time, fps > 0 ? Math.floor(time * fps) / fps : time, clamp((craft.speed - 34) / 116, 0, 1), craft.boosting, craft.roll);
  updateScarf(dt, fps);
  updateEcho(dt);
  updateGuardian(dt);
  updateCoins(dt);
  if (airT > 0) {
    airT -= dt;
    const k = 1 - Math.max(0, airT) / 0.7;
    airRing.scale.setScalar(1 + k * 26);
    (airRing.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7;
    if (airT <= 0) airRing.visible = false;
  }
  rig.punch = Math.max(warp.swirl, slip);
  ui.setProximity(playing && !dead && !walker.on && nearD < 46 ? Math.min(0.55, (46 - nearD) / 46) * ((window as unknown as { ccCalm?: { on: boolean } }).ccCalm?.on ? 0.5 : 1) : 0);
  const gnd = craft.contact.ground;
  const alt = Math.max(0, craft.pos.y - Math.max(gnd, 0));
  shadow.position.set(craft.pos.x, Math.max(gnd, 0) + 0.25, craft.pos.z);
  shadow.scale.setScalar(2.2 + alt * 0.012);
  (shadow.material as THREE.MeshBasicMaterial).opacity = 0.38 / (1 + alt * 0.03);
  // Spray, boost streaks and the wake.
  if (craft.contact.skim && craft.contact.water && Math.random() < 0.8) bursts.spawn(craft.pos.x + (Math.random() - 0.5) * 2, 0.4, craft.pos.z + (Math.random() - 0.5) * 2, -craft.fwd.x * 12 + (Math.random() - 0.5) * 10, 9 + Math.random() * 8, -craft.fwd.z * 12 + (Math.random() - 0.5) * 10, 0.9, 2.4, tmpColor.set(0xe8f6ff));
  if (craft.boosting > 0.2) bursts.spawn(craft.pos.x - craft.fwd.x * 3, craft.pos.y - craft.fwd.y * 3, craft.pos.z - craft.fwd.z * 3, -craft.fwd.x * 18, -craft.fwd.y * 18, -craft.fwd.z * 18, 0.6, 2.2, tmpColor.set(PLACES[pi].accent));
  water.uniforms.uTime.value = time;
  water.mesh.position.set(craft.pos.x, 0, craft.pos.z);
  (water.uniforms.uCam.value as THREE.Vector3).copy(rig.cam.position);
  (water.uniforms.uFog.value as THREE.Color).copy(env.fog.color);
  water.uniforms.uFogFar.value = env.fog.far;
  (water.uniforms.uSky.value as THREE.Color).copy(env.fog.color).multiplyScalar(1.15);
  tintWater(w);
  ambient.update(time, rig.cam.position, w);
  bursts.update(dt);
  ui.tick(dt);
  sound.update(dt, w, clamp((craft.speed - 34) / 116, 0, 1), craft.boosting, events.tension, jobs.urgency);
  uiT += dt;
  if (playing && uiT > 0.1) {
    uiT = 0;
    ui.setGust(craft.gust);
    ui.setHull(hull, HULL);
    ui.setRewind(rewindCharge);
    ui.setCombo(comboMult(), Math.max(0, comboT) / 6);
    ui.setAegis(aegis, level(save, "aegis"));
    for (const mk of MARKS) {
      if (!save.marks.includes(mk.id) && mk.test(save)) {
        save.marks.push(mk.id);
        save.shine += 10;
        sound.hit("win");
        ui.toast(`Mark · ${mk.name} · +10 shine`, 3600);
        break;
      }
    }
    ui.setWanted(police.stars, police.bust);
    refreshHud(pi);
    const st = jobs.status() ?? events.status();
    if (st) ui.setBanner(jobs.active ?? events.active, st.title, st.info);
    else ui.setBanner(null);
    ui.setGigs(
      missions.list.map((g) => ({ label: gigText(g), value: missions.progress(g) })),
      save.shine,
    );
  }
  saveT += dt;
  if (playing && saveT > 12) {
    saveT = 0;
    save.at = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    store(save);
  }
  coach(dt);
  if (ending) updateEnding(dt);
  flashV = Math.max(0, flashV - dt * 1.4);
  drawFrame();
}

const tmpColor = new THREE.Color();
const SEA_COLORS: [number, number][] = [
  [0x1f6a86, 0x7cc4d0],
  [0x05201c, 0x1a5a48],
  [0x3a2f98, 0xa88cff],
  [0xb08a52, 0xe8d7a8],
  [0x4a2e14, 0xb88848],
  [0x0e0828, 0x6a2ab8],
  [0x000010, 0x1a2a5a],
  [0x3a0a02, 0xff6a1a],
  [0x20242c, 0x8a93a2],
];
SEA_COLORS.splice(8, 0, [0x1c1c20, 0x8a8a92], [0x0f3a5a, 0x7ae8d0]);
SEA_COLORS.splice(10, 0, [0x4a6a8a, 0xc8dcf0], [0x8a5a2a, 0xffd09a]);
const waterC = SEA_COLORS.map(([a, b]) => ({ deep: new THREE.Color(a), shallow: new THREE.Color(b) }));
function tintWater(ww: readonly number[]): void {
  const d = water.uniforms.uDeep.value as THREE.Color;
  const s = water.uniforms.uShallow.value as THREE.Color;
  d.setRGB(0, 0, 0);
  s.setRGB(0, 0, 0);
  for (let i = 0; i < PLACE_COUNT; i++) {
    d.r += waterC[i].deep.r * ww[i];
    d.g += waterC[i].deep.g * ww[i];
    d.b += waterC[i].deep.b * ww[i];
    s.r += waterC[i].shallow.r * ww[i];
    s.g += waterC[i].shallow.g * ww[i];
    s.b += waterC[i].shallow.b * ww[i];
  }
}

function objective(pi: number): string {
  if (pi === STILL) return save.ended ? "Fly free" : "Listen";
  if (save.lit[pi]) {
    const n = save.contracts[pi] ?? 0;
    return n < PER_WORLD ? `Contract ${n + 1} of ${PER_WORLD} · ${CONTRACTS[pi][n].title}` : "Contracts done. Try a portal";
  }
  if (save.got[pi] < NEED[pi]) return `Sparks · ${NEED[pi] - save.got[pi]} to go`;
  if (!save.gates[pi]) return "Fly the lit rings";
  if (!save.keeper[pi]) return "Find the keeper";
  if (!save.deeds.includes(`g:${pi}`)) return "Fly through the Guardian's ring";
  return "Fly to the lantern";
}

const taught = new Set<string>(
  (() => {
    try {
      return JSON.parse(localStorage.getItem("driftlight.taught") ?? "[]") as string[];
    } catch {
      return [];
    }
  })(),
);
let coachGap = 0;
const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
function learn(id: string): void {
  if (taught.has(id)) return;
  taught.add(id);
  try {
    localStorage.setItem("driftlight.taught", JSON.stringify([...taught]));
  } catch {
    /* private mode */
  }
}
function teach(id: string, text: string, ms = 6500): void {
  if (taught.has(id)) return;
  learn(id);
  ui.hint(text, ms);
  coachGap = ms / 1000 + 2.5;
}
/** One short lesson at the moment it matters. Each is shown once, ever. */
function coach(dt: number): void {
  if (!playing) return;
  if (Math.abs(input.steer) > 0.3) learn("steer");
  if (input.boost) learn("boost");
  coachGap -= dt;
  if (dead || ui.speaking || jobs.active || coachGap > 0 || sinceBegin < 3) return;
  const near2 = (x: number, z: number): number => Math.hypot(x - craft.pos.x, z - craft.pos.z);
  if (!taught.has("steer") && sinceBegin > 4) return teach("steer", coarse ? "Drag to steer. Drag up to dive for speed." : "Move the mouse or press A D to steer. W dives for speed.");
  if (nearD < 210) return teach("solid", "Towers and buildings end the run. Steer around them. Trees and posts only break.", 7500);
  if (hazards.nearestAhead(craft) < 260) return teach("hazard", "Spikes, mines and light curtains end the run. Go around.", 7000);
  if (police.stars >= 1) return teach("warden", "Wardens chase when you smash things. Outrun them, or sit in a lit lantern's glow.", 7500);
  if (!walker.on && w[7] > 0.55) return teach("dragon", "Press F to breathe fire. Fly at a brazier to light it.", 7500);
  if (!walker.on && w[6] > 0.55) return teach("orbit", "Skim a gravity well's rim to slingshot. The dark core ends the run.", 7500);
  if (!walker.on && sinceBegin > 50 && craft.pos.y - Math.max(craft.contact.ground, 0) < 40) return teach("walk", coarse ? "Fly low and tap Walk to land. Relics lie on the ground." : "Fly low and press V to land and walk. Relics lie on the ground.", 7500);
  if (!taught.has("boost") && sinceBegin > 14) return teach("boost", coarse ? "Hold Gust to burst forward." : "Hold Space to gust. Sparks refill it.");
  if (sinceBegin > 24) return teach("spark", `Fly through the glowing sparks. ${NEED[Math.min(dominant(w), 5)]} light the lantern.`);
  for (const q of quests) if (near2(q.x, q.z) < 520) return teach("stone", "The beam stone hands out jobs. Fly into it.", 7000);
  for (const g of gates) if (near2(g.x, g.z) < 520) return teach("portal", "Portals cross into other worlds. Fly through.", 7000);
}

function refreshHud(pi: number): void {
  const wt = wayText(pi);
  ui.setObjective(wt ? `${objective(pi)} · ${wt}` : objective(pi));
  const rows: { label: string; value: string; done: boolean }[] = [];
  const markers: Marker[] = [];
  const bear = (x: number, z: number): number => -angDiff(Math.atan2(x - craft.pos.x, z - craft.pos.z), craft.yaw);
  if (pi < STILL) {
    rows.push({ label: "sparks", value: `${Math.min(save.got[pi], NEED[pi])}/${NEED[pi]}`, done: save.got[pi] >= NEED[pi] });
    rows.push({ label: "course", value: save.gates[pi] ? "done" : `${game.gateProgress()}/${GATES}`, done: save.gates[pi] });
    rows.push({ label: LORE[pi].keeper.name, value: save.keeper[pi] ? "heard" : "find", done: save.keeper[pi] });
    const sparksDone = save.got[pi] >= NEED[pi];
    const courseHot = sparksDone && !save.gates[pi];
    const keeperHot = sparksDone && save.gates[pi] && !save.keeper[pi];
    const lanternHot = sparksDone && save.gates[pi] && save.keeper[pi] && !save.lit[pi];
    if (!save.keeper[pi]) {
      const k = keeperPos(pi);
      markers.push({ label: "Keeper", bearing: bear(k.x, k.z), hot: keeperHot });
    }
    const nw = nextWay(pi);
    if (nw) markers.push({ label: "Waystone", bearing: bear(nw.x, nw.z) });
    const g = game.gatePos();
    if (g && !save.gates[pi]) markers.push({ label: game.gateProgress() === 0 ? "Course" : "Gate", bearing: bear(g.x, g.z), hot: courseHot });
    if (!save.lit[pi]) {
      const b = beaconPos(pi);
      markers.push({ label: "Lantern", bearing: bear(b.x, b.z), hot: lanternHot });
    }
  } else {
    rows.push({ label: "lanterns", value: `${game.litCount()}/${STILL}`, done: game.litCount() >= STILL });
    if (game.litCount() >= STILL) {
      const b = beaconPos(STILL);
      markers.push({ label: "Still Point", bearing: bear(b.x, b.z) });
    }
  }
  if (pi < STILL && save.lit[pi] && game.litCount() < STILL) {
    // Lead the way to the nearest lantern still dark.
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < STILL; i++) {
      if (save.lit[i]) continue;
      const b = beaconPos(i);
      const d = Math.hypot(b.x - craft.pos.x, b.z - craft.pos.z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) {
      const b = beaconPos(best);
      markers.push({ label: names(best), bearing: bear(b.x, b.z) });
    }
  }
  if (game.litCount() >= STILL && pi < STILL) {
    const b = beaconPos(STILL);
    markers.push({ label: "Still Point", bearing: bear(b.x, b.z) });
  }
  let gd = Infinity;
  let gg = gates[0];
  for (const g of gates) {
    const d = Math.hypot(g.x - craft.pos.x, g.z - craft.pos.z);
    if (d < gd) {
      gd = d;
      gg = g;
    }
  }
  const cp = police.stars > 0 ? police.nearest(craft) : null;
  if (cp) markers.push({ label: "Warden", bearing: bear(cp.x, cp.z) });
  if (gd < 2400) markers.push({ label: "Portal", bearing: bear(gg.x, gg.z) });
  const dt0 = walker.on ? null : mech.target(pi, save.deeds);
  if (dt0) markers.push({ label: "Destination", bearing: bear(dt0.x, dt0.z), hot: true });
  let qd = Infinity;
  let qq = quests[0];
  for (const q of quests) {
    const d = Math.hypot(q.x - craft.pos.x, q.z - craft.pos.z);
    if (d < qd) {
      qd = d;
      qq = q;
    }
  }
  if (qd < 2000) markers.push({ label: "Job", bearing: bear(qq.x, qq.z), hot: pi < STILL && save.lit[pi] && (save.contracts[pi] ?? 0) < PER_WORLD });
  const et = jobs.target() ?? events.target();
  if (et) markers.push({ label: "Event", bearing: bear(et.x, et.z) });
  ui.setQuests(rows);
  ui.setMarkers(markers);
}

function updateEnding(dt: number): void {
  const prev = endingT;
  endingT += dt;
  if (prev < 2.4 && endingT >= 2.4) {
    ui.say(ENDING.map((t) => ({ text: t })), () => {
      ui.flash(false);
      ending = false;
      game.endingReset();
      ui.toast("The weather leans in. Fly on.", 4000);
      store(save);
    });
  }
}

requestAnimationFrame(frame);
if (import.meta.env.DEV) {
  (window as unknown as { __dl: object }).__dl = {
    perf, walker, mech,
    sound,
    craft, rig, keys, get game() { return game; }, get save() { return save; }, terrain, props, scene, ui, water, env,
    freeze: (v: boolean) => (freeze = v), guardian, coins,
    tp: (i: number, y = 150, yaw = 0) => { scarfReady = false; keys.clear(); craft.reset(PLACES[i].x, y, PLACES[i].z, yaw); rig.snap(); props.update(craft.pos.x, craft.pos.z, 900, true); },
    at: (x: number, y: number, z: number, yaw = 0) => { scarfReady = false; craft.reset(x, y, z, yaw); rig.snap(); props.update(x, z, 900, true); },
    begin: () => begin(true),
    hooks, groundHeight, events, hazards, police, applyUpgrades, aegisState: () => aegis, wick, warp, jobs, hurt, startJob, gates, rewind, get rewindCharge() { return rewindCharge; }, quests, travel, get hull() { return hull; }, missions: () => missions, body, variants: () => variants,
    ev: (id: string) => events.force(id, craft, { place: dominant(w), safe: false, busy: false, lit: save.lit, pulse: 0 }),
  };
}
