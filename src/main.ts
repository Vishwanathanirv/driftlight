import * as THREE from "three";
import { CAMERAS, Craft, Rig, buildCraft, type CamMode, type Input } from "./craft";
import { Env } from "./env";
import { Post } from "./post";
import { Terrain, makeWater } from "./terrain";
import { Ambient, Bursts } from "./fx";
import { PLACES, PLACE_COUNT, STILL, dominant, groundHeight, weights } from "./places";
import { Props, clock } from "./props";
import { Game, NEED, type Hooks } from "./game";
import { UI, type Marker } from "./ui";
import { Sound } from "./audio";
import { ENDING, HINTS, LORE, PROLOGUE, CHEERS } from "./story";
import { GATES, beaconPos, keeperPos } from "./layout";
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
const body = buildCraft(new THREE.Color(PLACES[0].accent));
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
scene.add(body.group, body.scarf, shadow);
const post = new Post(renderer);

let save: Save = load();
const sound = new Sound();
sound.enabled = save.sound;
let game = new Game(save, bursts);
scene.add(game.group);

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
let journalOpen = false;
let playing = false;
let freeze = false;

const ui = new UI(
  {
    begin: (cont) => begin(cont),
    cam: () => cycleCam(),
    sound: () => {
      save.sound = !save.sound;
      sound.setEnabled(save.sound);
      ui.setSound(save.sound);
      store(save);
    },
    journal: (open) => toggleJournal(open),
    boost: (on) => (touchBoost = on),
    choose: (n) => choose(n),
  },
  save,
);
ui.setSound(save.sound);

