import * as THREE from "three";
import type { Craft } from "./craft";

/**
 * The Guardian: when a world's threads are done, something old wakes at its lantern. It circles the beacon,
 * throws mines at you, and has to be shot down with pulses (F) before the lantern will light.
 */
export const GUARDIAN_HP = 12;

export class Guardian {
  readonly group = new THREE.Group();
  readonly pos = new THREE.Vector3();
  active = false;
  hp = 0;
  private home = new THREE.Vector3();
  private t = 0;
  private atk = 2.5;
  private flash = 0;
  private core: THREE.Mesh;
  private halo: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  /** The lit ring: fly through it to hurt the Guardian. It moves when it is not taken in time. */
  readonly ring: THREE.Mesh;
  private ringT = 0;
  private ringN = 0;

  constructor() {
    this.mat = new THREE.MeshStandardMaterial({ color: 0x1a1020, emissive: 0xff4d6d, emissiveIntensity: 0.9, flatShading: true, roughness: 0.5 });
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(15, 1), this.mat);
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(27, 1.4, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.group.add(this.core, this.halo);
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(3.2, 15, 5), this.mat);
      const a = (i / 8) * Math.PI * 2;
      s.position.set(Math.cos(a) * 20, 0, Math.sin(a) * 20);
      s.rotation.z = -Math.PI / 2;
      s.rotation.y = -a;
      this.group.add(s);
    }
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(22, 2.2, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.ring.visible = false;
    this.group.visible = false;
  }

  /** Phase 1 to 3 by how much is left of it. */
  get phase(): 1 | 2 | 3 {
    const k = this.hp / GUARDIAN_HP;
    return k > 0.66 ? 1 : k > 0.33 ? 2 : 3;
  }

  spawn(x: number, y: number, z: number, accent: THREE.Color): void {
    this.home.set(x, y + 120, z);
    this.pos.copy(this.home);
    this.hp = GUARDIAN_HP;
    this.active = true;
    this.t = 0;
    this.atk = 3;
    this.mat.emissive.copy(accent);
    (this.halo.material as THREE.MeshBasicMaterial).color.copy(accent).lerp(new THREE.Color(1, 1, 1), 0.5);
    this.group.visible = true;
    this.group.position.copy(this.pos);
    (this.ring.material as THREE.MeshBasicMaterial).color.copy(accent).lerp(new THREE.Color(1, 1, 1), 0.35);
    this.placeRing();
  }

  /** Puts the ring somewhere new around the Guardian, higher and wider as it weakens. */
  private placeRing(): void {
    const a = this.ringN * 2.4 + this.t * 0.7;
    const r = 130 + ((this.ringN * 53) % 110);
    this.ring.position.set(this.home.x + Math.cos(a) * r, this.home.y + ((this.ringN * 37) % 90) - 40, this.home.z + Math.sin(a) * r);
    this.ring.lookAt(this.home.x, this.ring.position.y, this.home.z);
    this.ring.visible = true;
    this.ringT = 13;
    this.ringN++;
  }

  /** True the moment the craft flies through the lit ring. */
  weave(craft: Craft): boolean {
    if (!this.active) return false;
    if (this.ring.position.distanceTo(craft.pos) < 26) {
      this.placeRing();
      return true;
    }
    return false;
  }

  reset(): void {
    this.active = false;
    this.group.visible = false;
    this.ring.visible = false;
  }

  /** `summon` throws a mine from the Guardian's position. */
  update(dt: number, craft: Craft, time: number, summon: (x: number, y: number, z: number) => void): void {
    if (!this.active) return;
    this.t += dt;
    const ph = this.phase;
    const s = 0.32 + 0.12 * (ph - 1);
    this.pos.set(this.home.x + Math.cos(this.t * s) * 170, this.home.y + Math.sin(this.t * 0.9) * 22, this.home.z + Math.sin(this.t * s) * 170);
    this.group.position.copy(this.pos);
    this.core.rotation.y = time * 1.2;
    this.halo.rotation.x = time * 0.8;
    this.halo.rotation.y = time * 0.5;
    this.ringT -= dt;
    if (this.ringT <= 0) this.placeRing();
    this.ring.scale.setScalar(1 + 0.08 * Math.sin(time * 5));
    this.flash = Math.max(0, this.flash - dt * 3.5);
    this.mat.emissiveIntensity = 0.9 + this.flash * 2.4 + ph * 0.25;
    this.group.scale.setScalar(1 + this.flash * 0.12);
    this.atk -= dt;
    if (this.atk <= 0 && this.pos.distanceTo(craft.pos) < 900) {
      this.atk = 2.9 - 0.6 * (ph - 1);
      summon(this.pos.x, this.pos.y, this.pos.z);
      if (ph === 3) summon(this.pos.x, this.pos.y + 20, this.pos.z);
    }
  }

  /** Is the Guardian in front of the craft, in range of a pulse? */
  inSights(craft: Craft, reach = 520, cone = 0.9): boolean {
    if (!this.active) return false;
    const dx = this.pos.x - craft.pos.x;
    const dy = this.pos.y - craft.pos.y;
    const dz = this.pos.z - craft.pos.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > reach || d < 3) return false;
    return (dx * craft.fwd.x + dy * craft.fwd.y + dz * craft.fwd.z) / d >= cone;
  }

  touches(craft: Craft): boolean {
    return this.active && this.pos.distanceTo(craft.pos) < 34;
  }

  /** One pulse lands. Returns true when it was the last. */
  hit(): boolean {
    if (!this.active) return false;
    this.hp = Math.max(0, this.hp - 1);
    this.flash = 1;
    if (this.hp === 0) {
      this.active = false;
      this.group.visible = false;
      this.ring.visible = false;
      return true;
    }
    return false;
  }
}
