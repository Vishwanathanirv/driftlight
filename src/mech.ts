import * as THREE from "three";
import type { Craft } from "./craft";
import type { Bursts } from "./fx";
import { hash2 } from "./math";
import { PLACES, groundHeight } from "./places";

/** Space and dragon worlds each play by their own rule; on foot, relics lie where flight never lands. */

export const ORBIT = 6;
export const EMBER = 7;
export const WELLS = 12;
export const BRAZIERS = 18;
export const RELICS = 6;
const CORE = 34;
const PULL = 300;

export interface MechHooks {
  /** Swung round a well and left with more speed. */
  sling(x: number, z: number): void;
  /** Touched the core of a well. */
  core(x: number, z: number): void;
  /** A brazier was lit: how many are lit now. */
  brazier(n: number): void;
  /** A relic was picked up: how many in this world, which world. */
  relic(n: number, place: number): void;
  /** A destination was reached: how many in this world, which world. */
  dest(n: number, place: number): void;
  /** The Corps wingmen cleared something. */
  corps(): void;
}

export const wellPos = (k: number): THREE.Vector3 => {
  const c = PLACES[ORBIT];
  const a = (k / WELLS) * Math.PI * 2 + hash2(k, 5, 71) * 0.45;
  const r = 520 + 1100 * hash2(k, 7, 73);
  const x = c.x + Math.cos(a) * r;
  const z = c.z + Math.sin(a) * r;
  return new THREE.Vector3(x, Math.max(groundHeight(x, z), 0) + 150 + 80 * hash2(k, 9, 75), z);
};

export const brazierPos = (k: number): THREE.Vector3 => {
  const c = PLACES[EMBER];
  const a = (k / BRAZIERS) * Math.PI * 2 + hash2(k, 5, 81) * 0.3;
  const r = 380 + 1000 * hash2(k, 7, 83);
  const x = c.x + Math.cos(a) * r;
  const z = c.z + Math.sin(a) * r;
  return new THREE.Vector3(x, Math.max(groundHeight(x, z), 1) + 2, z);
};

export const DEST = 3;
export const destPos = (i: number, k: number): THREE.Vector3 => {
  const c = PLACES[i];
  const a = hash2(i, k, 101) * Math.PI * 2;
  const r = 520 + 820 * hash2(i, k, 103);
  const x = c.x + Math.cos(a) * r;
  const z = c.z + Math.sin(a) * r;
  return new THREE.Vector3(x, Math.max(groundHeight(x, z), 0) + 60, z);
};

export const relicPos = (i: number, k: number): { x: number; z: number } => {
  const c = PLACES[i];
  const a = hash2(i, k, 91) * Math.PI * 2;
  const r = 260 + 900 * hash2(i, k, 93);
  return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
};

