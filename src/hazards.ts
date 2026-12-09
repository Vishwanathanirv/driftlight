import * as THREE from "three";
import type { Bursts } from "./fx";
import type { Craft } from "./craft";
import { PLACES, STILL, groundHeight } from "./places";

type Kind = "spire" | "orbit" | "curtain" | "mine" | "float";

interface H {
  kind: Kind;
  obj: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  r: number;
  top: number;
  yaw: number;
  t: number;
  life: number;
  spin: number;
  cx: number;
  cz: number;
  rad: number;
  mats: THREE.Material[];
}

export interface Hit {
  kind: Kind;
  x: number;
  z: number;
}

const gnd = (x: number, z: number): number => Math.max(groundHeight(x, z), 0);
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** Things in the way: spires, orbiting spikes, timed light curtains, and mines that come for you. */
export class Hazards {
  readonly group = new THREE.Group();
  private list: H[] = [];
  private tryT = 6;
  readonly threat = new THREE.Vector3();
  private red = new THREE.MeshStandardMaterial({ color: 0x1a0a10, emissive: 0xff2d55, emissiveIntensity: 0.9, flatShading: true });
  private geos = new Map<string, THREE.BufferGeometry>();

  constructor(private bursts: Bursts) {}

  get count(): number {
    return this.list.length;
  }

  clear(): void {
    for (const h of this.list) this.drop(h);
    this.list = [];
    this.tryT = 5;
  }

