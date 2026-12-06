import * as THREE from "three";
import type { Craft } from "./craft";

export type Mood = "calm" | "alert" | "hurt" | "happy";

/** Wick: a small glowing spirit that rides beside the craft, blinks, looks where danger is and reacts. */
export class Companion {
  readonly group = new THREE.Group();
  mood: Mood = "calm";
  private moodT = 0;
  private body: THREE.Mesh;
  private bodyMat: THREE.MeshStandardMaterial;
  private eyes: THREE.Group[] = [];
  private pupils: THREE.Mesh[] = [];
  private blinkT = 2;
  private blink = 0;
  private spin = 0;
  private pos = new THREE.Vector3();
  private ready = false;
  private look = new THREE.Vector3();

  constructor(accent: THREE.Color) {
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: accent, emissiveIntensity: 1.1, roughness: 0.3, flatShading: true });
    this.body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), this.bodyMat);
    this.group.add(this.body);
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const black = new THREE.MeshBasicMaterial({ color: 0x0a0a12 });
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(s * 0.36, 0.14, 0.72);
      e.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 8, 6), white));
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 5), black);
      p.position.z = 0.16;
      e.add(p);
      this.group.add(e);
      this.eyes.push(e);
      this.pupils.push(p);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 5), new THREE.MeshBasicMaterial({ color: accent, toneMapped: false, transparent: true, opacity: 0.7 }));
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -1.1;
    this.group.add(tail);
  }

  setAccent(c: THREE.Color): void {
    this.bodyMat.emissive.copy(c);
  }

  set(m: Mood, secs = 1.4): void {
    if (m === "happy") this.spin = 1;
    if (this.mood === "hurt" && m === "alert") return;
    this.mood = m;
    this.moodT = secs;
  }

  /** `threat` is a world point the spirit should watch, if any. */
  update(dt: number, c: Craft, time: number, threat: THREE.Vector3 | null): void {
    this.moodT -= dt;
    if (this.moodT <= 0) this.mood = "calm";
    const rx = Math.cos(c.yaw);
    const rz = -Math.sin(c.yaw);
    const side = this.mood === "alert" ? 3.2 : 4.2;
    const tx = c.pos.x + rx * side - c.fwd.x * 3.5;
    const ty = c.pos.y + 2.4 + Math.sin(time * 2.1) * 0.5;
    const tz = c.pos.z + rz * side - c.fwd.z * 3.5;
    if (!this.ready) {
      this.pos.set(tx, ty, tz);
      this.ready = true;
    }
    const k = 1 - Math.exp(-dt * 5);
    this.pos.x += (tx - this.pos.x) * k;
    this.pos.y += (ty - this.pos.y) * k;
    this.pos.z += (tz - this.pos.z) * k;
    this.group.position.copy(this.pos);
    // A happy spin: one loop around the craft.
    if (this.spin > 0) {
      this.spin -= dt * 1.1;
      const a = (1 - Math.max(0, this.spin)) * Math.PI * 2;
      this.group.position.x += Math.sin(a) * 5 * Math.max(0, this.spin);
      this.group.position.z += Math.cos(a) * 5 * Math.max(0, this.spin);
      this.group.position.y += Math.sin(a * 2) * 2;
    }
    if (this.mood === "hurt") {
      this.group.position.x += Math.sin(time * 60) * 0.18;
      this.group.position.y += Math.cos(time * 53) * 0.18;
    }
    this.group.rotation.y = c.yaw;
    this.group.rotation.z = c.roll * 0.5;
    const s = this.mood === "alert" ? 1.12 : this.mood === "hurt" ? 0.88 : 1;
    this.group.scale.setScalar(s + Math.sin(time * 4) * 0.03);
    this.bodyMat.emissiveIntensity = this.mood === "hurt" ? 0.4 : this.mood === "happy" ? 1.8 : 1.1;
    this.bodyMat.color.setHex(this.mood === "hurt" ? 0xffb0b0 : 0xffffff);
    // Blink now and then; squint when hurt.
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 0.12;
      this.blinkT = 2 + Math.random() * 3;
    }
    this.blink = Math.max(0, this.blink - dt);
    const open = this.mood === "hurt" ? 0.18 : this.mood === "happy" ? 0.35 : this.blink > 0 ? 0.08 : this.mood === "alert" ? 1.25 : 1;
    this.eyes.forEach((e) => (e.scale.y += (open - e.scale.y) * Math.min(1, dt * 30)));
    // Pupils slide toward what matters: the threat, or ahead.
    if (threat) this.look.copy(threat).sub(this.pos);
    else this.look.copy(c.fwd);
    const lx = this.look.x * Math.cos(-c.yaw) - this.look.z * Math.sin(-c.yaw);
    const lz = this.look.x * Math.sin(-c.yaw) + this.look.z * Math.cos(-c.yaw);
    const n = Math.max(0.001, Math.hypot(lx, lz, this.look.y));
    this.pupils.forEach((p) => {
      p.position.x += ((-lx / n) * 0.12 - p.position.x) * Math.min(1, dt * 12);
      p.position.y += ((this.look.y / n) * 0.12 - p.position.y) * Math.min(1, dt * 12);
    });
  }
}
