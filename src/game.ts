import * as THREE from "three";
import { disposeTree } from "./dispose";
import type { Bursts } from "./fx";
import type { Craft } from "./craft";
import { GATES, LANDMARKS, beaconPos, CELL, gatePos, keeperPos, landmarkPos, sparksInCell, type Spark } from "./layout";
import { PLACES, PLACE_COUNT, STILL, dominant, weights } from "./places";
import { clock } from "./props";
import { hash2 } from "./math";
import type { Save } from "./save";
import { buildKeeper, buildLandmark } from "./shapes";
import { LORE } from "./story";

export const NEED = [7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 0];

export interface Hooks {
  enter(i: number): void;
  spark(chain: number, place: number): void;
  discover(i: number, k: number, at: THREE.Vector3): void;
  thread(i: number, which: "sparks" | "gates" | "keeper"): void;
  gate(k: number): void;
  keeper(i: number): void;
  lit(i: number): void;
  ending(): void;
  whisper(text: string): void;
}

const SPARK_CAP = 1600;
const accent = PLACES.map((p) => new THREE.Color(p.accent));
const dummy = new THREE.Object3D();

/** Everything you can find, collect or fly through, and the rules for each. */
export class Game {
  readonly group = new THREE.Group();
  private sparkMesh: THREE.InstancedMesh;
  private active: Spark[] = [];
  private taken: Set<number>;
  private lastCell = [Infinity, Infinity];
  private chain = 0;
  private chainT = 0;
  private place = -1;
  private gateIdx = -1;
  private gateGroup = new THREE.Group();
  private gatePlace = -1;
  private gates: THREE.Mesh[] = [];
  private beams: THREE.Mesh[] = [];
  private keepers: (THREE.Group | null)[] = new Array(PLACE_COUNT).fill(null);
  private landmarks = new Map<string, THREE.Group>();
  private beacons: { group: THREE.Group; beam: THREE.Mesh; core: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private whisperT = 25;
  talking = false;
  private endingFired = false;
  private endingHold = true;
  private tmp = new THREE.Vector3();
  private w = new Array(PLACE_COUNT).fill(0);
  private col = new THREE.Color();

  constructor(public save: Save, private bursts: Bursts) {
    this.taken = new Set(save.taken);
    const sg = new THREE.IcosahedronGeometry(1.5, 0);
    const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    sm.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = clock.time;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= 1.0 + 0.22*sin(uTime*3.2 + instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.07);");
    };
    this.sparkMesh = new THREE.InstancedMesh(sg, sm, SPARK_CAP);
    this.sparkMesh.count = 0;
    this.sparkMesh.frustumCulled = false;
    this.group.add(this.sparkMesh, this.gateGroup);
    for (let i = 0; i < PLACE_COUNT; i++) this.buildBeacon(i);
    this.refreshBeacons();
  }