  private drop(h: H): void {
    this.group.remove(h.obj);
    const keep = new Set(this.geos.values());
    h.obj.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (g && !keep.has(g)) g.dispose();
    });
    for (const m of h.mats) m.dispose();
  }

  /** A pulse: destroys the nearest mine or orbiting spike in front of the craft. Returns how many. */
  shoot(c: Craft, reach = 300, cone = 0.93, max = 1): number {
    let n = 0;
    for (let k = 0; k < max; k++) {
      let best = -1;
      let bd = Infinity;
      this.list.forEach((h, i) => {
        if (h.kind !== "mine" && h.kind !== "orbit") return;
        const dx = h.x - c.pos.x;
        const dy = h.y - c.pos.y;
        const dz = h.z - c.pos.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > reach || d < 3) return;
        if ((dx * c.fwd.x + dy * c.fwd.y + dz * c.fwd.z) / d < cone) return;
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      if (best < 0) break;
      const h = this.list[best];
      this.bursts.burst(h.x, h.y, h.z, 26, 26, new THREE.Color(0xffd08a));
      this.drop(h);
      this.list.splice(best, 1);
      n++;
    }
    return n;
  }

  /** Distance to the nearest hazard roughly in front of the craft, or Infinity. */
  nearestAhead(c: Craft): number {
    let best = Infinity;
    for (const h of this.list) {
      const dx = h.x - c.pos.x;
      const dz = h.z - c.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 320 || d < 1) continue;
      const dot = (dx * c.fwd.x + dz * c.fwd.z) / d / Math.max(Math.hypot(c.fwd.x, c.fwd.z), 0.01);
      if (dot > 0.7 && d < best) {
        best = d;
        this.threat.set(h.x, h.y, h.z);
      }
    }
    return best;
  }

  private spireMat(place: number): THREE.MeshStandardMaterial {
    const set: [number, number, number][] = [
      [0xf0e6d0, 0x4a1a10, 0.4],
      [0x0b2a22, 0x1f8a60, 0.7],
      [0xa88cff, 0x6a4aff, 0.6],
      [0x14100c, 0x805a20, 0.35],
      [0xb8893a, 0x3a2208, 0.3],
      [0x120a28, 0xff2d9b, 0.9],
      [0xf4f4f8, 0x9aa8ff, 0.4],
      [0x2a1410, 0xff6a1a, 0.6],
      [0xe8e4dc, 0xff3b30, 0.5],
      [0xcfeeff, 0x5cffc8, 0.55],
      [0xe6eef8, 0x8fd0ff, 0.5],
      [0x6a4a2a, 0xffb347, 0.55],
      [0xf4f4f8, 0xffffff, 0.3],
    ];
    const [c, e, i] = set[Math.min(place, set.length - 1)];
    return new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: i, flatShading: true, roughness: 0.6 });
  }

  private spireGeo(place: number, h: number): THREE.BufferGeometry {
    const key = `s${place}:${Math.round(h / 10)}`;
    let g = this.geos.get(key);
    if (g) return g;
    switch (place) {
      case 0:
        g = new THREE.ConeGeometry(15, h, 3);
        break;
      case 1:
        g = new THREE.ConeGeometry(11, h, 5);
        break;
      case 2:
        g = new THREE.OctahedronGeometry(1, 0).scale(11, h / 2, 11);
        break;
      case 3:
        g = new THREE.CylinderGeometry(9, 12, h, 6);
        break;
      case 4:
        g = new THREE.CylinderGeometry(8, 11, h, 8);
        break;
      case 5:
        g = new THREE.BoxGeometry(15, h, 15);
        break;
      case 6:
        g = new THREE.IcosahedronGeometry(1, 0).scale(11, h / 2, 11);
        break;
      case 7:
        g = new THREE.ConeGeometry(12, h, 4);
        break;
      default:
        g = new THREE.CylinderGeometry(7, 10, h, 4);
    }
    this.geos.set(key, g);
    return g;
  }

  private add(h: H): void {
    this.group.add(h.obj);
    this.list.push(h);
  }

  private base(kind: Kind, obj: THREE.Object3D, x: number, y: number, z: number, r: number, mats: THREE.Material[]): H {
    obj.position.set(x, y, z);
    return { kind, obj, x, y, z, r, top: 0, yaw: 0, t: 0, life: 1e9, spin: 0, cx: x, cz: z, rad: 0, mats };
  }

  private spawn(c: Craft, place: number, high = 0): void {
    const bias = Math.random() < 0.6 ? 0.14 : 0.55;
    const a = c.yaw + rnd(-bias, bias);
    const d = rnd(620, 980);
    const x = c.pos.x + Math.sin(a) * d;
    const z = c.pos.z + Math.cos(a) * d;
    const g = gnd(x, z);
    // Rocks that hang and bob in the open air: something to weave through at flying height.
    if (Math.random() < 0.3) {
      const n = 1 + Math.floor(Math.random() * 3);
      const y0 = Math.max(g + 50, Math.min(c.pos.y + rnd(-30, 30), g + 170));
      for (let k = 0; k < n; k++) {
        const mat = this.spireMat(place);
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0).scale(rnd(11, 17), rnd(8, 12), rnd(11, 17)), mat);
        const h = this.base("float", m, x + rnd(-70, 70), y0 + rnd(-35, 35), z + rnd(-70, 70), 15, [mat]);
        h.spin = Math.random() * 6;
        m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        this.add(h);
      }
      return;
    }
    // The higher you fly, the more the sky fights back: spikes and hunters at your altitude.
    const roll = high > 0 && Math.random() < 0.4 + 0.5 * high ? 0.5 + Math.random() * 0.45 : Math.random();
    if (roll < 0.42) {
      const hgt = rnd(80, 170);
      const mat = this.spireMat(place);
      const m = new THREE.Mesh(this.spireGeo(place, hgt), mat);
      const h = this.base("spire", m, x, g + hgt / 2 - 3, z, 15, [mat]);
      h.top = g + hgt;
      m.rotation.y = Math.random() * 3;
      this.add(h);
    } else if (roll < 0.72) {
      const y = Math.max(g + 30, c.pos.y + rnd(-25, 25));
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(8, 0), this.red);
      grp.add(body);
      const h = this.base("orbit", grp, x, y, z, 14, []);
      h.rad = rnd(45, 80);
      h.spin = (Math.random() < 0.5 ? -1 : 1) * rnd(0.8, 1.3);
      h.t = Math.random() * 6;
      this.add(h);
    } else {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2d55, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      grp.add(new THREE.Mesh(new THREE.PlaneGeometry(110, 64), mat));
      const postMat = this.red;
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 70, 6), postMat);
        p.position.set(s * 56, 0, 0);
        grp.add(p);
      }
      const y = Math.max(g + 38, c.pos.y + rnd(-15, 10));
      const h = this.base("curtain", grp, x, y, z, 0, [mat]);
      h.yaw = c.yaw + rnd(-0.3, 0.3);
      grp.rotation.y = h.yaw;
      h.t = Math.random() * 3;
      this.add(h);
    }
  }

  /** One mine thrown from a point: the Guardian's attack. */
  summon(x: number, y: number, z: number): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x14060a, emissive: 0xff2d55, emissiveIntensity: 1.2, flatShading: true });
    const h = this.base("mine", new THREE.Mesh(new THREE.IcosahedronGeometry(6, 0), mat), x, y, z, 11, [mat]);
    h.life = 14;
    h.spin = 38;
    this.add(h);
  }

  /** A sudden ring of mines closing in. */
  ambush(c: Craft, n = 11): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const d = rnd(260, 340);
      const x = c.pos.x + Math.cos(a) * d;
      const z = c.pos.z + Math.sin(a) * d;
      const y = Math.max(gnd(x, z) + 25, c.pos.y + rnd(-30, 30));
      const mat = new THREE.MeshStandardMaterial({ color: 0x14060a, emissive: 0xff2d55, emissiveIntensity: 1.1, flatShading: true });
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 0), mat);
      const h = this.base("mine", m, x, y, z, 11, [mat]);
      h.life = 15;
      h.spin = rnd(32, 44);
      this.add(h);
    }
  }

  update(dt: number, c: Craft, time: number, place: number, calm: boolean, rate: number): Hit | null {
    this.tryT -= dt;
    if (this.tryT <= 0) {
      const high = Math.min(1, Math.max(0, (c.pos.y - gnd(c.pos.x, c.pos.z) - 160) / 260));
      this.tryT = ((place === STILL ? 3.4 : 1.8) * (1 - 0.55 * high)) / Math.max(0.2, rate);
      if (!calm && this.list.filter((h) => h.kind !== "mine").length < 14) this.spawn(c, place, high);
    }
    let hit: Hit | null = null;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.t += dt;
      const dx0 = h.x - c.pos.x;
      const dz0 = h.z - c.pos.z;
      if (h.kind !== "mine" && dx0 * dx0 + dz0 * dz0 > 1700 * 1700) {
        this.drop(h);
        this.list.splice(i, 1);
        continue;
      }
      let hx = h.x;
      let hy = h.y;
      let hz = h.z;
      switch (h.kind) {
        case "orbit": {
          const a = h.t * h.spin;
          hx = h.cx + Math.cos(a) * h.rad;
          hz = h.cz + Math.sin(a) * h.rad;
          h.obj.position.set(hx, hy, hz);
          h.obj.rotation.y = h.t * 2;
          h.obj.rotation.x = h.t * 1.4;
          break;
        }
        case "float": {
          hy = h.y + Math.sin(h.t * 0.8 + h.spin) * 9;
          h.obj.position.set(hx, hy, hz);
          h.obj.rotation.y += dt * 0.25;
          break;
        }
        case "mine": {
          const vx = c.pos.x - h.x;
          const vy = c.pos.y - h.y;
          const vz = c.pos.z - h.z;
          const d = Math.max(1, Math.hypot(vx, vy, vz));
          const sp = 34 + Math.min(14, h.t * 2);
          h.x += (vx / d) * sp * dt;
          h.y += (vy / d) * sp * dt;
          h.z += (vz / d) * sp * dt;
          hx = h.x;
          hy = h.y;
          hz = h.z;
          h.obj.position.set(hx, hy, hz);
          h.obj.rotation.x += dt * 3;
          h.obj.rotation.y += dt * 4;
          h.life -= dt;
          if (h.life <= 0) {
            this.bursts.burst(hx, hy, hz, 10, 14, new THREE.Color(0xff2d55));
            this.drop(h);
            this.list.splice(i, 1);
            continue;
          }
          break;
        }
        case "curtain": {
          const on = h.t % 3.6 < 2.2;
          (h.mats[0] as THREE.MeshBasicMaterial).opacity += ((on ? 0.55 : 0.06) - (h.mats[0] as THREE.MeshBasicMaterial).opacity) * Math.min(1, dt * 8);
          break;
        }
        default:
          break;
      }
      if (hit) continue;
      const dx = c.pos.x - hx;
      const dz = c.pos.z - hz;
      if (h.kind === "spire") {
        if (dx * dx + dz * dz < (h.r + 5) ** 2 && c.pos.y < h.top + 3) hit = { kind: "spire", x: hx, z: hz };
      } else if (h.kind === "orbit") {
        const dy = c.pos.y - hy;
        if (dx * dx + dy * dy + dz * dz < (h.r + 5) ** 2) hit = { kind: "orbit", x: hx, z: hz };
      } else if (h.kind === "float") {
        const dy = c.pos.y - hy;
        if (dx * dx + dy * dy + dz * dz < (h.r + 4) ** 2) hit = { kind: "float", x: hx, z: hz };
      } else if (h.kind === "mine") {
        const dy = c.pos.y - hy;
        if (dx * dx + dy * dy + dz * dz < (h.r + 5) ** 2) {
          hit = { kind: "mine", x: hx, z: hz };
          this.bursts.burst(hx, hy, hz, 22, 30, new THREE.Color(0xff2d55));
          this.drop(h);
          this.list.splice(i, 1);
        }
      } else if (h.kind === "curtain" && h.t % 3.6 < 2.0) {
        const cs = Math.cos(h.yaw);
        const sn = Math.sin(h.yaw);
        const lx = dx * cs - dz * sn;
        const lz = dx * sn + dz * cs;
        const ly = c.pos.y - hy;
        if (Math.abs(lx) < 56 && Math.abs(lz) < 7 && Math.abs(ly) < 34) hit = { kind: "curtain", x: hx, z: hz };
      }
    }
    void time;
    void PLACES;
    return hit;
  }
}
