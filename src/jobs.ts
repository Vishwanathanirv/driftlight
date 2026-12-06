import * as THREE from "three";
import type { Craft } from "./craft";
import type { Bursts } from "./fx";
import { SEA, WORLD_R, groundHeight } from "./places";

export interface JobHooks {
  start(id: string, title: string, line: string): void;
  end(id: string, win: boolean, line: string, shine: number, medal: number): void;
  /** Something lethal touched the craft. */
  hit(kind: string, x: number, z: number): void;
  shake(v: number): void;
  say(line: string): void;
  ambush(n: number): void;
  /** Something good happened: feeds the combo. */
  beat(n: number): void;
}

type Result = 0 | 1 | 2;

interface Job {
  id: string;
  title: string;
  line: string;
  winLine: string;
  loseLine: string;
  shine: number;
  update(dt: number, c: Craft, time: number): Result;
  info(): string;
  target(): THREE.Vector3 | null;
  fire?(c: Craft): void;
  /** 0 calm .. 1 out of time. */
  urgency?(): number;
  /** How well it went, 0..1, read when it is won. */
  grade?(): number;
}

const gnd = (x: number, z: number): number => Math.max(groundHeight(x, z), SEA);
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const clampWorld = (v: THREE.Vector3): void => {
  const r = Math.hypot(v.x, v.z);
  const m = WORLD_R - 700;
  if (r > m) {
    v.x *= m / r;
    v.z *= m / r;
  }
};

/**
 * The jobs: contacts in every world hand out work that plays like the genre of that world.
 * A course in the air, a street race, a hunt, a heist, a run, a delivery. Failing a job costs the job.
 * Touching something lethal ends the run.
 */
export class Jobs {
  readonly group = new THREE.Group();
  private cur: Job | null = null;
  /** 1 is the normal clock; contracts shorten it. */
  tScale = 1;
  private own: { geo: THREE.BufferGeometry[]; mat: THREE.Material[]; obj: THREE.Object3D[] } = { geo: [], mat: [], obj: [] };

