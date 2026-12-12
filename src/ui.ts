import "./style.css";
import { PLACES, PLACE_COUNT, STILL } from "./places";
import { PORTAL_BUILD, portal } from "./ads";
import { ARRIVALS, LORE, type Reply } from "./story";
import type { Save } from "./save";
import { CAMERAS } from "./craft";
import { NEED } from "./game";
import { gigText } from "./missions";
import { UPGRADES, level, price } from "./upgrades";
import { MARKS } from "./marks";
import { JOB_NAMES, VERSES } from "./verses";
import { CONTROLS, DANGERS } from "./cause";
import { CONTRACTS } from "./contracts";
import { SHOP, type ShopItem } from "./shop";
import type { Opts } from "./opts";

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document): T => root.querySelector(sel) as T;

export interface UIHandlers {
  begin(cont: boolean, daily?: boolean): void;
  share(): void;
  postcard(): void;
  travelTo(i: number): void;
  cam(): void;
  sound(): void;
  journal(open: boolean): void;
  boost(on: boolean): void;
  choose(n: number): void;
  buy(id: string): void;
  shop(id: string): void;
  opt(key: string, value: number | boolean): void;
  rewind(): void;
  fire(on: boolean): void;
  walk(): void;
}

/** A small mark in front of each compass label. */
const MARK_ICON: Record<string, string> = { Course: "\u25CE", Gate: "\u25CE", Job: "\u25C6", Destination: "\u27A4", Keeper: "\u2726", Waystone: "\u25C7", Portal: "\u25CC", Lantern: "\u2738", "Still Point": "\u2738" };

export interface Marker {
  label: string;
  /** Radians the target lies left (-) or right (+) of the heading. */
  bearing: number;
  /** The next thing to do. */
  hot?: boolean;
}

const lineTime = (t: string): number => 1.4 + 0.22 * t.split(/\s+/).length;

/** All the words and panels. Each place gets its own way of showing a title or a find. */
export class UI {
  private root: HTMLElement;
  private cap: HTMLElement;
  private choices: HTMLElement;
  private toastEl: HTMLElement;
  private hintEl: HTMLElement;
  private ptitle: HTMLElement;
  private card: HTMLElement;
  private journalEl: HTMLElement;
  private compass: HTMLElement;
  private quests: HTMLElement;
  private pips: HTMLElement;
  private gust: HTMLElement;
  private placeName: HTMLElement;
  private title: HTMLElement;
  private hud: HTMLElement;
  private fadeEl: HTMLElement;
  private queue: { who: string; text: string; done?: () => void }[] = [];
  private cur: { done?: () => void } | null = null;
  private capLeft = 0;
  private markers = new Map<string, HTMLElement>();
  private banner: HTMLElement;
  private gigsEl: HTMLElement;
  private bars: HTMLElement;
  private hullEl: HTMLElement;
  private overEl: HTMLElement;
  private nChoices = 0;
  busy = false;

