import * as THREE from "three";
import { Damp, angDiff, clamp, lerp } from "./math";
import { SEA, WORLD_R, groundHeight } from "./places";

export interface Input {
  steer: number;
  pitch: number;
  boost: boolean;
  slow: boolean;
}

export interface Contact {
  /** Brushing the ground this frame. */
  skim: boolean;
  water: boolean;
  /** Ground height under the craft. */
  ground: number;
}

/** How the craft handles. Each world plays its own genre. */
export type Mode = "glide" | "gun" | "hover" | "sneak";

export const V_MIN = 34;
export const V_CRUISE = 74;
export const V_MAX = 150;

/** The flight model: a glider that dives to gather speed, climbs by spending it, and cannot crash or stall. */
export class Craft {
  readonly pos = new THREE.Vector3(0, 90, -3600);
  readonly vel = new THREE.Vector3();
  yaw = 0;
  pitch = -0.05;
  roll = 0;
  speed = V_CRUISE;
  /** 0..1 gust meter: boost spends it, sparks and gates refill it. */
  gust = 0.6;
  boosting = 0;
  private yawRate = 0;
  private rollV = 0;
  private pitchV = 0;
  readonly fwd = new THREE.Vector3();
  contact: Contact = { skim: false, water: false, ground: 0 };
  /** Set while the world edge is turning the craft back. */
  edge = 0;
  mode: Mode = "glide";
  gustRate = 1;
  /** Journey boons: faster cruise, and thin air that starts higher. */
  cruiseMul = 1;
  thinLift = 0;

  setMode(m: Mode): void {
    if (m === this.mode) return;
    const was = this.mode;
    this.mode = m;
    if ((was === "hover" || was === "sneak") && (m === "glide" || m === "gun")) {
      this.pitch = 0.12;
      this.speed = Math.max(this.speed, V_CRUISE);
    }
    if (m === "hover" || m === "sneak") this.speed = Math.min(this.speed, 70);
  }

  /** Put the craft somewhere without flying it: the camera follows a walker through it. */
  place(x: number, y: number, z: number, yaw: number, speed: number): void {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.roll = 0;
    this.rollV = 0;
    this.pitchV = 0;
    this.speed = speed;
    this.updateFwd();
  }

