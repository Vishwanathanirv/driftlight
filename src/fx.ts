import * as THREE from "three";
import { PLACES, PLACE_COUNT } from "./places";

const PT_VERT = /* glsl */ `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor; varying float vA; varying vec3 vC;
uniform float uScale;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / -mv.z, 1.0, 64.0);
  vA = aAlpha; vC = aColor;
}`;
const PT_FRAG = /* glsl */ `
varying float vA; varying vec3 vC;
void main(){
  vec2 p = gl_PointCoord - 0.5; float d = length(p);
  float a = smoothstep(0.5, 0.0, d) * vA;
  gl_FragColor = vec4(vC * (1.0 + a), a);
}`;

/** Short-lived glowing particles: collected sparks, boost streaks, spray. */
export class Bursts {
  readonly points: THREE.Points;
  private n = 900;
  private pos = new Float32Array(this.n * 3);
  private vel = new Float32Array(this.n * 3);
  private life = new Float32Array(this.n);
  private max = new Float32Array(this.n);
  private size = new Float32Array(this.n);
  private alpha = new Float32Array(this.n);
  private col = new Float32Array(this.n * 3);
  private head = 0;
  private u = { uScale: { value: 600 } };

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.ShaderMaterial({ vertexShader: PT_VERT, fragmentShader: PT_FRAG, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
  }

  setScale(h: number): void {
    this.u.uScale.value = h * 0.9;
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: THREE.Color): void {
    const i = this.head;
    this.head = (this.head + 1) % this.n;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.life[i] = this.max[i] = life;
    this.size[i] = size;
    this.col[i * 3] = color.r;
    this.col[i * 3 + 1] = color.g;
    this.col[i * 3 + 2] = color.b;
  }

  burst(x: number, y: number, z: number, count: number, speed: number, color: THREE.Color, size = 2.2): void {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.4 + Math.random() * 0.8);
      this.spawn(x, y, z, Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s, 0.7 + Math.random() * 0.7, size, color);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3] *= 1 - dt * 1.6;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * (1 - dt * 1.6) - dt * 6;
      this.vel[i * 3 + 2] *= 1 - dt * 1.6;
      this.alpha[i] = Math.max(0, this.life[i] / this.max[i]);
    }
    const g = this.points.geometry;
    (g.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("aAlpha") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("aSize") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("aColor") as THREE.BufferAttribute).needsUpdate = true;
  }
}

interface Weather {
  fall: [number, number, number];
  color: number;
  size: number;
  alpha: number;
  /** Line length for rain-like streaks (0 = a soft dot). */
  streak: number;
}

/** What drifts through the air in each place. */
const WEATHER: Weather[] = [
  { fall: [3, -2.5, 1], color: 0xfff6e2, size: 1.3, alpha: 0.9, streak: 0 },
  { fall: [0.6, 1.1, 0.4], color: 0x8affc8, size: 1.9, alpha: 1.0, streak: 0 },
  { fall: [1, 0.4, -1], color: 0xffd6ff, size: 1.4, alpha: 0.9, streak: 0 },
  { fall: [1.6, -0.8, 0.5], color: 0xf0e0b8, size: 1.5, alpha: 0.85, streak: 0 },
  { fall: [0.5, 3.2, 0.5], color: 0xffa842, size: 1.2, alpha: 1.0, streak: 0 },
  { fall: [-5, -90, -2], color: 0x9ad8ff, size: 1.0, alpha: 0.6, streak: 3.2 },
  { fall: [0.15, 0.05, 0.1], color: 0xcfe0ff, size: 0.9, alpha: 0.55, streak: 0 },
  { fall: [1.2, 5.5, 0.8], color: 0xff8a3a, size: 1.5, alpha: 1.0, streak: 0 },
  { fall: [0, 0.3, 0], color: 0xffffff, size: 1.0, alpha: 0.7, streak: 0 },
];
WEATHER.splice(8, 0, { fall: [0.3, -1.2, 0.2], color: 0xf4efe6, size: 1.2, alpha: 0.7, streak: 0 }, { fall: [0.4, -0.7, 0.3], color: 0xbfffe8, size: 1.2, alpha: 0.8, streak: 0 });
WEATHER.splice(10, 0, { fall: [0.8, 0.2, 0.3], color: 0xf6fbff, size: 1.0, alpha: 0.6, streak: 0 }, { fall: [0.5, -0.6, 0.2], color: 0xffd9a0, size: 1.3, alpha: 0.8, streak: 0 });