export class Mech {
  readonly group = new THREE.Group();
  readonly wells: { p: THREE.Vector3; disc: THREE.Object3D; cool: number }[] = [];
  readonly braziers: { p: THREE.Vector3; flame: THREE.Mesh; lit: boolean }[] = [];
  readonly relics: THREE.Mesh[] = [];
  private relicPlace = -1;
  private beacon = new THREE.Group();
  private wing: THREE.Group[] = [];
  private wingCool = 2;
  private beaconRing: THREE.Mesh;
  private breathCool = 0;
  private flameMat = new THREE.MeshBasicMaterial({ color: 0xffa04a, toneMapped: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  private tmp = new THREE.Vector3();
  private col = new THREE.Color();

  constructor(
    private bursts: Bursts,
    private hooks: MechHooks,
  ) {
    const core = new THREE.SphereGeometry(CORE * 0.9, 20, 14);
    const ring = new THREE.TorusGeometry(CORE * 1.9, 2.6, 8, 56);
    const halo = new THREE.TorusGeometry(CORE * 3.4, 0.7, 6, 64);
    const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const hot = new THREE.MeshBasicMaterial({ color: 0xffb35a, toneMapped: false });
    const faint = new THREE.MeshBasicMaterial({ color: 0x8fb4ff, toneMapped: false, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let k = 0; k < WELLS; k++) {
      const g = new THREE.Group();
      const p = wellPos(k);
      g.position.copy(p);
      g.add(new THREE.Mesh(core, black));
      const disc = new THREE.Group();
      disc.add(new THREE.Mesh(ring, hot));
      disc.add(new THREE.Mesh(halo, faint));
      disc.rotation.x = Math.PI / 2 - 0.35 + hash2(k, 3, 77) * 0.7;
      g.add(disc);
      this.group.add(g);
      this.wells.push({ p, disc, cool: 0 });
    }
    const stand = new THREE.CylinderGeometry(1.6, 2.6, 5, 7);
    const bowl = new THREE.CylinderGeometry(3.4, 1.8, 2.2, 8);
    const flameGeo = new THREE.ConeGeometry(2.4, 7, 6).translate(0, 3.5, 0);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a0e0a, roughness: 0.6, flatShading: true });
    for (let k = 0; k < BRAZIERS; k++) {
      const g = new THREE.Group();
      const p = brazierPos(k);
      g.position.copy(p);
      g.add(new THREE.Mesh(stand, dark));
      const b = new THREE.Mesh(bowl, dark);
      b.position.y = 3.2;
      g.add(b);
      const flame = new THREE.Mesh(flameGeo, this.flameMat);
      flame.position.y = 4;
      flame.visible = false;
      g.add(flame);
      this.group.add(g);
      this.braziers.push({ p, flame, lit: false });
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 520, 10, 1, true).translate(0, 260, 0), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.beaconRing = new THREE.Mesh(new THREE.TorusGeometry(26, 1.6, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.beacon.add(beam, this.beaconRing);
    this.beacon.visible = false;
    this.group.add(this.beacon);
    const hull = new THREE.ConeGeometry(2.2, 8, 5).rotateX(Math.PI / 2);
    const hm = new THREE.MeshStandardMaterial({ color: 0xdfe8f5, roughness: 0.4, flatShading: true });
    const glow = new THREE.MeshBasicMaterial({ color: 0x7fd0ff, toneMapped: false });
    for (let k = 0; k < 2; k++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(hull, hm));
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), glow);
      e.position.z = -4.2;
      g.add(e);
      g.visible = false;
      this.group.add(g);
      this.wing.push(g);
    }
    const relicGeo = new THREE.OctahedronGeometry(1.5, 0).scale(1, 1.5, 1);
    const relicMat = new THREE.MeshBasicMaterial({ color: 0x9dffd8, toneMapped: false });
    for (let k = 0; k < RELICS; k++) {
      const m = new THREE.Mesh(relicGeo, relicMat);
      m.visible = false;
      this.group.add(m);
      this.relics.push(m);
    }
  }

  /** Fire breath: lights a brazier you are flying at. Returns true if the breath went out. */
  breathe(craft: Craft, deeds: string[], place: number): boolean {
    if (this.breathCool > 0 || place !== EMBER) return false;
    this.breathCool = 0.35;
    const from = this.tmp.copy(craft.pos).addScaledVector(craft.fwd, 5);
    for (let i = 0; i < 18; i++) {
      const s = 55 + Math.random() * 40;
      this.bursts.spawn(from.x, from.y, from.z, craft.fwd.x * s + (Math.random() - 0.5) * 14, craft.fwd.y * s + (Math.random() - 0.5) * 14, craft.fwd.z * s + (Math.random() - 0.5) * 14, 0.7, 3.4, this.col.setHex(i % 3 === 0 ? 0xffd08a : 0xff6a1a));
    }
    for (let k = 0; k < this.braziers.length; k++) {
      const b = this.braziers[k];
      if (b.lit) continue;
      this.tmp.copy(b.p).sub(craft.pos);
      const d = this.tmp.length();
      if (d > 190 || d < 4) continue;
      if (this.tmp.normalize().dot(craft.fwd) < 0.86) continue;
      deeds.push(`b:${k}`);
      b.lit = true;
      b.flame.visible = true;
      this.bursts.burst(b.p.x, b.p.y + 5, b.p.z, 40, 38, this.col.setHex(0xff8a2a));
      this.hooks.brazier(this.braziers.filter((x) => x.lit).length);
    }
    return true;
  }

  /** The next destination in this world, or null once all are reached. */
  target(place: number, deeds: readonly string[]): THREE.Vector3 | null {
    if (place >= PLACES.length - 1) return null;
    for (let k = 0; k < DEST; k++) if (!deeds.includes(`d:${place}:${k}`)) return destPos(place, k);
    return null;
  }

  litCount(): number {
    return this.braziers.filter((b) => b.lit).length;
  }

  /** Wingmen fire: ask for it each frame; true when a shot is ready. */
  wingReady(dt: number, on: boolean): boolean {
    this.wingCool -= dt;
    if (!on || this.wingCool > 0) return false;
    this.wingCool = 2.4;
    return true;
  }

  hooksCorps(): void {
    this.hooks.corps();
  }

  wingPos(k: number): THREE.Vector3 {
    return this.wing[k].position;
  }