  constructor(private h: UIHandlers, save: Save) {
    this.root = $("#ui");
    this.root.innerHTML = `
      <div class="hud hide" id="hud">
        <div class="place"><b id="pname"></b><div class="pips" id="pips"></div><div class="obj" id="obj"></div><div class="quests" id="quests"></div><div class="gigs" id="gigs"></div></div>
        <div class="compass" id="compass"></div>
        <div class="prox" id="prox"></div>
        <div class="banner" id="banner"><b></b><span></span></div>
        <div class="combo" id="combo"><b></b><i></i></div><div class="tools"><button class="btn ic" id="b-card" title="Capture postcard · P" aria-label="Capture postcard"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 16l4.5-4.5 3.5 3.5 2.5-2.5L19 16"/><circle cx="9" cy="8" r="1.2"/></svg></button><button class="btn ic" id="b-cam" title="Camera" aria-label="Camera"><svg viewBox="0 0 24 24"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg></button><button class="btn ic" id="b-j" title="Journal" aria-label="Journal"><svg viewBox="0 0 24 24"><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 8h6M9 12h6"/></svg></button><button class="btn ic" id="b-snd" title="Sound" aria-label="Sound"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="w" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg></button></div>
        <div class="hull" id="hull"></div>
        <div class="wanted" id="wanted"></div><div class="gust" id="gust"><i></i></div><div class="rwm" id="rwm"><b>Rewind</b><kbd>R</kbd><i></i></div><div class="rwm agm" id="agm"><b>Aegis</b><kbd>auto</kbd><i></i></div>
        <div class="touch"><button class="btn" id="b-rw">Rewind</button><button class="btn" id="b-fire">Fire</button><button class="btn" id="b-boost">Gust</button><button class="btn" id="b-walk">Walk</button></div>
      </div>
      <div class="bars" id="bars"><i></i><i></i></div>
      <p class="caption" id="cap" aria-live="polite"></p>
      <div class="choices" id="choices"></div>
      <p class="hint" id="hint"></p>
      <p class="toast" id="toast"></p>
      <div class="ptitle" id="ptitle"><small></small><h2></h2><p></p><b class="cap"></b></div>
      <div class="card" id="card"><small></small><h3></h3><p></p></div>
      <div class="journal" id="journal"></div>
      <div class="draft" id="draft"></div>
      <div class="boss" id="boss"><b></b><span><i></i></span></div>
      <div class="coins" id="coins"></div>
      <div class="over" id="over"></div>
      <div class="fade" id="fade"></div>
      <div class="rotate" id="rotate" role="dialog" aria-label="Turn your phone sideways"><p>Turn your phone sideways for the full view.</p><button class="btn" id="rotate-ok">Fly anyway</button></div>
      <div class="title" id="title"><div class="box"><h1>Driftlight</h1><p>Search for the last light.</p><div id="tbtns"></div><small id="tsmall"></small></div></div>`;
    this.cap = $("#cap");
    this.choices = $("#choices");
    this.toastEl = $("#toast");
    this.hintEl = $("#hint");
    this.ptitle = $("#ptitle");
    this.card = $("#card");
    this.journalEl = $("#journal");
    this.compass = $("#compass");
    this.quests = $("#quests");
    this.pips = $("#pips");
    this.gust = $("#gust");
    this.placeName = $("#pname");
    this.title = $("#title");
    $("#rotate-ok").addEventListener("click", () => $("#rotate").classList.add("gone"));
    this.hud = $("#hud");
    this.fadeEl = $("#fade");
    this.banner = $("#banner");
    this.hullEl = $("#hull");
    this.overEl = $("#over");
    for (let i = 0; i < 5; i++) this.hullEl.append(document.createElement("i"));
    this.gigsEl = $("#gigs");
    this.bars = $("#bars");
    const started = save.intro || save.taken.length > 0;
    const tb = $("#tbtns");
    const mk = (label: string, cont: boolean): void => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = label;
      b.addEventListener("click", () => h.begin(cont));
      tb.append(b);
    };
    mk(started ? "Continue" : "Begin", true);
    if (started) mk("New journey", false);
    $("#tsmall").innerHTML = "A D or arrows steer · W S climb and dive · Space gust · C camera · L art style · J journal · R rewind";
    for (let i = 0; i < STILL; i++) this.pips.append(document.createElement("i"));
    $("#b-cam").addEventListener("click", () => h.cam());
    $("#b-card").addEventListener("click", () => h.postcard());
    $("#b-snd").addEventListener("click", () => h.sound());
    $("#b-j").addEventListener("click", () => h.journal(true));
    $("#b-rw").addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      h.rewind();
    });
    $("#b-walk").addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      h.walk();
    });
    const bf = $("#b-fire");
    bf.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      h.fire(true);
    });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) bf.addEventListener(ev, () => h.fire(false));
    const bb = $("#b-boost");
    bb.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      h.boost(true);
    });
    const up = (): void => h.boost(false);
    bb.addEventListener("pointerup", up);
    bb.addEventListener("pointercancel", up);
    bb.addEventListener("pointerleave", up);
  }

  /** When the big title has fully gone, so the first world title never appears on top of it. */
  private titleGoneAt = 0;

  private proxEl: HTMLElement | null = null;
  private proxV = 0;
  /** A dark edge that rises as something solid closes in. 0 is nothing near, 1 is about to touch. */
  setProximity(v: number): void {
    const q = Math.round(v * 40) / 40;
    if (q === this.proxV) return;
    this.proxV = q;
    (this.proxEl ??= $("#prox")).style.opacity = String(q);
  }

  hideTitle(): void {
    // Out in a blink, then the world's own title comes in: two serif headings are never on screen together.
    this.title.style.transition = "opacity 0.15s ease";
    this.title.classList.add("hide");
    this.hud.classList.remove("hide");
    this.titleGoneAt = performance.now() + 220;
    window.setTimeout(() => (this.title.style.display = "none"), 200);
  }

  setAccent(c: string): void {
    this.root.style.setProperty("--ac", c);
  }

  setPlaceName(i: number): void {
    this.placeName.textContent = PLACES[i].name.replace(/^The /, "");
  }

  setLit(lit: boolean[]): void {
    [...this.pips.children].forEach((p, i) => p.classList.toggle("on", !!lit[i]));
  }

  setWanted(stars: number, bust: number): void {
    const el = $("#wanted");
    if (stars <= 0) {
      el.className = "wanted";
      return;
    }
    el.className = "wanted on";
    el.innerHTML = `<b>${"★".repeat(stars)}<s>${"★".repeat(5 - stars)}</s></b><i style="width:${Math.round(bust * 100)}%"></i>`;
  }

  setObjective(text: string): void {
    const el = $("#obj");
    if (el.textContent !== text) el.textContent = text;
  }

  setCombo(mult: number, k: number): void {
    const el = $("#combo");
    el.classList.toggle("on", mult > 1);
    if (mult > 1) {
      ($("b", el) as HTMLElement).textContent = `x${mult}`;
      ($("i", el) as HTMLElement).style.width = `${Math.round(k * 56)}px`;
    }
  }

  flashWarn(): void {
    const el = $("#agm");
    el.classList.remove("warn");
    void el.offsetWidth;
    el.classList.add("warn");
  }

  setAegis(k: number, lvl: number): void {
    const el = $("#agm");
    el.classList.toggle("down", lvl > 0 && k < 1);
    el.style.display = lvl > 0 ? "" : "none";
    ($("i", el) as HTMLElement).style.width = `${Math.round(k * 90)}px`;
    el.classList.toggle("ready", k >= 1);
  }

  setRewind(k: number): void {
    const el = $("#rwm");
    ($("i", el) as HTMLElement).style.width = `${Math.round(k * 90)}px`;
    el.classList.toggle("ready", k >= 1);
  }

  setGust(v: number): void {
    ($("i", this.gust) as HTMLElement).style.width = `${Math.round(v * 100)}%`;
    this.gust.classList.toggle("low", v < 0.12);
  }

  /** The event banner: one slot, animated per kind of event. */
  setBanner(id: string | null, title = "", info = ""): void {
    const b = this.banner;
    if (!id) {
      b.classList.remove("on");
      return;
    }
    const cls = `banner e-${id}`;
    if (!b.classList.contains("on") || b.dataset.id !== id) {
      b.className = cls;
      b.dataset.id = id;
      $("b", b).textContent = title;
      void b.offsetWidth;
      b.classList.add("on");
    }
    const s = $("span", b);
    if (s.textContent !== info) s.textContent = info;
  }

  setHull(n: number, max: number): void {
    [...this.hullEl.children].forEach((p, i) => {
      p.classList.toggle("on", i < n);
      (p as HTMLElement).style.display = i < max ? "" : "none";
    });
    this.hullEl.classList.toggle("low", n <= 1);
  }

  hideHud(on: boolean): void {
    this.hud.classList.toggle("hide", on);
  }

  /** Game over: shown in the style of the world you fell in. */
  showOver(place: number, lines: string[], retry: () => void, rewind: (() => void) | null = null, why: { what: string; tip: string } | null = null, adRewind: (() => void) | null = null): void {
    const p = PLACES[place];
    this.overEl.className = `over on t-${p.id}`;
    this.overEl.style.setProperty("--ac", p.accent);
    this.overEl.innerHTML = `<div class="ov"><h2>Game over</h2>${why ? `<p class="why"><b>${why.what}</b>${why.tip}</p>` : ""}<p>${lines.join("<br>")}</p><div class="ob"><button class="btn" id="ov-r">Back in</button>${rewind ? '<button class="btn" id="ov-w">Rewind · R</button>' : ""}${adRewind ? '<button class="btn" id="ov-a">Watch a video to rewind</button>' : ""}</div>${rewind ? '<p class="ovh">Rewind undoes the last seconds. It recharges while you fly.</p>' : ""}</div>`;
    if (rewind)
      $("#ov-w").addEventListener("click", () => {
        this.hideOver();
        rewind();
      });
    if (adRewind)
      $("#ov-a").addEventListener("click", () => {
        this.hideOver();
        adRewind();
      });
    $("#ov-r").addEventListener("click", () => {
      this.hideOver();
      retry();
    });
  }

  hideOver(): void {
    this.overEl.classList.remove("on");
  }

  get overShown(): boolean {
    return this.overEl.classList.contains("on");
  }

  /** Letterbox bars: wide for talk and set pieces, open for flight. */
  setBars(on: boolean): void {
    this.bars.classList.toggle("on", on);
  }

  setGigs(rows: { label: string; value: string }[], shine: number): void {
    const html = `<h4>Gigs<em>${shine} shine</em></h4>` + rows.map((r) => `<div><span>${r.value}</span>${r.label}</div>`).join("");
    if (this.gigsEl.innerHTML !== html) this.gigsEl.innerHTML = html;
  }

  setQuests(rows: { label: string; value: string; done: boolean }[]): void {
    const html = rows.map((r) => `<div class="${r.done ? "done" : ""}"><span>${r.value}</span>${r.label}</div>`).join("");
    if (this.quests.innerHTML !== html) this.quests.innerHTML = html;
  }

  setMarkers(ms: Marker[]): void {
    const seen = new Set<string>();
    // One word at a time: the Destination, else the next thing to do. Every other marker is a dot.
    const top = ms.find((m) => m.label === "Destination") ?? ms.find((m) => m.hot) ?? ms[0];
    for (const m of ms) {
      seen.add(m.label);
      let el = this.markers.get(m.label);
      if (!el) {
        el = document.createElement("span");
        el.className = "mk";
        this.compass.append(el);
        this.markers.set(m.label, el);
      }
      const isTop = m === top;
      const mode = isTop ? "top" : "dot";
      if (el.dataset.mode !== mode) {
        el.dataset.mode = mode;
        el.textContent = isTop ? `${MARK_ICON[m.label] ?? "\u25C6"} ${m.label}` : "";
        el.classList.toggle("dot", !isTop);
        el.title = m.label;
      }
      const a = Math.atan2(Math.sin(m.bearing), Math.cos(m.bearing));
      const off = Math.abs(a) > Math.PI / 2;
      const c = Math.max(-1, Math.min(1, a / (Math.PI / 2)));
      el.style.left = `${50 + c * 48}%`;
      el.classList.toggle("off", off);
      el.classList.toggle("hot", m.hot === true);
    }
    for (const [k, el] of this.markers) if (!seen.has(k)) {
      el.remove();
      this.markers.delete(k);
    }
    // A dot that would sit under the label steps aside, so the word never has a mark through it.
    const topEl = top ? this.markers.get(top.label) : undefined;
    if (topEl) {
      const w = this.compass.clientWidth || 1;
      const tx = (parseFloat(topEl.style.left) / 100) * w;
      const half = topEl.offsetWidth / 2 + 8;
      for (const el of this.markers.values()) {
        if (el === topEl) continue;
        el.style.visibility = Math.abs((parseFloat(el.style.left) / 100) * w - tx) < half ? "hidden" : "";
      }
    }
  }

  setCamLabel(mode: string): void {
    $("#b-cam").title = `Camera · ${mode}`;
  }

  setSound(on: boolean): void {
    $("#b-snd").classList.toggle("off", !on);
  }

  toast(text: string, ms = 2600): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add("on");
    this.later(() => this.toastEl.classList.remove("on"), ms);
  }

  hint(text: string, ms = 4200): void {
    this.hintEl.textContent = text;
    this.hintEl.classList.add("on");
    this.later(() => this.hintEl.classList.remove("on"), ms);
  }

  private later(fn: () => void, ms: number): void {
    window.setTimeout(fn, ms);
  }

  /** Big place title, animated in that place's own way. */
  placeTitle(i: number): void {
    const wait = this.titleGoneAt - performance.now();
    if (wait > 0) {
      window.setTimeout(() => this.placeTitle(i), wait);
      return;
    }
    const p = PLACES[i];
    this.ptitle.className = "ptitle";
    $("h2", this.ptitle).textContent = p.name;
    $("p", this.ptitle).textContent = p.line;
    $("small", this.ptitle).textContent = VERSES[i].genre;
    $(".cap", this.ptitle).textContent = ARRIVALS[i];
    void this.ptitle.offsetWidth;
    this.ptitle.classList.add(`t-${p.id}`, "on");
    this.setAccent(p.accent);
  }

  discover(i: number, k: number): void {
    const l = LORE[i].landmarks[k];
    this.card.className = `card t-${PLACES[i].id}`;
    $("small", this.card).textContent = `${k === 6 ? "Secret" : "Found"} · ${PLACES[i].name.replace(/^The /, "")}`;
    $("h3", this.card).textContent = l.title;
    $("p", this.card).textContent = l.text;
    void this.card.offsetWidth;
    this.card.classList.add("on");
    this.later(() => this.card.classList.remove("on"), 7200);
  }

  /** Queues captions: each word rises in turn. `done` runs after the last. */
  say(lines: { who?: string; text: string }[], done?: () => void): void {
    lines.forEach((l, n) => this.queue.push({ who: l.who ?? "", text: l.text, done: n === lines.length - 1 ? done : undefined }));
    if (!lines.length && done) done();
    else if (this.capLeft <= 0) this.next();
  }

  get speaking(): boolean {
    return this.capLeft > 0 || this.queue.length > 0 || this.cur !== null;
  }

  private next(): void {
    const l = this.queue.shift();
    if (!l) {
      this.cap.classList.remove("on");
      this.capLeft = 0;
      this.cur = null;
      return;
    }
    this.cur = l;
    this.cap.replaceChildren();
    if (l.who) {
      const b = document.createElement("b");
      b.textContent = l.who;
      this.cap.append(b);
    }
    l.text.split(" ").forEach((w, n) => {
      const s = document.createElement("span");
      s.textContent = w + " ";
      s.style.animationDelay = `${n * 75}ms`;
      this.cap.append(s);
    });
    this.cap.classList.remove("on");
    void this.cap.offsetWidth;
    this.cap.classList.add("on");
    this.capLeft = lineTime(l.text);
  }

  tick(dt: number): void {
    if (this.capLeft > 0) {
      this.capLeft -= dt;
      if (this.capLeft <= 0) {
        const d = this.cur?.done;
        this.cur = null;
        if (this.queue.length) this.next();
        else {
          this.capLeft = 0;
          this.cap.classList.remove("on");
        }
        if (d) d();
      }
    }
  }

  ask(replies: [Reply, Reply]): void {
    this.choices.replaceChildren();
    this.nChoices = replies.length;
    replies.forEach((r, n) => {
      const b = document.createElement("button");
      b.className = "btn";
      b.innerHTML = `<kbd>${n + 1}</kbd>`;
      b.append(document.createTextNode(r.label));
      b.addEventListener("click", () => this.pick(n));
      this.choices.append(b);
    });
  }

  pick(n: number): void {
    if (!this.nChoices || n >= this.nChoices) return;
    this.nChoices = 0;
    this.choices.replaceChildren();
    this.h.choose(n);
  }

  get choosing(): boolean {
    return this.nChoices > 0;
  }

  flash(on: boolean): void {
    this.fadeEl.classList.toggle("on", on);
  }

  private draftEl: HTMLElement | null = null;
  private draftDone: ((i: number) => void) | null = null;

  /** Choose one of three boons. Keys 1 to 3 or a tap. */
  draft(title: string, options: { name: string; text: string; have: number }[], done: (i: number) => void): void {
    this.draftEl = this.draftEl ?? $("#draft");
    this.draftDone = done;
    this.draftEl.innerHTML = `<h3>${title}</h3><div class="dcards">${options.map((o, i) => `<button class="dcard" data-d="${i}"><i>${i + 1}</i><b>${o.name}</b><small>${o.text}</small><span>${o.have > 0 ? "Level " + (o.have + 1) : "New"}</span></button>`).join("")}</div>`;
    this.draftEl.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => this.pickDraft(Number((b as HTMLElement).dataset.d))));
    this.draftEl.classList.add("on");
  }

  get drafting(): boolean {
    return !!this.draftEl?.classList.contains("on");
  }

  pickDraft(i: number): void {
    if (!this.drafting || !this.draftDone) return;
    const f = this.draftDone;
    this.draftDone = null;
    this.draftEl!.classList.remove("on");
    f(i);
  }

  private bossEl: HTMLElement | null = null;
  private coinsEl: HTMLElement | null = null;
  private coinsShown = -1;

  setBoss(name: string | null, frac: number): void {
    this.bossEl = this.bossEl ?? $("#boss");
    this.bossEl.classList.toggle("on", name !== null);
    if (name === null) return;
    const b = $("b", this.bossEl);
    if (b.textContent !== name) b.textContent = name;
    $("i", this.bossEl).style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%";
  }

  setCoins(n: number): void {
    if (n === this.coinsShown) return;
    this.coinsShown = n;
    this.coinsEl = this.coinsEl ?? $("#coins");
    this.coinsEl.textContent = n.toLocaleString("en");
  }

  /** Player options, shown in the Settings tab. Set by the game. */
  opts: Opts | null = null;

  private jTab = 0;
  private jLast: { save: Save; here: number } | null = null;

  /** The command deck: one panel at a time, so nothing is listed that you are not looking at. */
  openJournal(save: Save, open: boolean, here = this.jLast?.here ?? 0): void {
    if (!open) {
      this.journalEl.classList.remove("on");
      return;
    }
    this.jLast = { save, here };
    const sealed = (i: number): boolean => i === PLACE_COUNT - 1 && !save.lit.slice(0, PLACE_COUNT - 1).every(Boolean);
    const lit = save.lit.slice(0, STILL).filter(Boolean).length;
    const found = save.found.length;
    const tabs = ["Worlds", "Mission", "Shop", "Codex", "Guide", "Settings"];
    const rank = Math.min(9, Math.floor((lit * 2 + save.done / 3 + save.marks.length / 4) / 2));
    const ranks = ["Drifter", "Courier", "Runner", "Seamrunner", "Stitcher", "Warden-proof", "Anchor", "Lightbearer", "Keystone", "Mythic"];
    let body = "";
    if (this.jTab === 0) {
      body = `<div class="jw">${PLACES.map((p, i) => {
        const need = NEED[i] || 1;
        const pct = i === PLACE_COUNT - 1 ? (save.ended ? 100 : 0) : Math.round((100 * (save.lit[i] ? 1 : Math.min(save.got[i], need) / need)) * (save.lit[i] ? 1 : 0.85));
        const state = sealed(i) ? "Sealed" : i === PLACE_COUNT - 1 ? (save.ended ? "Stitched" : "Open") : save.lit[i] ? "Anchored" : "Frayed";
        return `<div class="jwc${i === here ? " here" : ""}${sealed(i) ? " off" : ""}" style="--ac:${p.accent}"><b>${p.name.replace(/^The /, "")}</b><small>${VERSES[i].genre}</small><div class="bar"><i style="width:${pct}%"></i></div><span class="stt">${state}</span>${i === here ? '<em>You are here</em>' : ""}</div>`;
      }).join("")}</div>`;
    } else if (this.jTab === 1) {
      const p = PLACES[here];
      const ct = CONTRACTS[here].map((c, n) => {
        const d = save.contracts[here] ?? 0;
        return `<div class="${d > n ? "got" : d === n ? "now" : ""}"><b>${c.title}</b><small>${d >= n ? c.brief : "Locked"}</small></div>`;
      }).join("");
      const gigs = save.gigs.map((g) => `<div><span>${Math.floor(g.n)}/${g.t}</span>${gigText(g)}<em>+${g.r}</em></div>`).join("");
      body = `<div class="jm" style="--ac:${p.accent}"><h3>${p.name}</h3><p>${save.lit[here] ? "The anchor holds. Fly on." : here === STILL ? "Everything you stitched is waiting here." : `Gather ${NEED[here]} sparks, fly the gates, hear the Keeper, then light the lantern.`}</p><div class="ct">${ct}</div></div><div class="jgigs">${gigs}</div>`;
    } else if (this.jTab === 2) {
      body = `<div class="jshop"><div class="bal">${save.shine} shine</div>${UPGRADES.map((u) => {
        const l = level(save, u.id);
        const pr = price(save, u.id);
        return `<div class="up"><b>${u.name}</b><small>${u.text} Now ${u.note[l]}${pr !== null ? ", next " + u.note[l + 1] : ""}</small><span class="lv">${"●".repeat(l)}${"○".repeat(u.cost.length - l)}</span>${pr === null ? "<em>Full</em>" : `<button class="btn" data-up="${u.id}" ${save.shine < pr ? "disabled" : ""}>${pr}</button>`}</div>`;
      }).join("")}</div>`;
    } else if (this.jTab === 3) {
      body = `<div class="jcx">${PLACES.map((p, i) => {
        const got = LORE[i].landmarks.map((l, k) => (save.found.includes(`${i}:${k}`) ? `<li>${l.title}<small>${l.text}</small></li>` : "")).join("");
        const n = LORE[i].landmarks.filter((_, k) => save.found.includes(`${i}:${k}`)).length;
        return `<details style="--ac:${p.accent}"><summary>${p.name.replace(/^The /, "")}<span>${n}/${LORE[i].landmarks.length}</span></summary><ul>${got || "<li class='no'>Fly close to things to learn their story.</li>"}</ul></details>`;
      }).join("")}</div>`;
    } else if (this.jTab === 99) {
      body = `<div class="jmk">${MARKS.map((m) => (save.marks.includes(m.id) ? `<div class="got"><b>${m.name}</b><small>${m.text}</small></div>` : `<div><b>?</b><small>Not earned</small></div>`)).join("")}</div><div class="jmedals">${Object.entries(JOB_NAMES).map(([id, n]) => `<div><b>${n}</b><span>${["—", "Bronze", "Silver", "Gold"][save.medals[id] ?? 0]}</span></div>`).join("")}</div>`;
    } else if (this.jTab === 5 && this.opts) {
      const o = this.opts;
      const tog = (k: string, name: string, text: string, on: boolean): string => `<div class="up"><b>${name}</b><small>${text}</small><button class="btn" data-toggle="${k}" aria-pressed="${on}">${on ? "On" : "Off"}</button></div>`;
      body = `<div class="jshop"><div class="up"><b>Volume</b><small>Music and effects together.</small><input class="rng" type="range" min="0" max="100" value="${Math.round(o.vol * 100)}" data-range="vol" aria-label="Volume"></div>${tog("low", "Smooth mode", "A lighter picture for phones and older devices: lower resolution, softer edges.", o.low)}${tog("reduce", "Reduce motion", "No camera shake or zoom push, gentler crossings.", o.reduce)}${tog("big", "Large text", "Bigger heads-up display and menus.", o.big)}${tog("clear", "Clear shapes", "Solid obstacles wear bold stripes and the heads-up display gains outlines, so colour is never the only cue.", o.clear)}${tog("assist", "Assist mode", "Guardians take double damage and the Aegis recharges twice as fast.", o.assist)}${tog("haptics", "Vibration", "A small buzz for coins, hits and Guardians on phones.", o.haptics)}${save.lit.slice(0, STILL).every(Boolean) ? tog("zen", "Free flight", "Nothing ends the run. Fly any world, hit nothing, take your time.", o.zen) : '<div class="up"><b>Free flight</b><small>Light every lantern to unlock a mode where nothing ends the run.</small></div>'}</div>`;
    } else {
      body = `<div class="jshop jguide">${CONTROLS.map((c) => `<div class="up"><b>${c.craft}</b><small>${c.keys}</small></div>`).join("")}<div class="up"><b>One hit ends the run</b><small>${DANGERS.join(" · ")}</small></div></div>`;
    }
    if (this.jTab === 2) {
      const row = (it: ShopItem): string => {
        const own = it.kind === "livery" && save.shop.own.includes(it.id);
        const worn = save.shop.use === it.id;
        const label = it.kind === "livery" ? (own ? (worn ? "Worn" : "Wear") : it.cost + "") : it.cost + "";
        const dis = !own && save.shine < it.cost ? "disabled" : "";
        const dot = it.color ? `<i class="sw" style="background:${it.color}"></i>` : "";
        return `<div class="up"><b>${dot}${it.name}</b><small>${it.text}</small><button class="btn" data-shop="${it.id}" ${dis}>${label}</button></div>`;
      };
      body += `<div class="jshop"><h3>Supplies</h3>${SHOP.filter((x) => x.kind === "supply").map(row).join("")}<h3>Liveries</h3>${SHOP.filter((x) => x.kind === "livery").map(row).join("")}</div>`;
    }
    this.journalEl.innerHTML = `<div class="jhead"><div><h2>Multiverse</h2><div class="sub">${ranks[rank]} · ${lit}/${STILL} anchors · ${found} found · ${Math.round(save.time / 60)} min airborne · ${save.done} jobs · code ${save.seed.toString(36)}</div></div><div class="jbtn"><button class="btn jclose" id="jc">Close</button></div></div><nav class="jtabs">${tabs.map((t, n) => `<button class="jt${n === this.jTab ? " on" : ""}" data-tab="${n}">${t}</button>`).join("")}</nav><div class="jbody">${body}</div>`;
    // A quiet link to the studio's other game. Portals forbid outside links, so it only shows on the studio's own site.
    if (!PORTAL_BUILD && portal() === "none") this.journalEl.insertAdjacentHTML("beforeend", '<p class="studio"><a href="https://wind-weaver.coralctrl.workers.dev" target="_blank" rel="noopener">More from coralctrl · Wind-Weaver →</a></p>');
    this.journalEl.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
      this.jTab = Number((b as HTMLElement).dataset.tab);
      this.openJournal(save, true, here);
    }));
    this.journalEl.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => this.h.travelTo(Number((b as HTMLElement).dataset.go))));
    this.journalEl.querySelectorAll("[data-toggle]").forEach((b) => b.addEventListener("click", () => {
      const k = (b as HTMLElement).dataset.toggle as string;
      const on = b.getAttribute("aria-pressed") !== "true";
      this.h.opt(k, on);
      b.setAttribute("aria-pressed", String(on));
      b.textContent = on ? "On" : "Off";
    }));
    this.journalEl.querySelectorAll("[data-range]").forEach((b) => b.addEventListener("input", () => this.h.opt((b as HTMLElement).dataset.range as string, Number((b as HTMLInputElement).value) / 100)));
    this.journalEl.querySelectorAll("[data-shop]").forEach((b) => b.addEventListener("click", () => this.h.shop((b as HTMLElement).dataset.shop as string)));
    this.journalEl.querySelectorAll("[data-up]").forEach((b) => b.addEventListener("click", () => this.h.buy((b as HTMLElement).dataset.up as string)));
    $("#jc").addEventListener("click", () => this.h.journal(false));
    this.journalEl.classList.add("on");
  }

  camName(i: number): string {
    return CAMERAS[i];
  }
}
