import * as THREE from "three";
import type { Craft } from "./craft";

/** A trail of coins to fly through: a gentle curve ahead, never under the ground. Pure, so it can be tested. */
export function coinTrail(rand: () => number, ox: number, oz: number, heading: number, ground: (x: number, z: number) => number, n = 8 + Math.floor(rand() * 7)): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = [];
  let x = ox;
  let z = oz;
  let h = heading;
  const base = 45 + rand() * 80;
  const amp = 10 + rand() * 30;
  const ph = rand() * 6;
  for (let i = 0; i < n; i++) {
    h += (rand() - 0.5) * 0.32;
    x += Math.sin(h) * 28;
    z += Math.cos(h) * 28;
    const g = Math.max(ground(x, z), 0);
    out.push({ x, y: Math.max(g + 24, g + base + Math.sin(ph + i * 0.7) * amp), z });
  }
  return out;
}

const CAP = 140;

export class Coins {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private items: { x: number; y: number; z: number; spin: number }[] = [];
  private timer = 0;
  private chain = 0;
  private chainT = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);

  constructor() {
    const geo = new THREE.CylinderGeometry(6, 6, 1.6, 16).rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd04a, emissive: 0xffa400, emissiveIntensity: 0.85, metalness: 0.7, roughness: 0.3, flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, CAP);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.mesh);
  }

  clear(): void {
    this.items = [];
    this.mesh.count = 0;
    this.timer = 0;
  }

  get active(): number {
    return this.items.length;
  }

  /** Spawns trails ahead, drops the ones left behind, and returns how many were collected this frame (and the current chain). */
  update(dt: number, craft: Craft, time: number, ground: (x: number, z: number) => number, live: boolean): { got: number; chain: number } {
    let got = 0;
    this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    if (live) {
      this.timer -= dt;
      if (this.timer <= 0 && this.items.length < CAP - 16) {
        this.timer = 2.4 + Math.random() * 2.4;
        const a = craft.yaw + (Math.random() - 0.5) * 0.9;
        const d = 520 + Math.random() * 420;
        const t = coinTrail(Math.random, craft.pos.x + Math.sin(a) * d, craft.pos.z + Math.cos(a) * d, craft.yaw + (Math.random() - 0.5) * 1.2, ground);
        for (const p of t) this.items.push({ x: p.x, y: p.y, z: p.z, spin: Math.random() * 6 });
      }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const c = this.items[i];
      const dx = c.x - craft.pos.x;
      const dy = c.y - craft.pos.y;
      const dz = c.z - craft.pos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (live && d2 < 17 * 17) {
        this.items.splice(i, 1);
        got++;
        this.chain++;
        this.chainT = 1.3;
        continue;
      }
      const behind = dx * craft.fwd.x + dz * craft.fwd.z < -200;
      if (d2 > 1700 * 1700 || (behind && d2 > 600 * 600)) this.items.splice(i, 1);
    }
    let n = 0;
    for (const c of this.items) {
      this.e.set(0, time * 2.2 + c.spin, 0);
      this.q.setFromEuler(this.e);
      this.v.set(c.x, c.y + Math.sin(time * 2 + c.spin) * 1.2, c.z);
      this.m.compose(this.v, this.q, this.s);
      this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    return { got, chain: this.chain };
  }
}