  /** Ground genres: a hover craft that holds a height over the land, with throttle, brake and drift. */
  private ground(dt: number, inp: Input): void {
    const sneak = this.mode === "sneak";
    const vmax = sneak ? 46 : 118;
    const vmin = sneak ? 14 : 26;
    const cruise = sneak ? 28 : 62;
    const h = sneak ? 3.6 : 5;
    const sn = clamp((this.speed - vmin) / (vmax - vmin), 0, 1);
    const rateT = inp.steer * (sneak ? 1.6 : 2.2 - 0.8 * sn);
    this.yawRate += (rateT - this.yawRate) * (1 - Math.exp(-dt * 6));
    this.yaw -= this.yawRate * dt;
    let target = inp.pitch > 0.05 ? vmax : inp.pitch < -0.05 ? vmin : cruise;
    if (inp.slow) target = Math.min(target, vmin + 6);
    let gain = target > this.speed ? 1.1 : 2.4;
    if (inp.boost && !sneak && this.gust > 0.02) {
      target = vmax + 44;
      gain = 2.2;
      this.gust = Math.max(0, this.gust - dt * 0.22);
      this.boosting = Math.min(1, this.boosting + dt * 4);
    } else this.boosting = Math.max(0, this.boosting - dt * 2.5);
    this.gust = Math.min(1, this.gust + dt * 0.012 * this.gustRate);
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * gain));
    const gh = groundHeight(this.pos.x, this.pos.z);
    const water = gh <= SEA + 0.2;
    const want = Math.max(gh, SEA) + h;
    const py = this.pos.y;
    this.pos.y += (want - this.pos.y) * (1 - Math.exp(-dt * 8));
    const slope = clamp((this.pos.y - py) / Math.max(dt * this.speed, 0.5), -0.5, 0.5);
    this.pitch += (slope - this.pitch) * (1 - Math.exp(-dt * 7));
    this.updateFwd();
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    this.vel.set(fx * this.speed, (this.pos.y - py) / Math.max(dt, 1e-4), fz * this.speed);
    this.pos.x += fx * this.speed * dt;
    this.pos.z += fz * this.speed * dt;
    this.contact = { skim: !water, water, ground: gh };
    const r = Math.hypot(this.pos.x, this.pos.z);
    this.edge = clamp((r - (WORLD_R - 400)) / 400, 0, 1);
    if (this.edge > 0) {
      const toCenter = Math.atan2(-this.pos.x, -this.pos.z);
      this.yaw += angDiff(toCenter, this.yaw) * this.edge * dt * 1.6;
    }
    this.roll += (-this.yawRate * (sneak ? 0.3 : 0.55) - this.roll) * (1 - Math.exp(-dt * 6));
  }

  reset(x: number, y: number, z: number, yaw: number): void {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.pitch = -0.05;
    this.roll = 0;
    this.rollV = 0;
    this.pitchV = 0;
    this.speed = V_CRUISE;
    this.updateFwd();
  }

  private updateFwd(): void {
    const cp = Math.cos(this.pitch);
    this.fwd.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
  }

  update(dt: number, inp: Input, air: { pull: number; gust: number }, lift: number, time: number): void {
    if (this.mode === "hover" || this.mode === "sneak") {
      this.ground(dt, inp);
      return;
    }
    // Flight model. The craft banks to turn (a coordinated turn: yaw rate = g tan(bank) / speed), so it turns
    // tighter when slow and wider when fast. Bank and pitch have inertia, so nothing snaps.
    const cruise = inp.slow ? V_MIN + 8 : V_CRUISE * this.cruiseMul;
    const bankT = -inp.steer * 0.78;
    this.rollV += (30 * (bankT - this.roll) - 9 * this.rollV) * dt;
    this.roll += this.rollV * dt;
    this.yawRate = (-72 * Math.tan(this.roll)) / Math.max(this.speed, V_MIN);
    this.yaw -= this.yawRate * dt;
    // Pitch: input sets a rate that is eased in. A banked turn loses lift, so the nose sinks; near stall speed it drops by itself.
    const agl = this.pos.y - Math.max(groundHeight(this.pos.x, this.pos.z), SEA);
    const thin = clamp((agl - 300 - this.thinLift) / 320, 0, 1);
    const load = 1 / Math.max(0.5, Math.cos(this.roll));
    const lowV = clamp(1 - this.speed / (V_MIN * 1.3), 0, 1);
    const authority = clamp(0.55 + 0.45 * (this.speed / cruise), 0.55, 1.1);
    const rateWant = inp.pitch * 1.1 * authority - (load - 1) * 0.5 - lowV * lowV * 3.2 - thin * thin * 0.6 + (Math.abs(inp.pitch) > 0.01 ? 0 : (-0.07 - this.pitch) * 0.9);
    this.pitchV += (rateWant - this.pitchV) * (1 - Math.exp(-dt * 7));
    this.pitch = clamp(this.pitch + this.pitchV * dt, -1.15, 0.95);
    // Speed: gravity along the flight path, drag that grows with the square of speed (and with load in a turn), thrust that holds the cruise.
    const ratio = this.speed / cruise;
    // Thin air: above about 300 m over the ground there is less to push against. Thrust and control fade, so the climb always ends.
    let dv = -Math.sin(this.pitch) * 46 * air.pull + 22 * (1 - thin * 0.7) * (1 - ratio * ratio * load * load);
    if (inp.boost && this.gust > 0.02) {
      dv += 70;
      this.gust = Math.max(0, this.gust - dt * 0.22);
      this.boosting = Math.min(1, this.boosting + dt * 4);
    } else this.boosting = Math.max(0, this.boosting - dt * 2.5);
    this.gust = Math.min(1, this.gust + dt * 0.012 * this.gustRate);
    this.speed = clamp(this.speed + dv * dt, V_MIN, inp.boost && this.gust > 0.02 ? V_MAX * this.cruiseMul + 30 : V_MAX * this.cruiseMul);
    // Gusts shake the air a little in some places.
    const shake = air.gust * (Math.sin(time * 1.3 + this.pos.x * 0.01) + Math.sin(time * 2.9 + this.pos.z * 0.013)) * 0.5;
    this.updateFwd();
    this.vel.copy(this.fwd).multiplyScalar(this.speed);
    this.vel.y += lift + shake * 3;
    this.pos.addScaledVector(this.vel, dt);
    // The edge of the world turns you back with the wind.
    const r = Math.hypot(this.pos.x, this.pos.z);
    this.edge = clamp((r - (WORLD_R - 400)) / 400, 0, 1);
    if (this.edge > 0) {
      const toCenter = Math.atan2(-this.pos.x, -this.pos.z);
      this.yaw += angDiff(toCenter, this.yaw) * this.edge * dt * 1.6;
    }
    // A soft ceiling.
    if (this.pos.y > 760) this.pitch -= (this.pos.y - 760) * 0.0016 * dt * 60 * dt;
    if (this.pos.y > 900) this.pos.y = 900;
    // Ground: it can be brushed, never broken. Water is skimmed freely.
    const gh = groundHeight(this.pos.x, this.pos.z);
    // Clearance: the highest ground under the craft, just ahead of it and under its wings, plus a margin. Rock never reaches you.
    const reachAhead = Math.max(14, this.speed * 0.35);
    const sx = Math.sin(this.yaw);
    const sz = Math.cos(this.yaw);
    let hi = gh;
    for (const [along, side] of [[reachAhead * 0.5, 0], [reachAhead, 0], [reachAhead * 0.5, 9], [reachAhead * 0.5, -9], [0, 9], [0, -9]] as [number, number][]) {
      hi = Math.max(hi, groundHeight(this.pos.x + sx * along + sz * side, this.pos.z + sz * along - sx * side));
    }
    const floor = Math.max(hi, SEA) + 9;
    const water = gh <= SEA + 0.2;
    this.contact = { skim: false, water: false, ground: gh };
    // Look ahead and lift the nose before a hillside, gently.
    const ahead = this.speed * 1.4;
    const ax = this.pos.x + Math.sin(this.yaw) * ahead;
    const az = this.pos.z + Math.cos(this.yaw) * ahead;
    const fh = Math.max(groundHeight(ax, az), SEA) + 34;
    const reach = this.pos.y + Math.sin(this.pitch) * ahead;
    if (fh > reach) this.pitch += Math.min(1.1, (fh - reach) * 0.006) * dt * (inp.pitch <= 0.01 ? 6.4 : 3);
    if (this.pos.y < floor + 6) this.pos.y += (floor + 6 - this.pos.y) * Math.min(1, dt * 5);
    if (this.pos.y < floor) {
      this.pos.y = floor;
      this.contact = { skim: true, water, ground: gh };
      if (this.pitch < 0) this.pitch *= Math.exp(-dt * 6);
      if (!water) this.speed = Math.max(V_MIN, this.speed - dt * 12);
    }
  }
}

