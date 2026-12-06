import * as THREE from "three";
import type { Bursts } from "./fx";
import type { Craft } from "./craft";
import { PLACES, PLACE_COUNT, STILL, groundHeight } from "./places";
import { clamp } from "./math";

export interface EventHooks {
  start(id: string, title: string, line: string): void;
  end(id: string, win: boolean, line: string, shine: number): void;
  hit(): void;
  note(k: number): void;
  rift(to: number, dim: string | null): void;
  ambush(): void;
  say(line: string): void;
}

const DIM_NAMES: Record<string, string> = { stage: "the Stage", skyline: "the Skyline", orbit: "Orbit", highway: "the Highway", hollow: "the Hollow" };
const DIM_LIST = Object.keys(DIM_NAMES);

export interface Ctx {
  place: number;
  /** True inside the glow of a lit lantern. */
  safe: boolean;
  busy: boolean;
  lit: readonly boolean[];
  /** 0..1 pulse on the beat. */
  pulse: number;
}

type Result = 0 | 1 | 2;

interface Ev {
  id: string;
  title: string;
  line: string;
  update(dt: number, c: Craft, time: number, ctx: Ctx): Result;
  info(): string;
  target(): THREE.Vector3 | null;
  winLine: string;
  loseLine: string;
  shine: number;
}

const gnd = (x: number, z: number): number => Math.max(groundHeight(x, z), 0);
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** The interruptions: something follows, something races, something opens. Nothing here ends the game. */
export class Events {
  readonly group = new THREE.Group();
  /** Added to the picture while an event is on. */
  readonly fx = { glitch: 0, shake: 0, red: 0 };
  tension = 0;
  private cur: Ev | null = null;
  private own: { geo: THREE.BufferGeometry[]; mat: THREE.Material[]; obj: THREE.Object3D[] } = { geo: [], mat: [], obj: [] };
  private wait = 55;
  private t = 0;

  constructor(
    private bursts: Bursts,
    private hooks: EventHooks,
  ) {}

  get active(): string | null {
    return this.cur ? this.cur.id : null;
  }

  status(): { title: string; info: string } | null {
    return this.cur ? { title: this.cur.title, info: this.cur.info() } : null;
  }

  target(): THREE.Vector3 | null {
    return this.cur ? this.cur.target() : null;
  }

  /** Drop the current event without a word. */
  cancel(): void {
    if (this.cur) this.finish(2, true);
  }

  /** Dev and testing: start one now. */
  force(id: string, c: Craft, ctx: Ctx): void {
    if (this.cur) this.finish(2, true);
    this.begin(id, c, ctx);
  }

  update(dt: number, c: Craft, time: number, ctx: Ctx): void {
    const k = 1 - Math.exp(-dt * 3);
    if (!this.cur) {
      this.fx.glitch += (0 - this.fx.glitch) * k;
      this.fx.shake += (0 - this.fx.shake) * k;
      this.fx.red += (0 - this.fx.red) * k;
      this.tension += (0 - this.tension) * (1 - Math.exp(-dt * 0.6));
      if (ctx.busy) return;
      this.wait -= dt;
      if (this.wait <= 0) this.begin(this.pick(ctx), c, ctx);
      return;
    }
    this.t += dt;
    const r = this.cur.update(dt, c, time, ctx);
    if (r !== 0) this.finish(r, false);
  }

  private pick(ctx: Ctx): string {
    const quiet = ctx.place === STILL;
    const bag: [string, number][] = [
      ["hush", quiet ? 0 : 3],
      ["rival", quiet ? 0 : 2],
      ["melody", 2],
      ["signal", 2],
      ["wind", quiet ? 0 : 1.5],
      ["rift", 2.6],
      ["ambush", quiet ? 0 : 2.2],
      ["drop", 2],
    ];
    let sum = 0;
    for (const [, w] of bag) sum += w;
    let r = Math.random() * sum;
    for (const [id, w] of bag) {
      r -= w;
      if (r <= 0 && w > 0) return id;
    }
    return "drop";
  }