  update(dt: number, craft: Craft, w: readonly number[], time: number, walking: boolean, deeds: string[], place: number): void {
    this.breathCool -= dt;
    // Wells: only the slow orbit has them. Pull bends you in; swing past the rim and you leave faster.
    const near = w[ORBIT] > 0.3;
    this.wells.forEach((wl, k) => {
      wl.disc.rotation.z += dt * (0.4 + (k % 3) * 0.15);
      wl.cool -= dt;
      if (!near || walking) return;
      const d = this.tmp.copy(wl.p).sub(craft.pos).length();
      if (d > PULL) return;
      if (d < CORE) {
        this.hooks.core(wl.p.x, wl.p.z);
        return;
      }
      const dir = this.tmp.multiplyScalar(1 / Math.max(d, 1));
      const k1 = 1 - d / PULL;
      craft.pos.addScaledVector(dir, 78 * k1 * k1 * dt);
      const along = Math.abs(dir.dot(craft.fwd));
      if (along < 0.62 && d > CORE * 1.5) {
        craft.speed = Math.min(190, craft.speed + 70 * k1 * (1 - along) * dt);
        if (wl.cool <= 0 && k1 > 0.35) {
          wl.cool = 6;
          this.hooks.sling(wl.p.x, wl.p.z);
        }
      }
    });
    // Destinations: a free run, one beacon at a time. Each reached one is a checkpoint.
    const tg = walking ? null : this.target(place, deeds);
    this.beacon.visible = !!tg;
    if (tg) {
      this.beacon.position.copy(tg);
      this.beaconRing.rotation.x = Math.PI / 2;
      this.beaconRing.rotation.z = time * 0.8;
      this.beaconRing.scale.setScalar(1 + Math.sin(time * 3) * 0.06);
      const dx = tg.x - craft.pos.x;
      const dz = tg.z - craft.pos.z;
      if (dx * dx + dz * dz < 55 * 55 && Math.abs(tg.y - craft.pos.y) < 160) {
        let k = 0;
        while (deeds.includes(`d:${place}:${k}`)) k++;
        deeds.push(`d:${place}:${k}`);
        this.bursts.burst(tg.x, tg.y, tg.z, 60, 46, this.col.setHex(0xbfe6ff));
        this.hooks.dest(deeds.filter((s) => s.startsWith(`d:${place}:`)).length, place);
      }
    }
    // Space Corps: two wingmen fly formation in the Slow Orbit and clear what comes at you.
    const corps = w[ORBIT] > 0.5 && !walking;
    this.wing.forEach((g, k) => {
      g.visible = corps;
      if (!corps) return;
      const side = k === 0 ? -1 : 1;
      const rx = Math.cos(craft.yaw);
      const rz = -Math.sin(craft.yaw);
      const tx = craft.pos.x + rx * side * 22 - craft.fwd.x * 14;
      const ty = craft.pos.y + 3 + Math.sin(time * 1.3 + k * 2) * 2;
      const tz = craft.pos.z + rz * side * 22 - craft.fwd.z * 14;
      g.position.x += (tx - g.position.x) * Math.min(1, dt * 3);
      g.position.y += (ty - g.position.y) * Math.min(1, dt * 3);
      g.position.z += (tz - g.position.z) * Math.min(1, dt * 3);
      g.rotation.y = craft.yaw;
      g.rotation.z = Math.sin(time * 1.1 + k) * 0.25;
    });
    // Braziers: light what was lit before, flicker the flames.
    if (this.braziers.some((b, k) => b.lit !== deeds.includes(`b:${k}`))) this.braziers.forEach((b, k) => ((b.lit = deeds.includes(`b:${k}`)), (b.flame.visible = b.lit)));
    this.flameMat.opacity = 0.75 + Math.sin(time * 14) * 0.2;
    // Relics: six per world, set out where you arrive and picked up on foot.
    if (place !== this.relicPlace) {
      this.relicPlace = place;
      this.relics.forEach((m, k) => {
        const p = relicPos(place, k);
        m.position.set(p.x, Math.max(groundHeight(p.x, p.z), 0.5) + 2.4, p.z);
        m.userData.k = k;
      });
    }
    this.relics.forEach((m, k) => {
      const have = deeds.includes(`r:${place}:${k}`);
      m.visible = !have && place < PLACES.length - 1;
      m.rotation.y = time * 1.6 + k;
      if (!m.visible || !walking) return;
      const dx = m.position.x - craft.pos.x;
      const dz = m.position.z - craft.pos.z;
      if (dx * dx + dz * dz < 5.5 * 5.5 && Math.abs(m.position.y - craft.pos.y) < 9) {
        deeds.push(`r:${place}:${k}`);
        m.visible = false;
        this.bursts.burst(m.position.x, m.position.y, m.position.z, 22, 24, this.col.setHex(0x9dffd8));
        this.hooks.relic(deeds.filter((s) => s.startsWith(`r:${place}:`)).length, place);
      }
    });
  }
}