/** What the craft looks like: a small sail-wing, a rider and a trailing scarf. */
export function buildCraft(accent: THREE.Color): { group: THREE.Group; wingMat: THREE.MeshStandardMaterial; scarf: THREE.Mesh; pose: THREE.Group } {
  const group = new THREE.Group();
  const pose = new THREE.Group();
  group.add(pose);
  const hull = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.6, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.8, flatShading: true });
  const wingMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.5, emissive: accent, emissiveIntensity: 0.35, side: THREE.DoubleSide, flatShading: true });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.4, 6), hull);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.2;
  pose.add(body);
  const wg = new THREE.BufferGeometry();
  const v = new Float32Array([0, 0.05, 1.6, -4.2, 0.35, -1.4, 0, 0.05, -0.9, 0, 0.05, 1.6, 0, 0.05, -0.9, 4.2, 0.35, -1.4]);
  wg.setAttribute("position", new THREE.BufferAttribute(v, 3));
  wg.computeVertexNormals();
  const wing = new THREE.Mesh(wg, wingMat);
  wing.position.y = 0.45;
  pose.add(wing);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 3), dark);
  fin.position.set(0, 0.7, -1.7);
  fin.rotation.x = -0.4;
  pose.add(fin);
  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 3, 6), dark);
  rider.position.set(0, 0.72, 0.1);
  rider.rotation.x = 1.1;
  pose.add(rider);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), hull);
  head.position.set(0, 1.0, 0.55);
  pose.add(head);
  // The scarf: a ribbon strip whose points trail the rider.
  const N = 12;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  sg.setIndex(idx);
  const scarf = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, toneMapped: false }));
  scarf.frustumCulled = false;
  return { group, wingMat, scarf, pose };
}