  private buildBeacon(i: number): void {
    const p = beaconPos(i);
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    const mat = new THREE.MeshBasicMaterial({ color: accent[i], transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 9, 70, 6), new THREE.MeshStandardMaterial({ color: new THREE.Color(PLACES[i].ground[2]).lerp(accent[i], 0.15), flatShading: true, roughness: 0.8 }));
    tower.position.y = 35;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(7, 0), new THREE.MeshBasicMaterial({ color: accent[i], toneMapped: false }));
    core.position.y = 82;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(4, 16, 900, 12, 1, true), mat);
    beam.position.y = 450;
    g.add(tower, core, beam);
    this.group.add(g);
    this.beacons.push({ group: g, beam, core, mat });
  }

  /** Dims the lanterns still out and fires the ones relit. */
  refreshBeacons(): void {
    for (let i = 0; i < PLACE_COUNT; i++) {
      const b = this.beacons[i];
      const lit = this.save.lit[i] || (i === STILL && this.save.ended > 0);
      const open = i !== STILL || this.litCount() >= STILL;
      b.mat.opacity = lit ? 0.5 : open ? 0.2 : 0.07;
      (b.core.material as THREE.MeshBasicMaterial).color.copy(lit ? accent[i] : this.col.set(0x56606e).lerp(accent[i], open ? 0.35 : 0));
    }
  }

  litCount(): number {
    let n = 0;
    for (let i = 0; i < STILL; i++) if (this.save.lit[i]) n++;
    return n;
  }

  /** Lift from thermals: columns of rising air over some of the land. */
  lift(x: number, z: number): number {
    const cx = Math.floor(x / 420);
    const cz = Math.floor(z / 420);
    let best = 0;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const ix = cx + dx;
        const iz = cz + dz;
        if (hash2(ix, iz, 131) > 0.3) continue;
        const tx = (ix + 0.2 + hash2(ix, iz, 137) * 0.6) * 420;
        const tz = (iz + 0.2 + hash2(ix, iz, 139) * 0.6) * 420;
        const d = Math.hypot(x - tx, z - tz);
        if (d < 85) best = Math.max(best, 22 * (1 - (d / 85) ** 2));
      }
    return best;
  }

  private rebuildSparks(x: number, z: number): void {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    this.active.length = 0;
    const R = 3;
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++)
        for (const s of sparksInCell(cx + dx, cz + dz, (px, pz) => dominant(weights(px, pz, this.w)))) if (!this.taken.has(s.id) && this.active.length < SPARK_CAP) this.active.push(s);
    this.writeSparks();
  }

  private writeSparks(): void {
    let n = 0;
    for (const s of this.active) {
      dummy.position.set(s.x, s.y, s.z);
      dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(n, dummy.matrix);
      this.sparkMesh.setColorAt(n, accent[s.place]);
      n++;
    }
    this.sparkMesh.count = n;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  private setGates(i: number): void {
    this.gatePlace = i;
    this.gateIdx = -1;
    for (const m of [...this.gates, ...this.beams]) {
      this.gateGroup.remove(m);
      m.geometry.dispose();
    }
    this.gates = [];
    this.beams = [];
    if (i >= STILL || this.save.gates[i]) return;
    for (let k = 0; k < GATES; k++) {
      const p = gatePos(i, k);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(k === 0 ? 24 : 18, k === 0 ? 1.6 : 1.1, 8, 40), new THREE.MeshBasicMaterial({ color: accent[i], toneMapped: false, transparent: true, opacity: 0.35 }));
      ring.position.set(p.x, p.y, p.z);
      ring.rotation.y = p.yaw;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 420, 6, 1, true), new THREE.MeshBasicMaterial({ color: accent[i], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      beam.position.set(p.x, p.y + 200, p.z);
      this.gateGroup.add(ring, beam);
      this.gates.push(ring);
      this.beams.push(beam);
    }
  }

  gatePos(): THREE.Vector3 | null {
    if (!this.gates.length) return null;
    return this.gates[Math.max(0, this.gateIdx + 1)]?.position ?? null;
  }

  gateProgress(): number {
    return Math.max(0, this.gateIdx + 1);
  }

  keeperWorldPos(i: number): THREE.Vector3 | null {
    return this.keepers[i]?.position ?? null;
  }

  update(dt: number, craft: Craft, time: number, hooks: Hooks, fps: number): void {
    const px = craft.pos.x;
    const py = craft.pos.y;
    const pz = craft.pos.z;
    weights(px, pz, this.w);
    const dom = dominant(this.w);
    if (dom !== this.place && this.w[dom] > 0.62) {
      this.place = dom;
      hooks.enter(dom);
      this.whisperT = 14;
    }
    const cur = this.place < 0 ? dom : this.place;
    // Sparks: rebuilt when the craft crosses a cell, collected by proximity.
    const cx = Math.floor(px / CELL);
    const cz = Math.floor(pz / CELL);
    if (cx !== this.lastCell[0] || cz !== this.lastCell[1]) {
      this.lastCell = [cx, cz];
      this.rebuildSparks(px, pz);
    }
    this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    let removed = false;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i];
      const dx = s.x - px;
      const dy = s.y - py;
      const dz = s.z - pz;
      if (dx * dx + dy * dy + dz * dz < 17 * 17) {
        this.taken.add(s.id);
        this.save.taken.push(s.id);
        if (this.save.taken.length > 5000) this.taken.delete(this.save.taken.shift() as number);
        this.active.splice(i, 1);
        removed = true;
        this.chain++;
        this.chainT = 2.4;
        craft.gust = Math.min(1, craft.gust + 0.07);
        this.save.got[s.place]++;
        if (this.chain > this.save.best.chain) this.save.best.chain = this.chain;
        this.bursts.burst(s.x, s.y, s.z, 14, 26, accent[s.place], 2.6);
        hooks.spark(this.chain, s.place);
        if (this.save.got[s.place] === NEED[s.place]) hooks.thread(s.place, "sparks");
      }
    }
    if (removed) this.writeSparks();
    // Gates for the place you are in.
    if (cur !== this.gatePlace) this.setGates(cur);
    if (this.gates.length) {
      const next = this.gateIdx + 1;
      for (let k = 0; k < this.gates.length; k++) {
        const g = this.gates[k];
        const mat = g.material as THREE.MeshBasicMaterial;
        const isNext = k === next;
        const done = k <= this.gateIdx;
        const pulse = 0.7 + 0.3 * Math.sin(time * 4);
        mat.opacity = done ? 0.12 : isNext ? 0.95 * pulse : k === next + 1 ? 0.5 : 0.28;
        g.scale.setScalar(isNext ? 1 + 0.06 * Math.sin(time * 5) : 1);
        (this.beams[k].material as THREE.MeshBasicMaterial).opacity = isNext ? 0.22 : 0;
      }
      if (next < this.gates.length) {
        const g = this.gates[next].position;
        const d2 = (g.x - px) ** 2 + (g.y - py) ** 2 + (g.z - pz) ** 2;
        if (d2 < 26 * 26) {
          this.gateIdx = next;
          craft.gust = Math.min(1, craft.gust + 0.12);
          this.bursts.burst(g.x, g.y, g.z, 26, 34, accent[cur], 3);
          hooks.gate(next);
          if (next === this.gates.length - 1) {
            this.save.gates[cur] = true;
            hooks.thread(cur, "gates");
          }
        }
      }
    }
    // The keeper of this place, built when near.
    for (let i = 0; i < PLACE_COUNT; i++) {
      const k = keeperPos(i);
      const d2 = (k.x - px) ** 2 + (k.z - pz) ** 2;
      let kg = this.keepers[i];
      if (d2 < 1700 * 1700 && !kg) {
        kg = buildKeeper(i);
        kg.position.set(k.x, k.y, k.z);
        this.group.add(kg);
        this.keepers[i] = kg;
      } else if (d2 > 2200 * 2200 && kg) {
        this.group.remove(kg);
        disposeTree(kg);
        this.keepers[i] = null;
        kg = null;
      }
      if (kg) {
        const step = fps > 0 ? Math.floor(time * fps) / fps : time;
        kg.position.y = k.y + Math.sin(step * 1.1 + i) * 2.2;
        kg.rotation.y = step * 0.35 + i;
        for (const s of (kg.userData.spin ?? []) as THREE.Object3D[]) s.rotation.z = step * 0.8;
        const fl = (kg.userData.flap ?? []) as THREE.Object3D[];
        fl.forEach((w, n) => (w.rotation.z = (n ? -1 : 1) * Math.sin(step * 3) * 0.35));
        for (const t of (kg.userData.wag ?? []) as THREE.Object3D[]) t.rotation.y = Math.sin(step * 4) * 0.5;
        if (!this.save.keeper[i] && !this.talking && i === cur && d2 + (k.y - py) ** 2 < 120 * 120) {
          this.talking = true;
          hooks.keeper(i);
        }
      }
    }
    // Landmarks: built when near, found when close.
    for (let i = 0; i < PLACE_COUNT; i++) {
      if (this.w[i] < 0.02 && i !== cur) continue;
      for (let k = 0; k < LANDMARKS[i]; k++) {
        const key = `${i}:${k}`;
        const p = landmarkPos(i, k);
        const d2 = (p.x - px) ** 2 + (p.z - pz) ** 2;
        let g = this.landmarks.get(key);
        if (d2 < 1500 * 1500 && !g) {
          g = buildLandmark(i, k);
          g.position.set(p.x, p.y - 1, p.z);
          this.group.add(g);
          this.landmarks.set(key, g);
        } else if (d2 > 2100 * 2100 && g) {
          this.group.remove(g);
          disposeTree(g);
          this.landmarks.delete(key);
          g = undefined;
        }
        if (g) {
          for (const s of (g.userData.spin ?? []) as THREE.Object3D[]) s.rotation.y = time * 0.6;
          if (d2 < 100 * 100 && py - p.y < 160 && !this.save.found.includes(key)) {
            this.save.found.push(key);
            hooks.discover(i, k, this.tmp.set(p.x, p.y + 25, p.z));
          }
        }
      }
    }
    // Lanterns: they breathe; the Still Point opens when six are lit.
    for (let i = 0; i < PLACE_COUNT; i++) {
      const b = this.beacons[i];
      b.core.rotation.y = time * 0.8;
      b.core.position.y = 82 + Math.sin(time * 1.3 + i) * 2;
      const lit = this.save.lit[i];
      if (lit && Math.random() < dt * 6) this.bursts.spawn(b.group.position.x + (Math.random() - 0.5) * 16, b.group.position.y + 82, b.group.position.z + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 6, 14 + Math.random() * 10, (Math.random() - 0.5) * 6, 2.2, 3.2, accent[i]);
    }
    // A place whose three threads are done relights its lantern.
    for (let i = 0; i < STILL; i++) {
      if (!this.save.lit[i] && this.save.got[i] >= NEED[i] && this.save.gates[i] && this.save.keeper[i] && this.save.deeds.includes(`g:${i}`)) {
        this.save.lit[i] = true;
        this.refreshBeacons();
        hooks.lit(i);
      }
    }
    const sp = beaconPos(STILL);
    if (this.endingFired && (sp.x - px) ** 2 + (sp.z - pz) ** 2 > 260 * 260) this.endingFired = this.endingHold;
    if (!this.endingFired && this.litCount() >= STILL && (sp.x - px) ** 2 + (sp.z - pz) ** 2 < 120 * 120 && py > sp.y + 40) {
      this.endingFired = true;
      this.save.lit[STILL] = true;
      this.save.ended++;
      this.refreshBeacons();
      hooks.ending();
    }
    // Thermals show as a slow column of motes.
    const lf = this.lift(px, pz);
    if (lf > 3 && Math.random() < 0.5) this.bursts.spawn(px + (Math.random() - 0.5) * 30, py - 10, pz + (Math.random() - 0.5) * 30, 0, 22, 0, 1.4, 1.8, this.col.set(0xffffff));
    // An idle whisper now and then.
    this.whisperT -= dt;
    if (this.whisperT <= 0 && !this.talking) {
      this.whisperT = 26 + Math.random() * 24;
      const w = LORE[cur].whispers;
      hooks.whisper(w[Math.floor(Math.random() * w.length)]);
    }
  }

  endingReset(): void {
    this.endingHold = false;
  }

  currentPlace(): number {
    return this.place;
  }
}