window.addEventListener("keydown", (e) => {
  if (e.repeat || (import.meta.env.DEV && (window as unknown as { __noKeys?: boolean }).__noKeys)) return;
  keys.add(e.code);
  if (playing && (e.code === "Space" || e.code.startsWith("Arrow"))) {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }
  if (!playing) return;
  if (e.code === "KeyC") cycleCam();
  else if (e.code === "KeyJ" || e.code === "Tab") {
    e.preventDefault();
    toggleJournal(!journalOpen);
  } else if (e.code === "Escape") toggleJournal(false);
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

function cycleCam(): void {
  const m = rig.cycle();
  save.cam = m;
  ui.setCamLabel(m);
  ui.toast(`Camera · ${m}`, 1400);
}

function toggleJournal(open: boolean): void {
  journalOpen = open;
  ui.openJournal(save, open);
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
    (body.wingMat.color as THREE.Color).set(PLACES[i].accent);
    body.wingMat.emissive.set(PLACES[i].accent);
    (body.scarf.material as THREE.MeshBasicMaterial).color.set(PLACES[i].accent);
    sound.ping();
    save.at = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    store(save);
  },
  spark(chain, place) {
    sound.spark(place, chain);
    if (chain >= 5 && chain % 5 === 0) ui.toast(`${chain} in a row. ${CHEERS[chain % CHEERS.length]}`, 1500);
    if (hintStage === 3) {
      ui.hint(HINTS.spark);
      hintStage = 4;
    }
    if (save.got[place] % 6 === 0 && save.got[place] < NEED[place]) ui.toast(`${save.got[place]} of ${NEED[place]} sparks`, 1600);
  },
  discover(i, k, at) {
    ui.discover(i, k);
    sound.discover();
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
    const kg = game.keeperWorldPos(i);
    if (kg) focusOn(kg, 60);
    ui.say([...kp.lines.map((t) => ({ who: kp.name, text: t })), { who: kp.name, text: kp.ask }], () => ui.ask(kp.replies));
  },
  lit(i) {
    sound.chord(i);
    flashV = 0.6;
    ui.setLit(save.lit);
    env.glow = game.litCount() / 6;
    const b = beaconPos(i);
    focusOn(new THREE.Vector3(b.x, b.y + 80, b.z), 4.2);
    rig.shake = 0.5;
    ui.say([{ text: `The lantern of ${names(i)} burns again.` }, ...(game.litCount() === 6 ? [{ text: "All six burn. The Still Point is open." }] : [])]);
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

function choose(n: number): void {
  const i = talkPlace;
  if (i < 0) return;
  const kp = LORE[i].keeper;
  ui.say([{ who: kp.name, text: kp.replies[n].reply }, { who: kp.name, text: kp.gift }], () => {
    save.keeper[i] = true;
    game.talking = false;
    talkPlace = -1;
    rig.focus = null;
    hooks.thread(i, "keeper");
  });
}

function begin(cont: boolean): void {
  if (!cont) {
    save = fresh();
    game = rebuildGame();
  }
  sound.start();
  sound.setEnabled(save.sound);
  scarfReady = false;
  const st = cont ? save.at : null;
  if (st) craft.reset(st.x, st.y, st.z, st.yaw);
  else craft.reset(PLACES[0].x, 120, PLACES[0].z, 0);
  props.update(craft.pos.x, craft.pos.z, 900, true);
  rig.mode = (CAMERAS.includes(save.cam as CamMode) ? save.cam : "chase") as CamMode;
  if (rig.mode === "drift") rig.mode = "chase";
  rig.snap();
  ui.setCamLabel(rig.mode);
  ui.setLit(save.lit);
  ui.hideTitle();
  playing = true;
  sinceBegin = 0;
  env.glow = game.litCount() / 6;
  if (!save.intro) {
    save.intro = true;
    ui.say(PROLOGUE.map((t) => ({ text: t })));
    hintStage = 0;
  } else hintStage = 9;
  store(save);
}

function rebuildGame(): Game {
  scene.remove(game.group);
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
let adaptT = 0;
let uiT = 0;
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
  }
  const pos = body.scarf.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < scarfPts.length; i++) {
    const wd = 0.38 * (1 - i / scarfPts.length) + 0.05;
    pos.setXYZ(i * 2, scarfPts[i].x + tmpR.x * wd, scarfPts[i].y, scarfPts[i].z + tmpR.z * wd);
    pos.setXYZ(i * 2 + 1, scarfPts[i].x - tmpR.x * wd, scarfPts[i].y, scarfPts[i].z - tmpR.z * wd);
  }
  pos.needsUpdate = true;
}

function frame(now: number): void {
  const rawDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.05, rawDt);
  last = now;
  if (rawDt < 0.25) frameAvg += (rawDt * 1000 - frameAvg) * 0.05;
  adaptT += dt;
  if (adaptT > 2.5) {
    adaptT = 0;
    if (frameAvg > 26 && scale > 0.55) {
      scale = Math.max(0.55, scale - 0.15);
      resize();
    } else if (frameAvg < 14 && scale < 1) {
      scale = Math.min(1, scale + 0.1);
      resize();
    }
  }
  time += dt;
  weights(craft.pos.x, craft.pos.z, w);
  const pi = dominant(w);
  let pull = 0;
  let gust = 0;
  let fps = 0;
  for (let i = 0; i < PLACE_COUNT; i++) {
    pull += PLACES[i].air.pull * w[i];
    gust += PLACES[i].air.gust * w[i];
    if (w[i] > 0.55) fps = PLACES[i].fps;
  }
  const paused = journalOpen || freeze;
  if (playing) {
    const kx = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    const ky = ((keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0)) * (save.invert ? -1 : 1);
    input.steer = clamp(kx + pointerSteer, -1, 1);
    input.pitch = clamp(ky + pointerPitch * (save.invert ? -1 : 1), -1, 1);
    input.boost = keys.has("Space") || touchBoost || pointers > 1;
    input.slow = keys.has("ShiftLeft") || keys.has("ShiftRight") || game.talking;
    sinceBegin += dt;
    save.time += dt;
  } else {
    // Under the title the craft circles slowly.
    input.steer = 0.2;
    input.pitch = 0;
    input.boost = false;
    input.slow = false;
    if (craft.pos.y < 80) craft.pos.y = 80;
  }
  if (!paused) {
    craft.update(dt, input, { pull, gust }, game.lift(craft.pos.x, craft.pos.z), time);
    if (playing) game.update(dt, craft, time, hooks, fps);
  }
  terrain.update(craft.pos.x, craft.pos.z);
  clock.time.value = time;
  props.update(craft.pos.x, craft.pos.z, Math.min(1000, env.fog.far * 0.8));
  env.update(w, time, craft.pos);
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
  updateScarf(dt, fps);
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
  sound.update(dt, w, clamp((craft.speed - 34) / 116, 0, 1), craft.boosting, game.litCount());
  uiT += dt;
  if (playing && uiT > 0.1) {
    uiT = 0;
    ui.setGust(craft.gust);
    refreshHud(pi);
  }
  saveT += dt;
  if (playing && saveT > 12) {
    saveT = 0;
    save.at = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, yaw: craft.yaw };
    store(save);
  }
  // Hints in the first minute, only once.
  if (playing && hintStage < 3 && !ui.speaking) {
    if (hintStage === 0 && sinceBegin > 7) (ui.hint(HINTS.steer, 5000), (hintStage = 1));
    else if (hintStage === 1 && sinceBegin > 17) (ui.hint(HINTS.boost, 5000), (hintStage = 2));
    else if (hintStage === 2 && sinceBegin > 28) (ui.hint("Sparks hang in the air. Gates are lit rings. Keepers wait for you.", 6000), (hintStage = 3));
  }
  if (ending) updateEnding(dt);
  flashV = Math.max(0, flashV - dt * 1.4);
  post.render(scene, rig.cam, time, env.style, { flash: flashV, fade: fadeV });
  requestAnimationFrame(frame);
}