export const CAMERAS = ["chase", "wide", "low", "cockpit", "drift", "top", "dutch", "orbit", "side", "dolly", "crane", "cine"] as const;
export type CamMode = (typeof CAMERAS)[number];

/** The camera rig: every mode is a spring on position and aim, so cuts glide instead of jump. */
export class Rig {
  readonly cam = new THREE.PerspectiveCamera(66, 1, 0.5, 6000);
  mode: CamMode = "chase";
  private px = new Damp();
  private py = new Damp();
  private pz = new Damp();
  private ax = new Damp();
  private ay = new Damp();
  private az = new Damp();
  private fov = new Damp(66);
  private tiltD = new Damp();
  private ready = false;
  /** A point to glance at for a moment (a discovery). */
  focus: THREE.Vector3 | null = null;
  focusK = 0;
  private orbit = 0;
  private back = new THREE.Vector3();
  private tgt = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private shakeT = 0;
  shake = 0;
  /** 0..1: a push on the field of view, used while crossing between worlds. */
  punch = 0;
  /** Reduced motion: no camera shake and no field-of-view push. */
  reduced = false;

  cycle(): CamMode {
    this.mode = CAMERAS[(CAMERAS.indexOf(this.mode) + 1) % CAMERAS.length];
    return this.mode;
  }