  constructor(
    private bursts: Bursts,
    private hooks: JobHooks,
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

  cancel(): void {
    if (this.cur) this.finish(2, true);
  }

  get urgency(): number {
    return this.cur?.urgency ? this.cur.urgency() : -1;
  }

  fire(c: Craft): void {
    this.cur?.fire?.(c);
  }

  start(id: string, c: Craft, diff = 0): void {
    if (this.cur) this.finish(2, true);
    this.tScale = 1 - 0.2 * Math.max(0, Math.min(1, diff));
    const make: Record<string, () => Job> = {
      hoops: () =>
        this.course(c, { id: "hoops", title: "Sky Course", line: "Fly every ring. Dive for speed.", count: 8, step: 250, bend: 0.5, radius: 22, height: (x, z) => gnd(x, z) + rnd(40, 110), time: 52, bank: 0, shine: 14, win: "Course flown." }),
      gauntlet: () =>
        this.course(c, { id: "gauntlet", title: "Gauntlet", line: "Rings through a minefield. They close in at three and six.", count: 8, step: 230, bend: 0.55, radius: 21, height: (x, z) => gnd(x, z) + rnd(30, 80), time: 58, bank: 0, shine: 22, win: "Through the wire.", mines: [2, 5] }),
      chase: () => this.chase(c),
      race: () =>
        this.course(c, { id: "race", title: "Street Race", line: "Gates on the ground. W to push, S to brake.", count: 9, step: 190, bend: 0.75, radius: 18, height: (x, z) => gnd(x, z) + 6, time: 43, bank: 0, shine: 16, win: "Across the line." }),
      courier: () =>
        this.course(c, { id: "courier", title: "Delivery", line: "Pick up. Two drops. The clock resets at each.", count: 3, step: 620, bend: 0.7, radius: 30, height: (x, z) => gnd(x, z) + 8, time: 40, bank: 31, shine: 18, win: "Delivered.", beam: true }),
      gunship: () => this.hunt(c),
      stealth: () => this.heist(c),
      escape: () => this.run(c),
      sequence: () => this.cipher(c),
      defend: () => this.defend(c),
      duel: () => this.duel(c),
    };
    this.cur = (make[id] ?? make.hoops)();
    this.hooks.start(this.cur.id, this.cur.title, this.cur.line);
  }

  update(dt: number, c: Craft, time: number): void {
    if (!this.cur) return;
    const r = this.cur.update(dt, c, time);
    if (r !== 0) this.finish(r, false);
  }

  private finish(r: Result, silent: boolean): void {
    const j = this.cur;
    if (!j) return;
    this.cur = null;
    this.clearOwn();
    const g = j.grade ? j.grade() : 0.5;
    const medal = g >= 0.5 ? 3 : g >= 0.22 ? 2 : 1;
    if (!silent) this.hooks.end(j.id, r === 1, r === 1 ? j.winLine : j.loseLine, r === 1 ? Math.round(j.shine * (0.7 + 0.2 * medal)) : 0, r === 1 ? medal : 0);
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
    return this.mat(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  }

  // ---------------------------------------------------------------- rings: course, race and delivery
  private course(
    c: Craft,
    o: { id: string; title: string; line: string; count: number; step: number; bend: number; radius: number; height: (x: number, z: number) => number; time: number; bank: number; shine: number; win: string; beam?: boolean; mines?: number[] },
  ): Job {
    const pts: THREE.Vector3[] = [];
    let yaw = c.yaw;
    let x = c.pos.x + Math.sin(yaw) * 140;
    let z = c.pos.z + Math.cos(yaw) * 140;
    for (let i = 0; i < o.count; i++) {
      yaw += rnd(-o.bend, o.bend);
      // Steer the path back inside the world if it drifts to the edge.
      const toC = Math.atan2(-x, -z);
      let d = toC - yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      if (Math.hypot(x, z) > WORLD_R - 1400) yaw += d * 0.8;
      x += Math.sin(yaw) * o.step;
      z += Math.cos(yaw) * o.step;
      pts.push(new THREE.Vector3(x, o.height(x, z), z));
    }
    const ringGeo = this.geo(new THREE.TorusGeometry(o.radius, o.radius * 0.07, 8, 40));
    const discGeo = this.geo(new THREE.CircleGeometry(o.radius * 0.96, 24));
    const col = o.id === "courier" ? 0xffd166 : o.id === "race" ? 0xff5fa2 : 0x7df9ff;
    const hot = this.glow(col, 1);
    const dim = this.glow(col, 0.28);
    const disc = this.glow(col, 0.1);
    const rings = pts.map((p, i) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, i === 0 ? hot : dim);
      g.add(ring);
      if (!o.beam) g.add(new THREE.Mesh(discGeo, disc));
      if (o.beam) {
        const b = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(2.4, 2.4, 520, 8, 1, true)), this.glow(col, 0.32));
        b.position.y = 240;
        b.rotation.x = Math.PI / 2;
        g.add(b);
      }
      g.position.copy(p);
      const nx = pts[Math.min(i + 1, pts.length - 1)];
      const from = i === 0 ? c.pos : pts[i - 1];
      const a = i + 1 < pts.length ? nx : p.clone().add(p.clone().sub(from));
      g.lookAt(a.x, a.y, a.z);
      this.track(g);
      return { g, ring };
    });
    if (o.beam)
      for (const r of rings) {
        r.g.rotation.set(0, 0, 0);
        r.ring.rotation.x = Math.PI / 2;
        r.g.children[1].rotation.set(0, 0, 0);
        (r.g.children[1] as THREE.Mesh).rotation.x = 0;
      }
    let k = 0;
    let left = o.time * this.tScale;
    const label = o.id === "courier" ? ["pickup", "drop 1", "drop 2"] : [];
    const self = this;
    return {
      id: o.id,
      title: o.title,
      line: o.line,
      winLine: o.win,
      loseLine: "Out of time.",
      shine: o.shine,
      target: () => (k < pts.length ? pts[k] : null),
      urgency: () => Math.max(0, Math.min(1, 1 - left / 18)),
      grade: () => Math.max(0, left) / (o.time * self.tScale + o.bank * (o.count - 1)),
      info: () => `${label[k] ? label[k] + " · " : ""}${Math.min(k + 1, o.count)}/${o.count} · ${Math.ceil(left)} s`,
      update(dt, cr, time) {
        left -= dt;
        const p = pts[k];
        const live = rings[k];
        live.g.scale.setScalar(1 + Math.sin(time * 6) * 0.04);
        const d = cr.pos.distanceTo(p);
        const reach = o.beam ? o.radius * 1.1 + Math.max(0, Math.abs(cr.pos.y - p.y) - 30) * 0 : o.radius * 1.05;
        if (d < reach || (o.beam && Math.hypot(cr.pos.x - p.x, cr.pos.z - p.z) < o.radius * 1.2)) {
          self.bursts.burst(p.x, p.y, p.z, 26, 34, new THREE.Color(col));
          live.ring.material = dim;
          live.g.scale.setScalar(0.6);
          k++;
          self.hooks.beat(1);
          left += o.bank;
          cr.gust = Math.min(1, cr.gust + 0.12);
          if (k >= pts.length) return 1;
          if (o.mines?.includes(k)) self.hooks.ambush(7);
          rings[k].ring.material = hot;
          self.hooks.shake(0.15);
        }
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- the hunt: a gunship genre
  private hunt(c: Craft): Job {
    const N = 8;
    const drones: { m: THREE.Mesh; hp: number; rush: boolean; dive: number; dv: THREE.Vector3 | null; ang: number; r: number; y: number; fire: number; cx: number; cz: number; sp: number }[] = [];
    const body = this.geo(new THREE.OctahedronGeometry(7, 0).scale(1.4, 0.7, 1.4));
    const bm = this.mat(new THREE.MeshStandardMaterial({ color: 0x14141c, emissive: new THREE.Color(0xff3d6e), emissiveIntensity: 0.9, flatShading: true, roughness: 0.5 }));
    const rm = this.mat(new THREE.MeshStandardMaterial({ color: 0x241208, emissive: new THREE.Color(0xffa21a), emissiveIntensity: 1.3, flatShading: true, roughness: 0.5 }));
    const cx = c.pos.x + Math.sin(c.yaw) * 380;
    const cz = c.pos.z + Math.cos(c.yaw) * 380;
    for (let i = 0; i < N; i++) {
      const m = this.track(new THREE.Mesh(body, i >= 5 ? rm : bm));
      const ang = (i / N) * Math.PI * 2;
      const r = rnd(200, 320);
      drones.push({ m, hp: i >= 5 ? 1 : 2, rush: i >= 5, dive: 5 + (i - 5) * 3.5, dv: null, ang, r, y: gnd(cx, cz) + rnd(50, 130), fire: rnd(1.5, 4), cx, cz, sp: rnd(0.12, 0.26) * (i % 2 ? 1 : -1) });
    }
    const boltGeo = this.geo(new THREE.SphereGeometry(2.2, 6, 4));
    const mine = this.glow(0x7df9ff, 1);
    const theirs = this.glow(0xff5a6e, 1);
    const bolts: { m: THREE.Mesh; v: THREE.Vector3; life: number; own: boolean; tgt: number }[] = [];
    let cool = 0;
    let left = 70 * this.tScale;
    const tmp = new THREE.Vector3();
    const self = this;
    const shoot = (from: THREE.Vector3, to: THREE.Vector3, speed: number, own: boolean, tgt: number): void => {
      const m = self.track(new THREE.Mesh(boltGeo, own ? mine : theirs));
      m.position.copy(from);
      const v = to.clone().sub(from).normalize().multiplyScalar(speed);
      m.scale.setScalar(own ? 1 : 1.5);
      bolts.push({ m, v, life: 4, own, tgt });
    };
    const alive = (): number => drones.filter((d) => d.hp > 0).length;
    const lock = this.track(new THREE.Mesh(this.geo(new THREE.TorusGeometry(10, 0.7, 6, 24)), this.glow(0x7df9ff, 0.9)));
    lock.visible = false;
    let lockIdx = -1;
    let chainN = 0;
    let chainT = 0;
    return {
      id: "gunship",
      title: "Hunt",
      line: "Eight drones. Hold F to fire. The orange ones dive at you.",
      winLine: "Sky clear.",
      loseLine: "They got away.",
      shine: 18,
      target: () => {
        let b: THREE.Mesh | null = null;
        let bd = Infinity;
        for (const d of drones) {
          if (d.hp <= 0) continue;
          const dd = d.m.position.distanceTo(c.pos);
          if (dd < bd) {
            bd = dd;
            b = d.m;
          }
        }
        return b ? (b as THREE.Mesh).position : null;
      },
      urgency: () => Math.max(0, Math.min(1, 1 - left / 20)),
      grade: () => Math.max(0, left) / (70 * self.tScale),
      info: () => `${alive()} left · ${Math.ceil(left)} s${chainN >= 2 ? " · chain x" + chainN : ""}`,
      fire(cr) {
        if (cool > 0) return;
        cool = 0.2;
        // Aim assist: pick the drone nearest the nose.
        let best = -1;
        let bs = 0.55;
        drones.forEach((d, i) => {
          if (d.hp <= 0) return;
          tmp.copy(d.m.position).sub(cr.pos);
          const dist = tmp.length();
          if (dist > 800) return;
          const dot = tmp.normalize().dot(cr.fwd);
          const s = 1 - dot;
          if (s < bs) {
            bs = s;
            best = i;
          }
        });
        if (lockIdx >= 0) best = lockIdx;
        const from = cr.pos.clone().addScaledVector(cr.fwd, 6);
        const to = best >= 0 ? drones[best].m.position.clone() : cr.pos.clone().addScaledVector(cr.fwd, 400);
        shoot(from, to, 330, true, best);
      },
      update(dt, cr, time) {
        left -= dt;
        cool -= dt;
        drones.forEach((d, i) => {
          if (d.hp <= 0) return;
          if (d.rush) {
            d.dive -= dt;
            if (d.dive <= 0) {
              if (!d.dv) d.dv = new THREE.Vector3();
              tmp.copy(cr.pos).sub(d.m.position).normalize().multiplyScalar(112);
              d.dv.lerp(tmp, 1 - Math.exp(-dt * 2.4));
              d.m.position.addScaledVector(d.dv, dt);
              d.m.rotation.y += dt * 9;
              if (d.m.position.distanceTo(cr.pos) < 9) {
                self.hooks.hit("drone", d.m.position.x, d.m.position.z);
                self.bursts.burst(d.m.position.x, d.m.position.y, d.m.position.z, 30, 34, new THREE.Color(0xffa21a));
                d.hp = 0;
                d.m.visible = false;
              }
              return;
            }
          }
          d.cx += (cr.pos.x + cr.fwd.x * 260 - d.cx) * Math.min(1, dt * 0.35);
          d.cz += (cr.pos.z + cr.fwd.z * 260 - d.cz) * Math.min(1, dt * 0.35);
          d.ang += d.sp * dt;
          d.m.position.set(d.cx + Math.cos(d.ang) * d.r, d.y + Math.sin(time * 1.4 + i) * 6, d.cz + Math.sin(d.ang) * d.r);
          d.m.rotation.y += dt * 1.6;
          d.fire -= dt;
          if (d.fire <= 0 && d.m.position.distanceTo(cr.pos) < 620) {
            d.fire = rnd(3.4, 5.4);
            shoot(d.m.position, cr.pos.clone().addScaledVector(cr.fwd, cr.speed * 0.4), 102, false, -1);
          }
        });
        chainT -= dt;
        if (chainT <= 0) chainN = 0;
        let lb = -1;
        let ls = 0.3;
        drones.forEach((d, i) => {
          if (d.hp <= 0) return;
          tmp.copy(d.m.position).sub(cr.pos);
          if (tmp.length() > 800) return;
          const s = 1 - tmp.normalize().dot(cr.fwd);
          if (s < ls) {
            ls = s;
            lb = i;
          }
        });
        lockIdx = lb;
        lock.visible = lb >= 0;
        if (lb >= 0) {
          lock.position.copy(drones[lb].m.position);
          lock.lookAt(cr.pos);
          lock.scale.setScalar(1 + Math.sin(time * 10) * 0.12);
        }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.life -= dt;
          if (b.own && b.tgt >= 0 && drones[b.tgt].hp > 0) {
            tmp.copy(drones[b.tgt].m.position).sub(b.m.position).normalize().multiplyScalar(b.v.length());
            b.v.lerp(tmp, 1 - Math.exp(-dt * 5));
          }
          b.m.position.addScaledVector(b.v, dt);
          let dead = b.life <= 0;
          if (b.own) {
            for (const d of drones) {
              if (d.hp > 0 && d.m.position.distanceTo(b.m.position) < 11) {
                d.hp--;
                dead = true;
                self.bursts.burst(d.m.position.x, d.m.position.y, d.m.position.z, d.hp <= 0 ? 36 : 10, 30, new THREE.Color(0xff5a6e));
                if (d.hp <= 0) {
                  d.m.visible = false;
                  self.hooks.shake(0.3);
                  chainN = chainT > 0 ? chainN + 1 : 1;
                  chainT = 3;
                  self.hooks.beat(chainN >= 2 ? 2 : 1);
                  if (chainN >= 2) self.hooks.say(`Chain x${chainN}`);
                }
              }
            }
          } else if (b.m.position.distanceTo(cr.pos) < 7) {
            self.hooks.hit("bolt", b.m.position.x, b.m.position.z);
            dead = true;
          }
          if (dead) {
            self.group.remove(b.m);
            self.own.obj = self.own.obj.filter((o) => o !== b.m);
            bolts.splice(i, 1);
          }
        }
        if (alive() === 0) return 1;
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- the heist: a stealth genre
  private heist(c: Craft): Job {
    const tomes: { m: THREE.Mesh; p: THREE.Vector3; got: boolean }[] = [];
    const tg = this.geo(new THREE.OctahedronGeometry(5, 0).scale(0.8, 1.3, 0.8));
    const tm = this.glow(0xffd166, 1);
    const sentries: { g: THREE.Group; p: THREE.Vector3; yaw: number; sp: number }[] = [];
    const L = 190;
    const half = 0.3;
    const coneGeo = this.geo(new THREE.ConeGeometry(L * Math.tan(half), L, 20, 1, true));
    coneGeo.translate(0, -L / 2, 0);
    coneGeo.rotateX(Math.PI / 2);
    const cm = this.glow(0xff4d6d, 0.22);
    const bodyGeo = this.geo(new THREE.CylinderGeometry(1.4, 2.4, 20, 6));
    const bodyM = this.mat(new THREE.MeshStandardMaterial({ color: 0x1a1a24, flatShading: true }));
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      const a = base + (i / 3) * Math.PI * 2 + rnd(-0.3, 0.3);
      const d = rnd(330, 520);
      const x = c.pos.x + Math.sin(a) * d;
      const z = c.pos.z + Math.cos(a) * d;
      const p = new THREE.Vector3(x, gnd(x, z) + 11, z);
      clampWorld(p);
      const m = this.track(new THREE.Mesh(tg, tm));
      m.position.copy(p);
      tomes.push({ m, p, got: false });
      const sg = new THREE.Group();
      const sx = p.x + Math.sin(a + 1.2) * 95;
      const sz = p.z + Math.cos(a + 1.2) * 95;
      sg.position.set(sx, gnd(sx, sz) + 20, sz);
      sg.add(new THREE.Mesh(bodyGeo, bodyM));
      const cone = new THREE.Mesh(coneGeo, cm);
      cone.position.y = 0;
      sg.children[0].position.y = -10;
      sg.add(cone);
      this.track(sg);
      sentries.push({ g: sg, p: sg.position.clone(), yaw: rnd(0, Math.PI * 2), sp: (i % 2 ? 1 : -1) * rnd(0.6, 0.9) });
    }
    let seen = 0;
    let decoys = 3;
    let fireCool = 0;
    const lures: { p: THREE.Vector3; t: number; m: THREE.Mesh }[] = [];
    let left = 95 * this.tScale;
    const self = this;
    return {
      id: "stealth",
      grade: () => Math.max(0, left) / (95 * self.tScale),
      urgency: () => Math.max(0, Math.min(1, 1 - left / 18)),
      title: "Heist",
      line: "Take three tomes. F throws a decoy that draws the lights. One look and it is over.",
      winLine: "Clean.",
      loseLine: "The reading room locked.",
      shine: 20,
      target: () => tomes.find((t) => !t.got)?.p ?? null,
      info: () => `${tomes.filter((t) => t.got).length}/3 · ${Math.ceil(left)} s · decoys ${decoys}${seen > 0.15 ? " · seen" : ""}`,
      fire(cr) {
        if (decoys <= 0 || fireCool > 0) return;
        decoys--;
        fireCool = 1;
        const p = new THREE.Vector3(cr.pos.x + cr.fwd.x * 150, 0, cr.pos.z + cr.fwd.z * 150);
        p.y = gnd(p.x, p.z) + 4;
        const m = self.track(new THREE.Mesh(self.geo(new THREE.SphereGeometry(3, 8, 6)), self.glow(0x9dffd8, 1)));
        m.position.copy(p);
        lures.push({ p, t: 4.5, m });
        self.bursts.burst(p.x, p.y, p.z, 16, 18, new THREE.Color(0x9dffd8));
        self.hooks.say("Decoy out");
      },
      update(dt, cr, time) {
        left -= dt;
        fireCool -= dt;
        for (const l of lures) {
          l.t -= dt;
          l.m.visible = l.t > 0;
          l.m.scale.setScalar(1 + Math.sin(time * 12) * 0.2);
        }
        let inCone = false;
        for (const s of sentries) {
          let lure: THREE.Vector3 | null = null;
          for (const l of lures) {
            if (l.t > 0 && Math.hypot(l.p.x - s.p.x, l.p.z - s.p.z) < 320) {
              lure = l.p;
              break;
            }
          }
          if (lure) {
            let a = Math.atan2(lure.x - s.p.x, lure.z - s.p.z) - s.yaw;
            while (a > Math.PI) a -= Math.PI * 2;
            while (a < -Math.PI) a += Math.PI * 2;
            s.yaw += Math.sign(a) * Math.min(Math.abs(a), 2.6 * dt);
          } else s.yaw += s.sp * dt;
          s.g.rotation.y = s.yaw;
          const dx = cr.pos.x - s.p.x;
          const dz = cr.pos.z - s.p.z;
          const dist = Math.hypot(dx, dz);
          if (dist < L && dist > 4) {
            let d = Math.atan2(dx, dz) - s.yaw;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            if (Math.abs(d) < half * 0.92) inCone = true;
          }
        }
        seen = inCone ? seen + dt : Math.max(0, seen - dt * 1.4);
        cm.opacity = 0.2 + Math.min(0.5, seen * 0.5);
        if (seen > 0.55) {
          self.hooks.hit("light", cr.pos.x, cr.pos.z);
          seen = 0;
          return 2;
        }
        for (const t of tomes) {
          if (t.got) continue;
          t.m.rotation.y = time * 2;
          t.m.position.y = t.p.y + Math.sin(time * 2) * 1.5;
          if (cr.pos.distanceTo(t.p) < 20) {
            t.got = true;
            t.m.visible = false;
            self.bursts.burst(t.p.x, t.p.y, t.p.z, 22, 20, new THREE.Color(0xffd166));
          }
        }
        if (tomes.every((t) => t.got)) return 1;
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- the run: an escape genre
  private run(c: Craft): Job {
    const bm = this.mat(new THREE.MeshStandardMaterial({ color: 0x0b0b10, emissive: new THREE.Color(0xff2d55), emissiveIntensity: 0.4, flatShading: true, roughness: 0.7 }));
    const mon = new THREE.Group();
    const torso = new THREE.Mesh(this.geo(new THREE.IcosahedronGeometry(26, 1)), bm);
    mon.add(torso);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(this.geo(new THREE.ConeGeometry(6, 40, 5)), bm);
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 22, 14 + (i % 2) * 8, Math.sin(a) * 22);
      spike.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      mon.add(spike);
    }
    const eye = new THREE.Mesh(this.geo(new THREE.SphereGeometry(5, 8, 6)), this.glow(0xff2d55, 1));
    eye.position.set(0, 4, 21);
    mon.add(eye);
    const bx = c.pos.x - Math.sin(c.yaw) * 290;
    const bz = c.pos.z - Math.cos(c.yaw) * 290;
    mon.position.set(bx, gnd(bx, bz) + 30, bz);
    this.track(mon);
    const goal = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * 2300, 0, c.pos.z + Math.cos(c.yaw) * 2300);
    clampWorld(goal);
    goal.y = gnd(goal.x, goal.z) + 6;
    const beam = this.track(new THREE.Mesh(this.geo(new THREE.CylinderGeometry(4, 4, 700, 10, 1, true)), this.glow(0x9dffb0, 0.4)));
    beam.position.set(goal.x, goal.y + 340, goal.z);
    const halo = this.track(new THREE.Mesh(this.geo(new THREE.TorusGeometry(42, 2.2, 8, 40)), this.glow(0x9dffb0, 0.9)));
    halo.position.copy(goal);
    halo.rotation.x = Math.PI / 2;
    let t = 0;
    const self = this;
    const tmp = new THREE.Vector3();
    return {
      id: "escape",
      grade: () => Math.min(1, (Math.hypot(mon.position.x - c.pos.x, mon.position.z - c.pos.z) - 40) / 260),
      urgency: () => Math.max(0, Math.min(1, 1 - Math.hypot(mon.position.x - c.pos.x, mon.position.z - c.pos.z) / 300)),
      title: "Run",
      line: "Something big is awake behind you. Reach the green light.",
      winLine: "Out of reach.",
      loseLine: "",
      shine: 20,
      target: () => goal,
      info: () => `${Math.round(Math.hypot(goal.x - c.pos.x, goal.z - c.pos.z))} m · it is ${Math.round(mon.position.distanceTo(c.pos))} m back`,
      update(dt, cr, time) {
        t += dt;
        tmp.set(cr.pos.x - mon.position.x, 0, cr.pos.z - mon.position.z);
        const d = tmp.length();
        tmp.divideScalar(Math.max(d, 1));
        const sp = 68 + Math.min(44, t * 0.9);
        mon.position.x += tmp.x * sp * dt;
        mon.position.z += tmp.z * sp * dt;
        mon.position.y += (gnd(mon.position.x, mon.position.z) + 30 + Math.sin(time * 5) * 2 - mon.position.y) * Math.min(1, dt * 4);
        mon.rotation.y = Math.atan2(tmp.x, tmp.z);
        torso.rotation.x = time * 0.8;
        self.hooks.shake(Math.max(0, 1 - d / 260) * 0.35);
        halo.rotation.z = time * 0.9;
        if (Math.hypot(goal.x - cr.pos.x, goal.z - cr.pos.z) < 60) return 1;
        if (d < 34) {
          self.hooks.hit("colossus", mon.position.x, mon.position.z);
          return 2;
        }
        return 0;
      },
    };
  }

  // ---------------------------------------------------------------- the pursuit: a lure that runs
  private chase(c: Craft): Job {
    const lure = this.track(new THREE.Group());
    lure.add(new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(6, 0)), this.glow(0xffd166, 1)));
    lure.add(new THREE.Mesh(this.geo(new THREE.TorusGeometry(11, 0.9, 6, 24)), this.glow(0xffd166, 0.7)));
    const trail = this.track(new THREE.Mesh(this.geo(new THREE.CylinderGeometry(1.6, 1.6, 600, 6, 1, true)), this.glow(0xffd166, 0.25)));
    const p = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * 220, 0, c.pos.z + Math.cos(c.yaw) * 220);
    p.y = gnd(p.x, p.z) + 40;
    let yaw = c.yaw;
    let held = 0;
    let left = 62 * this.tScale;
    let far = 0;
    const self = this;
    return {
      id: "chase",
      grade: () => Math.max(0, left) / (62 * self.tScale),
      title: "Pursuit",
      line: "Catch the runner. Stay on its tail until it stops fighting.",
      winLine: "Caught.",
      loseLine: "It got away.",
      shine: 18,
      urgency: () => Math.max(0, Math.min(1, 1 - left / 16)),
      target: () => p,
      info: () => `${Math.round(held * 10) / 10}/4 s · ${Math.ceil(left)} s`,
      update(dt, cr, time) {
        left -= dt;
        const d = Math.hypot(cr.pos.x - p.x, cr.pos.z - p.z);
        // It wanders, bends away from you when you close in, and is pulled back inside the world.
        yaw += Math.sin(time * 0.7) * 0.5 * dt;
        if (d < 110) yaw += Math.sign(Math.sin(time * 1.9)) * 1.3 * dt;
        if (Math.hypot(p.x, p.z) > WORLD_R - 1500) {
          let a = Math.atan2(-p.x, -p.z) - yaw;
          while (a > Math.PI) a -= Math.PI * 2;
          while (a < -Math.PI) a += Math.PI * 2;
          yaw += a * 1.6 * dt;
        }
        const sp = 72 + Math.min(22, held * 6) + (d < 90 ? 20 : 0);
        p.x += Math.sin(yaw) * sp * dt;
        p.z += Math.cos(yaw) * sp * dt;
        p.y += (gnd(p.x, p.z) + 38 + Math.sin(time * 2) * 10 - p.y) * Math.min(1, dt * 2);
        lure.position.copy(p);
        lure.rotation.y = time * 3;
        trail.position.set(p.x - Math.sin(yaw) * 300, p.y, p.z - Math.cos(yaw) * 300);
        trail.rotation.set(Math.PI / 2, 0, -yaw);
        trail.rotation.order = "YXZ";
        trail.rotation.set(Math.PI / 2, yaw, 0);
        const near = cr.pos.distanceTo(p);
        if (near < 52) {
          held += dt;
          if (held >= 4) {
            self.bursts.burst(p.x, p.y, p.z, 40, 40, new THREE.Color(0xffd166));
            return 1;
          }
        } else held = Math.max(0, held - dt * 0.6);
        far = d > 650 ? far + dt : 0;
        if (far > 7) return 2;
        return left <= 0 ? 2 : 0;
      },
    };
  }

  private drop(o: THREE.Object3D): void {
    this.group.remove(o);
    this.own.obj = this.own.obj.filter((x) => x !== o);
  }

  // ---------------------------------------------------------------- cipher: a puzzle genre
  private cipher(c: Craft): Job {
    const self = this;
    const cols = [0xff5fa2, 0x7df9ff, 0xffd166, 0x9dff8a];
    const yaw = c.yaw;
    const ax = c.pos.x + Math.sin(yaw) * 330;
    const az = c.pos.z + Math.cos(yaw) * 330;
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const low = c.pos.y - gnd(c.pos.x, c.pos.z) < 20;
    const ringGeo = this.geo(new THREE.TorusGeometry(20, 1.6, 8, 40));
    const colGeo = this.geo(new THREE.CylinderGeometry(2.2, 2.2, 260, 6, 1, true));
    const mats = cols.map((col) => this.glow(col, 0.28));
    const nodes = cols.map((_, i) => {
      const off = (i - 1.5) * 130;
      const x = ax + rx * off;
      const z = az + rz * off;
      const p = new THREE.Vector3(x, gnd(x, z) + (low ? 9 : 45), z);
      const g = this.track(new THREE.Group());
      g.position.copy(p);
      g.rotation.y = yaw;
      g.add(new THREE.Mesh(ringGeo, mats[i]));
      const col = new THREE.Mesh(colGeo, mats[i]);
      col.position.y = 120;
      g.add(col);
      return { p, g, cool: 0, flash: 0 };
    });
    const centre = new THREE.Vector3(ax, nodes[0].p.y, az);
    const make = (len: number): number[] => {
      const s: number[] = [];
      while (s.length < len) {
        const n = Math.floor(Math.random() * 4);
        if (s[s.length - 1] !== n) s.push(n);
      }
      return s;
    };
    let round = 0;
    let seq = make(3);
    let phase: "show" | "play" = "show";
    let showT = 0;
    let k = 0;
    let left = 95 * this.tScale;
    return {
      id: "sequence",
      title: "Cipher",
      line: "Watch the light. Fly the rings in the same order.",
      winLine: "Solved.",
      loseLine: "The pattern slipped.",
      shine: 20,
      grade: () => Math.max(0, left) / (95 * self.tScale),
      urgency: () => Math.max(0, Math.min(1, 1 - left / 16)),
      target: () => centre,
      info: () => `round ${round + 1}/3 · ${phase === "show" ? "watch" : `${k}/${seq.length}`} · ${Math.ceil(left)} s`,
      update(dt, cr) {
        left -= dt;
        let lit = -1;
        if (phase === "show") {
          showT += dt;
          const s = Math.floor((showT - 0.9) / 0.8);
          if (s >= seq.length) {
            phase = "play";
            k = 0;
          } else if (s >= 0 && (showT - 0.9) % 0.8 < 0.6) lit = seq[s];
        }
        nodes.forEach((n, i) => {
          n.cool -= dt;
          n.flash -= dt;
          mats[i].opacity = lit === i || n.flash > 0 ? 1 : 0.28;
          n.g.scale.setScalar(lit === i || n.flash > 0 ? 1.12 : 1);
          if (phase !== "play" || n.cool > 0 || cr.pos.distanceTo(n.p) > 22) return;
          n.cool = 1.4;
          n.flash = 0.4;
          if (i === seq[k]) {
            k++;
            self.bursts.burst(n.p.x, n.p.y, n.p.z, 18, 22, new THREE.Color(cols[i]));
            self.hooks.beat(1);
            if (k >= seq.length) {
              round++;
              if (round >= 3) return;
              seq = make(3 + round);
              phase = "show";
              showT = 0;
              self.hooks.say("Next");
            }
          } else {
            left -= 6;
            k = 0;
            phase = "show";
            showT = 0;
            self.hooks.shake(0.15);
            self.hooks.say("Wrong order. Watch again");
          }
        });
        if (round >= 3) return 1;
        return left <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- hold the light: a tower defence genre
  private defend(c: Craft): Job {
    const self = this;
    const x = c.pos.x + Math.sin(c.yaw) * 260;
    const z = c.pos.z + Math.cos(c.yaw) * 260;
    const core = new THREE.Vector3(x, gnd(x, z) + 16, z);
    const cg = this.track(new THREE.Group());
    cg.position.copy(core);
    const cm = this.glow(0xffd166, 1);
    cg.add(new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(9, 0)), cm));
    cg.add(new THREE.Mesh(this.geo(new THREE.TorusGeometry(15, 0.8, 6, 32)), cm));
    const beam = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(1.4, 1.4, 360, 6, 1, true)), this.glow(0xffd166, 0.3));
    beam.position.y = 170;
    cg.add(beam);
    const tBase = this.geo(new THREE.CylinderGeometry(3, 4.2, 4, 8));
    const tTop = this.geo(new THREE.ConeGeometry(2.6, 7, 6));
    const tm = this.mat(new THREE.MeshStandardMaterial({ color: 0x12202a, emissive: new THREE.Color(0x7df9ff), emissiveIntensity: 0.9, flatShading: true }));
    const dGeo = this.geo(new THREE.OctahedronGeometry(5, 0));
    const dm = this.mat(new THREE.MeshStandardMaterial({ color: 0x180a0c, emissive: new THREE.Color(0xff3b5c), emissiveIntensity: 1.2, flatShading: true }));
    const turrets: { g: THREE.Group; p: THREE.Vector3; cd: number }[] = [];
    const drones: { m: THREE.Mesh; hp: number }[] = [];
    const sizes = [5, 7, 9];
    let wave = 0;
    let queue = sizes[0];
    let prep = 13;
    let spawnT = 0;
    let hp = 6;
    let placeCd = 0;
    const tmp = new THREE.Vector3();
    return {
      id: "defend",
      title: "Hold the Light",
      line: "Three waves. F plants a turret. Stay out of their way.",
      winLine: "The light held.",
      loseLine: "The light went out.",
      shine: 24,
      grade: () => hp / 6,
      urgency: () => (hp <= 2 ? 0.85 : 0),
      target: () => core,
      info: () => `wave ${Math.min(wave + 1, 3)}/3 · core ${hp}/6 · turrets ${turrets.length}/4${prep > 0 ? ` · ${Math.ceil(prep)} s` : ""}`,
      fire(cr) {
        if (placeCd > 0) return;
        if (Math.hypot(cr.pos.x - core.x, cr.pos.z - core.z) > 420) {
          self.hooks.say("Too far from the light");
          return;
        }
        placeCd = 0.5;
        if (turrets.length >= 4) {
          const old = turrets.shift();
          if (old) self.drop(old.g);
        }
        const g = self.track(new THREE.Group());
        const base = new THREE.Mesh(tBase, tm);
        const top = new THREE.Mesh(tTop, tm);
        top.position.y = 5.5;
        g.add(base, top);
        const p = new THREE.Vector3(cr.pos.x, gnd(cr.pos.x, cr.pos.z) + 3, cr.pos.z);
        g.position.copy(p);
        turrets.push({ g, p, cd: 0.4 });
        self.bursts.burst(p.x, p.y + 4, p.z, 16, 16, new THREE.Color(0x7df9ff));
      },
      update(dt, cr, time) {
        placeCd -= dt;
        cg.rotation.y = time * 0.8;
        cm.opacity = 0.5 + 0.5 * (hp / 6);
        if (prep > 0) prep -= dt;
        else if (queue > 0) {
          spawnT -= dt;
          if (spawnT <= 0) {
            spawnT = 0.8;
            queue--;
            const a = Math.random() * Math.PI * 2;
            const m = self.track(new THREE.Mesh(dGeo, dm));
            m.position.set(core.x + Math.sin(a) * 560, core.y + 14, core.z + Math.cos(a) * 560);
            drones.push({ m, hp: 2 });
          }
        } else if (drones.length === 0) {
          wave++;
          if (wave >= 3) return 1;
          queue = sizes[wave];
          prep = 7;
          self.hooks.say(`Wave ${wave + 1}`);
        }
        const sp = 30 + wave * 7;
        for (let i = drones.length - 1; i >= 0; i--) {
          const d = drones[i];
          tmp.copy(core).sub(d.m.position);
          const dist = tmp.length();
          d.m.position.addScaledVector(tmp.normalize(), sp * dt);
          d.m.rotation.y += dt * 4;
          let gone = false;
          if (dist < 12) {
            hp--;
            gone = true;
            self.hooks.shake(0.35);
            self.hooks.say("The light is hit");
            self.bursts.burst(d.m.position.x, d.m.position.y, d.m.position.z, 28, 30, new THREE.Color(0xff3b5c));
          } else if (d.m.position.distanceTo(cr.pos) < 8) {
            self.hooks.hit("drone", d.m.position.x, d.m.position.z);
            gone = true;
          }
          if (d.hp <= 0) gone = true;
          if (gone) {
            self.drop(d.m);
            drones.splice(i, 1);
          }
        }
        for (const t of turrets) {
          t.cd -= dt;
          if (t.cd > 0) continue;
          let best = -1;
          let bd = 280;
          drones.forEach((d, i) => {
            const dd = d.m.position.distanceTo(t.p);
            if (dd < bd) {
              bd = dd;
              best = i;
            }
          });
          if (best < 0) continue;
          const d = drones[best];
          t.cd = 0.65;
          d.hp--;
          self.bursts.burst(t.p.x, t.p.y + 8, t.p.z, 4, 12, new THREE.Color(0x7df9ff));
          self.bursts.burst(d.m.position.x, d.m.position.y, d.m.position.z, d.hp <= 0 ? 30 : 8, 26, new THREE.Color(0x7df9ff));
          if (d.hp <= 0) {
            self.drop(d.m);
            drones.splice(best, 1);
            self.hooks.beat(1);
          }
        }
        return hp <= 0 ? 2 : 0;
      },
    };
  }

  // ---------------------------------------------------------------- duel: a fighting genre
  private duel(c: Craft): Job {
    const self = this;
    const g = this.track(new THREE.Group());
    const body = this.glow(0xff3b5c, 1);
    const core = new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(11, 0)), body);
    const halo = new THREE.Mesh(this.geo(new THREE.TorusGeometry(19, 1.1, 6, 32)), body);
    g.add(core, halo);
    const lanceMat = this.glow(0xff3b5c, 0.5);
    const lance = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.6, 2.6, 150)), lanceMat);
    lance.visible = false;
    this.group.add(lance);
    this.own.obj.push(lance);
    const p = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * 240, c.pos.y, c.pos.z + Math.cos(c.yaw) * 240);
    const dir = new THREE.Vector3();
    let hp = 3;
    let st: "idle" | "tell" | "dash" | "stun" = "idle";
    let t = 1.8;
    let ang = 0;
    let left = 85 * this.tScale;
    const tell = (): number => [0.95, 0.78, 0.62][3 - hp] ?? 0.62;
    return {
      id: "duel",
      title: "Duel",
      line: "Dodge the dash. When it falters, strike it.",
      winLine: "It yields.",
      loseLine: "It outlasted you.",
      shine: 22,
      grade: () => Math.max(0, left) / (85 * self.tScale),
      urgency: () => Math.max(0, Math.min(1, 1 - left / 14)),
      target: () => p,
      info: () => `${"●".repeat(hp)}${"○".repeat(3 - hp)} · ${st === "stun" ? "strike" : st === "tell" ? "dodge" : "circle"} · ${Math.ceil(left)} s`,
      update(dt, cr, time) {
        left -= dt;
        t -= dt;
        g.position.copy(p);
        core.rotation.y = time * 2.4;
        halo.rotation.x = time * 1.7;
        const dist = p.distanceTo(cr.pos);
        if (st === "idle") {
          ang += dt * 0.9;
          const tx = cr.pos.x + Math.sin(ang) * 170 + cr.fwd.x * 60;
          const tz = cr.pos.z + Math.cos(ang) * 170 + cr.fwd.z * 60;
          const k = 1 - Math.exp(-dt * 1.6);
          p.x += (tx - p.x) * k;
          p.z += (tz - p.z) * k;
          p.y += (cr.pos.y + 4 - p.y) * k;
          body.color.setHex(0xff3b5c);
          if (t <= 0) {
            st = "tell";
            t = tell();
            dir.copy(cr.pos).sub(p).normalize();
          }
        } else if (st === "tell") {
          const f = 1 - t / tell();
          g.scale.setScalar(1 + f * 0.35);
          body.color.setHex(f * 20 % 2 < 1 ? 0xff3b5c : 0xffffff);
          lance.visible = true;
          lance.position.copy(p).addScaledVector(dir, 75);
          lance.lookAt(p.clone().addScaledVector(dir, 200));
          lanceMat.opacity = 0.2 + f * 0.6;
          if (t <= 0) {
            st = "dash";
            t = 0.75;
            g.scale.setScalar(1);
            lance.visible = false;
          }
        } else if (st === "dash") {
          p.addScaledVector(dir, 185 * dt);
          if (dist < 13) {
            self.hooks.hit("champion", p.x, p.z);
            self.bursts.burst(p.x, p.y, p.z, 30, 30, new THREE.Color(0xff3b5c));
          }
          if (t <= 0) {
            st = "stun";
            t = 1.9;
            body.color.setHex(0x7df9ff);
          }
        } else {
          p.y += Math.sin(time * 20) * 0.25;
          if (dist < 24) {
            hp--;
            self.bursts.burst(p.x, p.y, p.z, 44, 40, new THREE.Color(0x7df9ff));
            self.hooks.shake(0.4);
            self.hooks.beat(2);
            if (hp <= 0) return 1;
            self.hooks.say(hp === 2 ? "One. It is angry" : "Two. One more");
            st = "idle";
            t = 1.4;
          } else if (t <= 0) {
            st = "idle";
            t = 1.6;
          }
        }
        return left <= 0 ? 2 : 0;
      },
    };
  }

}