const tmpColor = new THREE.Color();
const SEA_COLORS: [number, number][] = [
  [0x1f6a86, 0x7cc4d0],
  [0x05201c, 0x1a5a48],
  [0x3a2f98, 0xa88cff],
  [0xb08a52, 0xe8d7a8],
  [0x4a2e14, 0xb88848],
  [0x0e0828, 0x6a2ab8],
  [0x20242c, 0x8a93a2],
];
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

function refreshHud(pi: number): void {
  const rows: { label: string; value: string; done: boolean }[] = [];
  const markers: Marker[] = [];
  const bear = (x: number, z: number): number => -angDiff(Math.atan2(x - craft.pos.x, z - craft.pos.z), craft.yaw);
  if (pi < STILL) {
    rows.push({ label: "sparks", value: `${Math.min(save.got[pi], NEED[pi])}/${NEED[pi]}`, done: save.got[pi] >= NEED[pi] });
    rows.push({ label: "course", value: save.gates[pi] ? "done" : `${game.gateProgress()}/${GATES}`, done: save.gates[pi] });
    rows.push({ label: LORE[pi].keeper.name, value: save.keeper[pi] ? "heard" : "find", done: save.keeper[pi] });
    if (!save.keeper[pi]) {
      const k = keeperPos(pi);
      markers.push({ label: "Keeper", bearing: bear(k.x, k.z) });
    }
    const g = game.gatePos();
    if (g && !save.gates[pi]) markers.push({ label: game.gateProgress() === 0 ? "Course" : "Gate", bearing: bear(g.x, g.z) });
    if (!save.lit[pi]) {
      const b = beaconPos(pi);
      markers.push({ label: "Lantern", bearing: bear(b.x, b.z) });
    }
  } else {
    rows.push({ label: "lanterns", value: `${game.litCount()}/6`, done: game.litCount() >= 6 });
    if (game.litCount() >= 6) {
      const b = beaconPos(STILL);
      markers.push({ label: "Still Point", bearing: bear(b.x, b.z) });
    }
  }
  if (pi < STILL && save.lit[pi] && game.litCount() < 6) {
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
  if (game.litCount() >= 6 && pi < STILL) {
    const b = beaconPos(STILL);
    markers.push({ label: "Still Point", bearing: bear(b.x, b.z) });
  }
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
    craft, rig, keys, get game() { return game; }, get save() { return save; }, terrain, props, scene, ui, water, env,
    freeze: (v: boolean) => (freeze = v),
    tp: (i: number, y = 150, yaw = 0) => { scarfReady = false; keys.clear(); craft.reset(PLACES[i].x, y, PLACES[i].z, yaw); rig.snap(); props.update(craft.pos.x, craft.pos.z, 900, true); },
    at: (x: number, y: number, z: number, yaw = 0) => { scarfReady = false; craft.reset(x, y, z, yaw); rig.snap(); props.update(x, z, 900, true); },
    begin: () => begin(true),
    hooks, groundHeight,
  };
}