  resize(w: number, h: number): void {
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  update(dt: number, c: Craft, time: number): void {
    const f = c.fwd;
    const sp = clamp((c.speed - V_MIN) / (V_MAX - V_MIN), 0, 1);
    this.orbit += dt * 0.22;
    let dist = 15 + sp * 7;
    let up = 4.6;
    // Look further ahead as speed rises: at top speed the view holds well over a second of path.
    let look = 30 + sp * 70;
    let side = 0;
    let fovT = 66 + sp * 16 + c.boosting * 12 + this.punch * (this.reduced ? 0 : 22);
    let direct = false;
    let tilt = 0;
    const flat = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    switch (this.mode) {
      case "wide":
        dist = 36 + sp * 14;
        up = 12;
        look = 40;
        fovT += 6;
        break;
      case "low":
        dist = 11;
        up = -0.6;
        side = 5;
        look = 24;
        break;
      case "cockpit":
        dist = -1.2;
        up = 1.5;
        look = 60;
        fovT += 8;
        break;
      case "drift": {
        // A slow orbit around the craft: a film shot that keeps drifting.
        const a = this.orbit + c.yaw;
        this.tgt.set(c.pos.x + Math.sin(a) * 26, c.pos.y + 7, c.pos.z + Math.cos(a) * 26);
        dist = 0;
        break;
      }
      case "dutch":
        dist = 13;
        up = 2.6;
        look = 34;
        tilt = 0.32 + Math.sin(time * 0.6) * 0.08;
        fovT += 4;
        break;
      case "orbit": {
        const a = this.orbit * 3.2 + c.yaw;
        this.tgt.set(c.pos.x + Math.sin(a) * 21, c.pos.y + 5 + Math.sin(a * 0.5) * 4, c.pos.z + Math.cos(a) * 21);
        direct = true;
        fovT = 62;
        break;
      }
      case "side": {
        const rx = Math.cos(c.yaw);
        const rz = -Math.sin(c.yaw);
        this.tgt.set(c.pos.x + rx * 24 + f.x * 3, c.pos.y + 2.5, c.pos.z + rz * 24 + f.z * 3);
        direct = true;
        fovT = 54;
        break;
      }
      case "dolly": {
        // A vertigo shot: the camera pulls away while the lens zooms in.
        const k = 1 - c.boosting * 0.7;
        dist = 9 + 24 * k;
        up = 3;
        look = 26;
        fovT = 100 - 56 * k;
        break;
      }
      case "crane":
        dist = 24;
        up = 34 + Math.sin(time * 0.35) * 14;
        look = 18;
        fovT = 52;
        break;
      case "cine":
        dist = 52 + sp * 16;
        up = 2.4;
        look = 40;
        fovT = 36;
        break;
      case "top":
        dist = 8;
        up = 70;
        look = 20;
        fovT = 58 + sp * 10;
        break;
      default: {
        // The chase breathes: it swings out on a turn, leans in on a boost, and rises and falls on a slow wave.
        const swing = clamp(-c.roll * 9, -9, 9);
        side = swing + Math.sin(time * 0.31) * 2.6;
        up = 3.8 + Math.sin(time * 0.23 + 1.3) * 1.5 + c.boosting * -1.6;
        dist = 13 + sp * 8 - c.boosting * 4 + Math.sin(time * 0.17) * 1.8;
        look = 34 + c.boosting * 12;
        tilt = clamp(c.roll * 0.35, -0.2, 0.2) + Math.sin(time * 0.4) * 0.03;
        fovT += Math.sin(time * 0.2) * 3;
        break;
      }
    }
    if (this.mode === "drift" || direct) {
      // tgt set above
    } else {
      this.back.copy(flat).multiplyScalar(-dist);
      const rightX = Math.cos(c.yaw);
      const rightZ = -Math.sin(c.yaw);
      this.tgt.set(c.pos.x + this.back.x + rightX * side, c.pos.y + up + (this.mode === "cockpit" ? 0 : -f.y * 6), c.pos.z + this.back.z + rightZ * side);
      // A spring trails a moving target by speed x smooth time: lead it so the craft stays framed at speed.
      const lead = c.speed * (this.mode === "cockpit" ? 0.05 : 0.26) * 0.92;
      this.tgt.x += f.x * lead;
      this.tgt.z += f.z * lead;
    }
    this.aim.set(c.pos.x + f.x * look, c.pos.y + f.y * look * (this.mode === "chase" ? 0.22 : 0.6), c.pos.z + f.z * look);
    if (this.mode === "drift" || this.mode === "orbit") this.aim.copy(c.pos);
    if (this.mode === "side") this.aim.set(c.pos.x + f.x * 14, c.pos.y, c.pos.z + f.z * 14);
    if (this.focus && this.focusK > 0.01) {
      this.aim.lerp(this.focus, this.focusK * 0.7);
      this.tgt.y += this.focusK * 4;
    }
    const t = this.mode === "cockpit" ? 0.05 : 0.26;
    if (!this.ready) {
      this.px.snap(this.tgt.x);
      this.py.snap(this.tgt.y);
      this.pz.snap(this.tgt.z);
      this.ax.snap(this.aim.x);
      this.ay.snap(this.aim.y);
      this.az.snap(this.aim.z);
      this.ready = true;
    }
    this.cam.position.set(this.px.step(this.tgt.x, dt, t), this.py.step(this.tgt.y, dt, t), this.pz.step(this.tgt.z, dt, t));
    this.shakeT += dt * 37;
    const sh = (this.reduced ? 0 : this.shake * (((window as unknown as { ccCalm?: { on: boolean } }).ccCalm?.on) ? 0.5 : 1)) * (Math.sin(this.shakeT) + Math.sin(this.shakeT * 1.7 + 2)) * 0.25;
    this.cam.position.y += sh;
    // The lens never goes under the land.
    const camFloor = Math.max(groundHeight(this.cam.position.x, this.cam.position.z), SEA) + 3;
    if (this.cam.position.y < camFloor) this.cam.position.y = camFloor;
    this.cam.lookAt(this.ax.step(this.aim.x, dt, t * 0.7), this.ay.step(this.aim.y, dt, t * 0.7), this.az.step(this.aim.z, dt, t * 0.7));
    // The horizon leans with the turn: a little in the chase, none in the top view.
    if (this.mode !== "top") this.cam.rotateZ(c.roll * (this.mode === "cockpit" ? 0.9 : this.mode === "chase" ? 0.1 : 0.35) + this.tiltD.step(tilt, dt, 0.5));
    this.cam.fov = this.fov.step(fovT, dt, 0.4);
    this.cam.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.focusK = lerp(this.focusK, this.focus ? 1 : 0, 1 - Math.exp(-dt * 2.2));
    void time;
  }

  snap(): void {
    this.ready = false;
  }
}