  private begin(id: string, c: Craft, ctx: Ctx): void {
    const make: Record<string, (c: Craft, ctx: Ctx) => Ev> = {
      hush: (cc, x) => this.hush(cc, x),
      rival: (cc) => this.rival(cc),
      melody: (cc) => this.melody(cc),
      signal: (cc) => this.signal(cc),
      wind: (cc) => this.wind(cc),
      rift: (cc, x) => this.rift(cc, x),
      ambush: (cc) => this.ambush(cc),
      drop: (cc) => this.drop(cc),
    };
    const f = make[id] ?? make.drop;
    this.t = 0;
    this.cur = f(c, ctx);
    this.hooks.start(this.cur.id, this.cur.title, this.cur.line);
  }

  private finish(r: Result, silent: boolean): void {
    const e = this.cur;
    if (!e) return;
    this.cur = null;
    this.clearOwn();
    this.wait = rnd(45, 90);
    if (!silent) this.hooks.end(e.id, r === 1, r === 1 ? e.winLine : e.loseLine, r === 1 ? e.shine : 0);
  }

  private clearOwn(): void {
    for (const o of this.own.obj) this.group.remove(o);
    for (const g of this.own.geo) g.dispose();
    for (const m of this.own.mat) m.dispose();
    this.own = { geo: [], mat: [], obj: [] };
  }

  private track<T extends THREE.Object3D>(o: T): T {
    this.group.add(o);
    this.own.obj.push(o);
    return o;
  }

  private mat<T extends THREE.Material>(m: T): T {
    this.own.mat.push(m);
    return m;
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.own.geo.push(g);
    return g;
  }

