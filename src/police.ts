import * as THREE from "three";
import type { Craft } from "./craft";
import type { Bursts } from "./fx";
import { SEA, groundHeight } from "./places";

const gnd = (x: number, z: number): number => Math.max(groundHeight(x, z), SEA);

interface Cop {
  g: THREE.Group;
  v: THREE.Vector3;
  phase: number;
}

/**
 * The Wardens. Smash things, fail work or get seen where you should not be, and a heat rises.
 * Each star sends more of them, faster. Stay close to one for a moment and you are caught.
 * They give up when you outrun them, ride out the glow of a lit lantern, or rewind.
 */
export class Police {
  readonly group = new THREE.Group();
  heat = 0;
  /** 0..1: how close you are to being caught. */
  bust = 0;
  private cops: Cop[] = [];
  private body = new THREE.OctahedronGeometry(5, 0).scale(1.5, 0.55, 1.1);
  private bar = new THREE.BoxGeometry(5.5, 0.9, 1.2);
  private bodyM = new THREE.MeshStandardMaterial({ color: 0x10131c, roughness: 0.45, metalness: 0.4, flatShading: true });
  private red = new THREE.MeshBasicMaterial({ color: 0xff2640, toneMapped: false });
  private blue = new THREE.MeshBasicMaterial({ color: 0x2a6bff, toneMapped: false });
  private away = 0;
  private tmp = new THREE.Vector3();
  private sep = new THREE.Vector3();
  /** Upgrades: how fast heat drains. */
  cool = 1;

  constructor(private bursts: Bursts) {}

  get stars(): number {
    return Math.min(5, Math.floor(this.heat + 0.0001));
  }

  get count(): number {
    return this.cops.length;
  }

  add(n: number): number {
    const before = this.stars;
    this.heat = Math.min(5, this.heat + n);
    return this.stars - before;
  }

  clear(keepHeat = false): void {
    for (const c of this.cops) this.group.remove(c.g);
    this.cops = [];
    this.bust = 0;
    if (!keepHeat) this.heat = 0;
  }

  nearest(c: Craft): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let bd = Infinity;
    for (const k of this.cops) {
      const d = k.g.position.distanceToSquared(c.pos);
      if (d < bd) {
        bd = d;
        best = k.g.position;
      }
    }
    return best;
  }

  private spawn(c: Craft): void {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(this.body, this.bodyM));
    const a = new THREE.Mesh(this.bar, this.red);
    a.position.set(-1.6, 1.5, 0);
    a.scale.set(0.5, 1, 1);
    const b = new THREE.Mesh(this.bar, this.blue);
    b.position.set(1.6, 1.5, 0);
    b.scale.set(0.5, 1, 1);
    g.add(a, b);
    const ang = c.yaw + Math.PI + (Math.random() - 0.5) * 2.2;
    const d = 320 + Math.random() * 160;
    const x = c.pos.x + Math.sin(ang) * d;
    const z = c.pos.z + Math.cos(ang) * d;
    g.position.set(x, Math.max(gnd(x, z) + 12, c.pos.y + (Math.random() - 0.5) * 40), z);
    this.group.add(g);
    this.cops.push({ g, v: new THREE.Vector3(), phase: Math.random() * 6 });
  }

  /** Returns "caught" when the Wardens close the net. */
  update(dt: number, c: Craft, time: number, safe: boolean, calm: boolean): "caught" | null {
    const want = calm ? 0 : Math.min(8, this.stars * 2);
    while (this.cops.length < want) this.spawn(c);
    const flip = Math.floor(time * 6) % 2 === 0;
    this.red.color.setHex(flip ? 0xff2640 : 0x2a0610);
    this.blue.color.setHex(flip ? 0x061030 : 0x2a6bff);
    const sp = 56 + this.stars * 11;
    const tmp = this.tmp;
    const sep = this.sep;
    let nearest = Infinity;
    for (const k of this.cops) {
      tmp.copy(c.pos).addScaledVector(c.fwd, c.speed * 0.3).sub(k.g.position);
      const d = tmp.length();
      nearest = Math.min(nearest, d);
      tmp.divideScalar(Math.max(d, 1));
      for (const o of this.cops) {
        if (o === k) continue;
        const dd = k.g.position.distanceTo(o.g.position);
        if (dd < 30 && dd > 0.01) tmp.addScaledVector(sep.subVectors(k.g.position, o.g.position).normalize(), (30 - dd) / 30);
      }
      k.v.lerp(tmp.normalize().multiplyScalar(safe ? -sp : sp), 1 - Math.exp(-dt * 2.2));
      k.g.position.addScaledVector(k.v, dt);
      k.g.position.y = Math.max(k.g.position.y, gnd(k.g.position.x, k.g.position.z) + 9) + Math.sin(time * 4 + k.phase) * 0.05;
      k.g.rotation.y = Math.atan2(k.v.x, k.v.z);
      k.g.rotation.z = Math.sin(time * 2 + k.phase) * 0.12;
    }
    // Heat: it cools when nobody is near, faster in a lantern's glow.
    if (safe) this.heat = Math.max(0, this.heat - dt * 0.6 * this.cool);
    else if (nearest > 520) this.heat = Math.max(0, this.heat - dt * 0.14 * this.cool);
    else if (this.cops.length === 0) this.heat = Math.max(0, this.heat - dt * 0.14 * this.cool);
    if (this.heat < 0.05 || (calm && this.cops.length)) {
      this.away += dt;
      if (this.away > 1.5 || calm) {
        if (this.cops.length) this.clear(true);
        this.away = 0;
      }
    } else this.away = 0;
    if (!safe && nearest < 26) this.bust += dt / 1.15;
    else this.bust = Math.max(0, this.bust - dt * 1.6);
    if (this.bust >= 1) {
      this.bust = 0;
      const p = this.nearest(c);
      if (p) this.bursts.burst(p.x, p.y, p.z, 24, 30, new THREE.Color(0xff2640));
      return "caught";
    }
    return null;
  }
}