const BOX = 220;
/** Weather that wraps around the camera: soft motes in most places, rain in the neon city. All drawn by the GPU. */
export class Ambient {
  readonly points: THREE.Points;
  readonly lines: THREE.LineSegments;
  private pu: Record<string, THREE.IUniform>;
  private lu: Record<string, THREE.IUniform>;
  private tmp = new THREE.Color();
  private col = new THREE.Color();

  constructor() {
    const N = 1500;
    const base = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) base[i] = Math.random() * BOX;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(base, 3));
    this.pu = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uSize: { value: 1 }, uAlpha: { value: 1 }, uScale: { value: 600 } };
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.pu,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          uniform float uTime, uSize, uScale; uniform vec3 uCam, uVel; varying float vF;
          void main(){
            vec3 p = mod(position + uVel*uTime - uCam, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
            p += vec3(sin(uTime*0.7+position.y), cos(uTime*0.6+position.x), sin(uTime*0.5+position.z))*1.4;
            vec4 mv = viewMatrix * vec4(p + uCam, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uSize * uScale / -mv.z, 1.0, 14.0);
            vF = 1.0 - smoothstep(60.0, ${(BOX / 2).toFixed(1)}, length(p));
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uAlpha; varying float vF;
          void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.1,d)*uAlpha*vF; gl_FragColor = vec4(uColor, a); }`,
      }),
    );
    this.points.frustumCulled = false;
    const L = 900;
    const lb = new Float32Array(L * 2 * 3);
    const ends = new Float32Array(L * 2);
    for (let i = 0; i < L; i++) {
      const x = Math.random() * BOX;
      const y = Math.random() * BOX;
      const z = Math.random() * BOX;
      for (let e = 0; e < 2; e++) {
        lb[(i * 2 + e) * 3] = x;
        lb[(i * 2 + e) * 3 + 1] = y;
        lb[(i * 2 + e) * 3 + 2] = z;
        ends[i * 2 + e] = e;
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(lb, 3));
    lg.setAttribute("aEnd", new THREE.BufferAttribute(ends, 1));
    this.lu = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAlpha: { value: 0 }, uVel: { value: new THREE.Vector3(-5, -90, -2) } };
    this.lines = new THREE.LineSegments(
      lg,
      new THREE.ShaderMaterial({
        uniforms: this.lu,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          attribute float aEnd; uniform float uTime; uniform vec3 uCam, uVel; varying float vF;
          void main(){
            vec3 p = mod(position + uVel*uTime - uCam, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
            p -= normalize(uVel) * 3.4 * aEnd;
            gl_Position = projectionMatrix * viewMatrix * vec4(p + uCam, 1.0);
            vF = (1.0 - aEnd*0.8) * (1.0 - smoothstep(60.0, ${(BOX / 2).toFixed(1)}, length(p)));
          }`,
        fragmentShader: `uniform float uAlpha; varying float vF; void main(){ gl_FragColor = vec4(0.6, 0.85, 1.0, uAlpha * vF * 0.7); }`,
      }),
    );
    this.lines.frustumCulled = false;
  }

  setScale(h: number): void {
    this.pu.uScale.value = h * 0.9;
  }

  update(t: number, cam: THREE.Vector3, w: readonly number[]): void {
    const v = this.pu.uVel.value as THREE.Vector3;
    v.set(0, 0, 0);
    let size = 0;
    let alpha = 0;
    this.col.setRGB(0, 0, 0);
    for (let i = 0; i < PLACE_COUNT; i++) {
      const wi = w[i];
      if (wi < 0.002) continue;
      const k = WEATHER[i];
      v.x += k.fall[0] * wi;
      v.y += k.fall[1] * wi * (k.streak ? 0.02 : 1);
      v.z += k.fall[2] * wi;
      size += k.size * wi;
      alpha += k.alpha * wi * (k.streak ? 0.3 : 1);
      this.tmp.set(k.color);
      this.col.r += this.tmp.r * wi;
      this.col.g += this.tmp.g * wi;
      this.col.b += this.tmp.b * wi;
    }
    this.pu.uTime.value = t;
    (this.pu.uCam.value as THREE.Vector3).copy(cam);
    (this.pu.uColor.value as THREE.Color).copy(this.col);
    this.pu.uSize.value = size * 1.2;
    this.pu.uAlpha.value = alpha;
    this.lu.uTime.value = t;
    (this.lu.uCam.value as THREE.Vector3).copy(cam);
    this.lu.uAlpha.value = Math.min(1, w[5] * 1.4 + w[1] * 0.12);
    void PLACES;
  }
}