  private glow(color: number, opacity = 0.9): THREE.MeshBasicMaterial {
    return this.mat(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
  }

  private ahead(c: Craft, dist: number, spread: number): THREE.Vector3 {
    const a = c.yaw + rnd(-spread, spread);
    const x = c.pos.x + Math.sin(a) * dist;
    const z = c.pos.z + Math.cos(a) * dist;
    return new THREE.Vector3(x, 0, z);
  }

  private beam(p: THREE.Vector3, color: number, h = 700): THREE.Mesh {
    const b = this.track(new THREE.Mesh(this.geo(new THREE.CylinderGeometry(2.2, 2.2, h, 8, 1, true)), this.glow(color, 0.3)));
    b.position.set(p.x, p.y + h / 2, p.z);
    return b;
  }

  // ---------------------------------------------------------------- the Hush
  private hush(c: Craft, _ctx: Ctx): Ev {
    const place = _ctx.place;
    const shape: THREE.BufferGeometry[] = [
      new THREE.ConeGeometry(2.2, 5, 3),
      new THREE.IcosahedronGeometry(2.6, 0),
      new THREE.OctahedronGeometry(3, 0).scale(1, 2.2, 1),
      new THREE.SphereGeometry(2.6, 8, 5).scale(1.3, 0.35, 1),
      new THREE.TorusGeometry(2.4, 0.7, 5, 8),
      new THREE.BoxGeometry(3.6, 1, 3.6),
      new THREE.IcosahedronGeometry(3, 1),
    ];
    const geo = this.geo(shape[place]);
    const mat = this.mat(new THREE.MeshStandardMaterial({ color: 0x08080d, emissive: new THREE.Color(0xff2d55), emissiveIntensity: 0.55, roughness: 0.6, flatShading: true }));
    const N = 6;
    const hush: { m: THREE.Mesh; v: THREE.Vector3; cd: number }[] = [];
    for (let i = 0; i < N; i++) {
      const m = this.track(new THREE.Mesh(geo, mat));
      const a = c.yaw + Math.PI + rnd(-0.9, 0.9);
      const d = rnd(260, 380);
      m.position.set(c.pos.x + Math.sin(a) * d, c.pos.y + rnd(-30, 60), c.pos.z + Math.cos(a) * d);
      hush.push({ m, v: new THREE.Vector3(), cd: 0 });
    }
    let hits = 0;
    let left = 36;
    const tmp = new THREE.Vector3();
    const self = this;
    return {
      id: "hush",
      title: "The Hush",
      line: "It is behind you. Keep moving. Light holds it off.",
      winLine: "It lost the thread.",
      loseLine: "",
      shine: 8,
      target: () => null,
      info: () => `${Math.ceil(left)} s · ${hits} caught`,
      update(dt, cr, time, ctx) {
        left -= dt;
        self.tension = 0.9;
        self.fx.red += (0.55 - self.fx.red) * 0.05;
        self.fx.glitch += (0.1 - self.fx.glitch) * 0.05;
        hush.forEach((h, i) => {
          tmp.copy(cr.pos).sub(h.m.position);
          const d = tmp.length();
          tmp.divideScalar(Math.max(d, 1));
          const sp = h.cd > 0 ? -34 : 64 + i * 3 + (36 - left) * 0.5;
          h.cd -= dt;
          h.v.lerp(tmp.multiplyScalar(sp), 1 - Math.exp(-dt * 2.4));
          h.m.position.addScaledVector(h.v, dt);
          h.m.position.y += Math.sin(time * 3 + i) * 0.3;
          h.m.position.y = Math.max(h.m.position.y, gnd(h.m.position.x, h.m.position.z) + 8);
          h.m.rotation.x = time * (1.5 + i * 0.2);
          h.m.rotation.z = time * 1.1;
          h.m.scale.setScalar(1 + Math.sin(time * 9 + i) * 0.12);
          if (d < 12 && h.cd <= 0) {
            h.cd = 2.6;
            hits++;
            cr.gust = Math.max(0, cr.gust - 0.28);
            cr.pos.addScaledVector(tmp, -10);
            self.fx.shake = 0.6;
            self.hooks.hit();
            self.bursts.burst(h.m.position.x, h.m.position.y, h.m.position.z, 14, 26, new THREE.Color(0xff2d55));
          }
        });
        if (ctx.safe) return 1;
        return left <= 0 ? 1 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- rival race
  private rival(c: Craft): Ev {
    const a = c.yaw + (Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.8);
    const goal = new THREE.Vector3(c.pos.x + Math.sin(a) * 1350, 0, c.pos.z + Math.cos(a) * 1350);
    goal.y = gnd(goal.x, goal.z) + 70;
    this.beam(goal, 0xffd166);
    const ring = this.track(new THREE.Mesh(this.geo(new THREE.TorusGeometry(40, 2.4, 8, 40)), this.glow(0xffd166)));
    ring.position.copy(goal);
    const col = new THREE.Color().setHSL(Math.random(), 0.85, 0.62);
    const body = this.track(new THREE.Group());
    const rm = this.mat(new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, flatShading: true, side: THREE.DoubleSide }));
    body.add(new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.6, 4.8, 5).rotateX(Math.PI / 2)), rm));
    const wg = this.geo(new THREE.BufferGeometry());
    wg.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0.1, 1.6, -4.4, 0.4, -1.4, 0, 0.1, -1, 0, 0.1, 1.6, 0, 0.1, -1, 4.4, 0.4, -1.4]), 3));
    wg.computeVertexNormals();
    body.add(new THREE.Mesh(wg, rm));
    const start = new THREE.Vector3(c.pos.x + Math.sin(c.yaw + 1.2) * 110, c.pos.y, c.pos.z + Math.cos(c.yaw + 1.2) * 110);
    body.position.copy(start);
    const speed = rnd(78, 92);
    let left = 48;
    const dir = new THREE.Vector3();
    const self = this;
    return {
      id: "rival",
      title: "Rival",
      line: "Someone else wants the gold ring. Get there first.",
      winLine: "First through. They saluted.",
      loseLine: "They took it. Next time.",
      shine: 7,
      target: () => goal,
      info: () => `${Math.round(Math.hypot(goal.x - c.pos.x, goal.z - c.pos.z))} m`,
      update(dt, cr, time) {
        left -= dt;
        self.tension = 0.7;
        dir.copy(goal).sub(body.position);
        const d = dir.length();
        dir.divideScalar(Math.max(d, 1));
        body.position.addScaledVector(dir, speed * dt);
        body.position.y = THREE.MathUtils.lerp(body.position.y, gnd(body.position.x, body.position.z) + 55 + Math.sin(time) * 8, 0.02);
        body.rotation.y = Math.atan2(dir.x, dir.z);
        body.rotation.z = Math.sin(time * 2) * 0.3;
        ring.rotation.z += dt;
        const mine = Math.hypot(goal.x - cr.pos.x, goal.y - cr.pos.y, goal.z - cr.pos.z);
        if (mine < 60) return 1;
        if (d < 50 || left <= 0) return 2;
        return 0;
      },
    };
  }

  // ---------------------------------------------------------------- melody run
  private melody(c: Craft): Ev {
    const fx = Math.sin(c.yaw);
    const fz = Math.cos(c.yaw);
    const rx = Math.cos(c.yaw);
    const rz = -Math.sin(c.yaw);
    const N = 10;
    const pts: THREE.Vector3[] = [];
    const rings: THREE.Mesh[] = [];
    const g = this.geo(new THREE.TorusGeometry(22, 1.6, 8, 32));
    for (let k = 0; k < N; k++) {
      const s = Math.sin(k * 0.8) * 120;
      const x = c.pos.x + fx * (170 + k * 150) + rx * s;
      const z = c.pos.z + fz * (170 + k * 150) + rz * s;
      const y = Math.max(gnd(x, z) + 36, c.pos.y + Math.sin(k * 0.6) * 38);
      pts.push(new THREE.Vector3(x, y, z));
      const r = this.track(new THREE.Mesh(g, this.glow(new THREE.Color().setHSL(0.55 + k * 0.045, 0.8, 0.65).getHex(), 0.2)));
      r.position.set(x, y, z);
      r.lookAt(x + fx, y, z + fz);
      rings.push(r);
    }
    let k = 0;
    let left = 52;
    const self = this;
    return {
      id: "melody",
      title: "Melody",
      line: "Each ring is a note. Play them in order.",
      winLine: "The tune is yours.",
      loseLine: "The notes faded out.",
      shine: 6,
      target: () => (k < N ? pts[k] : null),
      info: () => `${k}/${N}`,
      update(dt, cr, time, ctx) {
        left -= dt;
        self.tension = 0.5;
        rings.forEach((r, i) => {
          const m = r.material as THREE.MeshBasicMaterial;
          const on = i === k;
          m.opacity += ((on ? 0.95 : i < k ? 0.05 : 0.2) - m.opacity) * 0.15;
          r.scale.setScalar(on ? 1 + ctx.pulse * 0.18 : 1);
          r.rotation.z = time * (i % 2 ? 0.6 : -0.6);
        });
        if (k < N && cr.pos.distanceTo(pts[k]) < 30) {
          self.hooks.note(k);
          self.bursts.burst(pts[k].x, pts[k].y, pts[k].z, 16, 22, new THREE.Color().setHSL(0.55 + k * 0.045, 0.8, 0.7));
          k++;
        }
        if (k >= N) return 1;
        if (left <= 0 || cr.pos.distanceTo(pts[k]) > 700) return 2;
        return 0;
      },
    };
  }

  // ---------------------------------------------------------------- distress signal
  private signal(c: Craft): Ev {
    const p = this.ahead(c, rnd(700, 1000), 1.0);
    p.y = gnd(p.x, p.z) + 42;
    this.beam(p, 0x7df9ff, 500);
    const orb = this.track(new THREE.Mesh(this.geo(new THREE.IcosahedronGeometry(7, 1)), this.glow(0x7df9ff, 0.9)));
    orb.position.copy(p);
    const ring = this.track(new THREE.Mesh(this.geo(new THREE.TorusGeometry(70, 0.8, 6, 48)), this.glow(0x7df9ff, 0.35)));
    ring.position.copy(p);
    ring.rotation.x = Math.PI / 2;
    let charge = 0;
    let left = 75;
    const self = this;
    return {
      id: "signal",
      title: "Signal",
      line: "Something small is calling. Circle it until it steadies.",
      winLine: "Heard. It sent you a spark of thanks.",
      loseLine: "The signal went quiet.",
      shine: 6,
      target: () => p,
      info: () => `${Math.round(charge * 100)}%`,
      update(dt, cr, time) {
        left -= dt;
        self.tension = 0.3;
        const near = cr.pos.distanceTo(p) < 75;
        charge = clamp(charge + (near ? dt / 4.5 : -dt / 10), 0, 1);
        orb.scale.setScalar(1 + Math.sin(time * 5) * 0.15 + charge * 0.8);
        ring.scale.setScalar(1 - charge * 0.2);
        (orb.material as THREE.MeshBasicMaterial).color.setHSL(0.5 + charge * 0.15, 0.9, 0.6);
        if (near && Math.random() < 0.3) self.bursts.spawn(p.x + rnd(-8, 8), p.y + rnd(-8, 8), p.z + rnd(-8, 8), rnd(-4, 4), rnd(6, 16), rnd(-4, 4), 1.2, 2, new THREE.Color(0x7df9ff));
        if (charge >= 1) return 1;
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- crosswind
  private wind(c: Craft): Ev {
    const side = Math.random() < 0.5 ? -1 : 1;
    const wx = Math.cos(c.yaw) * side;
    const wz = -Math.sin(c.yaw) * side;
    const goal = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * 950 - wx * 220, 0, c.pos.z + Math.cos(c.yaw) * 950 - wz * 220);
    goal.y = gnd(goal.x, goal.z) + 70;
    this.beam(goal, 0xb8f5c8);
    const ring = this.track(new THREE.Mesh(this.geo(new THREE.TorusGeometry(46, 2.6, 8, 40)), this.glow(0xb8f5c8)));
    ring.position.copy(goal);
    let left = 42;
    const self = this;
    return {
      id: "wind",
      title: "Crosswind",
      line: "The air is shoving you sideways. Lean into it.",
      winLine: "Through the eye of it.",
      loseLine: "It blew you off line. Calm again.",
      shine: 5,
      target: () => goal,
      info: () => `${Math.round(Math.hypot(goal.x - c.pos.x, goal.z - c.pos.z))} m`,
      update(dt, cr, time) {
        left -= dt;
        self.tension = 0.55;
        const str = 20 + Math.sin(time * 0.9) * 7;
        cr.pos.x += wx * str * dt;
        cr.pos.z += wz * str * dt;
        self.fx.shake += (0.22 - self.fx.shake) * 0.05;
        self.fx.glitch += (0.05 - self.fx.glitch) * 0.05;
        if (Math.random() < 0.7) self.bursts.spawn(cr.pos.x - wx * 90 + rnd(-40, 40), cr.pos.y + rnd(-15, 25), cr.pos.z - wz * 90 + rnd(-40, 40), wx * 110, 0, wz * 110, 0.9, 1.6, new THREE.Color(0xdff7ff));
        ring.rotation.z += dt * 0.8;
        if (cr.pos.distanceTo(goal) < 60) return 1;
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- dimensional rift
  private rift(c: Craft, ctx: Ctx): Ev {
    const p = this.ahead(c, rnd(450, 650), 0.5);
    p.y = Math.max(gnd(p.x, p.z) + 70, c.pos.y);
    this.beam(p, 0xc77dff, 420);
    const ring = this.track(new THREE.Mesh(this.geo(new THREE.TorusGeometry(34, 2.2, 8, 48)), this.glow(0xc77dff)));
    ring.position.copy(p);
    ring.lookAt(c.pos);
    const disc = this.track(new THREE.Mesh(this.geo(new THREE.CircleGeometry(32, 32)), this.mat(new THREE.MeshBasicMaterial({ color: 0x6a1b9a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }))));
    disc.position.copy(p);
    disc.quaternion.copy(ring.quaternion);
    const choices: number[] = [];
    for (let i = 0; i < PLACE_COUNT; i++) if (i !== ctx.place) choices.push(i);
    const dark = choices.filter((i) => !ctx.lit[i]);
    const to = (dark.length ? dark : choices)[Math.floor(Math.random() * (dark.length ? dark.length : choices.length))];
    let left = 55;
    const dim = Math.random() < 0.6 ? DIM_LIST[Math.floor(Math.random() * DIM_LIST.length)] : null;
    const self = this;
    return {
      id: "rift",
      title: "Rift",
      line: dim ? `A tear in the air. It opens onto ${DIM_NAMES[dim]}.` : `A tear in the air. It leads to ${PLACES[to].name.replace(/^The /, "")}.`,
      winLine: "",
      loseLine: "The rift closed.",
      shine: 4,
      target: () => p,
      info: () => `${Math.round(c.pos.distanceTo(p))} m`,
      update(dt, cr, time) {
        left -= dt;
        self.tension = 0.2;
        disc.rotation.z += dt * 3;
        disc.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
        ring.rotation.z -= dt;
        if (cr.pos.distanceTo(p) < 34) {
          self.hooks.rift(to, dim);
          return 1;
        }
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- ambush
  private ambush(_c: Craft): Ev {
    let t = 0;
    let spawned = false;
    const self = this;
    return {
      id: "ambush",
      title: "Ambush",
      line: "Something is here.",
      winLine: "Clear. Breathe.",
      loseLine: "",
      shine: 6,
      target: () => null,
      info: () => (spawned ? `${Math.max(0, Math.ceil(17 - t))} s` : ""),
      update(dt) {
        t += dt;
        self.tension = 1;
        self.fx.red += (0.7 - self.fx.red) * 0.1;
        self.fx.shake = Math.max(self.fx.shake, 0.18);
        if (!spawned && t > 1.3) {
          spawned = true;
          self.hooks.ambush();
        }
        return t > 17 ? 1 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- supply drop
  private drop(c: Craft): Ev {
    const p = this.ahead(c, rnd(350, 600), 0.7);
    const g0 = gnd(p.x, p.z) + 6;
    const from = c.pos.y + 260;
    p.y = from;
    const crate = this.track(new THREE.Group());
    crate.add(new THREE.Mesh(this.geo(new THREE.BoxGeometry(6, 6, 6)), this.mat(new THREE.MeshStandardMaterial({ color: 0xf2d49b, emissive: 0xf2a65a, emissiveIntensity: 0.5, flatShading: true }))));
    const chute = new THREE.Mesh(this.geo(new THREE.ConeGeometry(11, 7, 8, 1, true)), this.glow(0xffffff, 0.8));
    chute.position.y = 12;
    crate.add(chute);
    crate.position.copy(p);
    const beam = this.beam(new THREE.Vector3(p.x, g0, p.z), 0xf2d49b, 600);
    let t = 0;
    let left = 65;
    const self = this;
    return {
      id: "drop",
      title: "Supply drop",
      line: "Something fell from the sky. Go and get it.",
      winLine: "Caught. It was warm.",
      loseLine: "It got buried in the weather.",
      shine: 5,
      target: () => crate.position,
      info: () => `${Math.round(c.pos.distanceTo(crate.position))} m`,
      update(dt, cr, time) {
        left -= dt;
        t += dt;
        self.tension = 0.15;
        crate.position.y = THREE.MathUtils.lerp(from, g0 + 3, Math.min(1, t / 16));
        crate.rotation.y = time * 0.8;
        chute.visible = t < 16;
        beam.position.y = g0 + 300;
        if (cr.pos.distanceTo(crate.position) < 26) {
          cr.gust = 1;
          self.bursts.burst(crate.position.x, crate.position.y, crate.position.z, 20, 24, new THREE.Color(0xf2d49b));
          return 1;
        }
        return left <= 0 ? 2 : 0;
      },
    };
  }
}
