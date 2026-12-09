import * as THREE from "three";
import { PLACES, PLACE_COUNT, SEA, groundHeight, weights } from "./places";
import { clamp, fbm } from "./math";

export const CHUNK = 256;
const CELLS = 24;
export const VIEW = 4;
const NV = CELLS + 1;

const tmpC = new THREE.Color();
const cols = PLACES.map((p) => p.ground.map((c) => new THREE.Color(c)));
const W = new Array(PLACE_COUNT).fill(0);

/** The colour of the ground at a point: each place paints low, high and steep ground its own way. */
export function groundColor(x: number, z: number, h: number, slope: number, out: THREE.Color): THREE.Color {
  weights(x, z, W);
  out.setRGB(0, 0, 0);
  const speck = fbm(x / 23, z / 23, 2, 41);
  for (let i = 0; i < PLACE_COUNT; i++) {
    if (W[i] < 0.004) continue;
    const [lo, hi, steep] = cols[i];
    const t = clamp((h + 10) / (i === 2 ? 150 : 60), 0, 1);
    tmpC.copy(lo).lerp(hi, t * 0.9 + speck * 0.18 - 0.05);
    tmpC.lerp(steep, clamp((slope - 0.35) * 1.4, 0, 0.85));
    if (h < SEA + 2) tmpC.multiplyScalar(0.62).lerp(lo, 0.3);
    out.r += tmpC.r * W[i];
    out.g += tmpC.g * W[i];
    out.b += tmpC.b * W[i];
  }
  return out;
}

interface Chunk {
  mesh: THREE.Mesh;
  cx: number;
  cz: number;
}

/** The ground: a ring of chunks around the craft, rebuilt a few at a time as it moves. */
export class Terrain {
  readonly group = new THREE.Group();
  private chunks: Chunk[] = [];
  private index = new Map<string, Chunk>();
  private queue: [number, number][] = [];
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96, metalness: 0 });
  private lastCx = Infinity;
  private lastCz = Infinity;

  constructor() {
    const n = (VIEW * 2 + 1) ** 2;
    for (let i = 0; i < n; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NV * NV * 3), 3));
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(NV * NV * 3), 3));
      const idx: number[] = [];
      for (let z = 0; z < CELLS; z++)
        for (let x = 0; x < CELLS; x++) {
          const a = z * NV + x;
          const flip = (x + z) % 2 === 0;
          if (flip) idx.push(a, a + NV, a + 1, a + 1, a + NV, a + NV + 1);
          else idx.push(a, a + NV + 1, a + 1, a, a + NV, a + NV + 1);
        }
      g.setIndex(idx);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(CHUNK / 2, 0, CHUNK / 2), CHUNK * 0.95);
      const mesh = new THREE.Mesh(g, this.material);
      mesh.visible = false;
      this.group.add(mesh);
      this.chunks.push({ mesh, cx: NaN, cz: NaN });
    }
  }

  private fill(c: Chunk, cx: number, cz: number): void {
    const pos = c.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const col = c.mesh.geometry.getAttribute("color") as THREE.BufferAttribute;
    const ox = cx * CHUNK;
    const oz = cz * CHUNK;
    const step = CHUNK / CELLS;
    const hs = new Float32Array(NV * NV);
    for (let z = 0; z < NV; z++) for (let x = 0; x < NV; x++) hs[z * NV + x] = groundHeight(ox + x * step, oz + z * step);
    for (let z = 0; z < NV; z++)
      for (let x = 0; x < NV; x++) {
        const i = z * NV + x;
        const h = hs[i];
        const hx = hs[z * NV + Math.min(NV - 1, x + 1)] - hs[z * NV + Math.max(0, x - 1)];
        const hz = hs[Math.min(NV - 1, z + 1) * NV + x] - hs[Math.max(0, z - 1) * NV + x];
        const slope = Math.hypot(hx, hz) / (2 * step);
        pos.setXYZ(i, x * step, h, z * step);
        groundColor(ox + x * step, oz + z * step, h, slope, tmpC);
        col.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
      }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    c.mesh.position.set(ox, 0, oz);
    c.mesh.visible = true;
    c.cx = cx;
    c.cz = cz;
    this.index.set(`${cx},${cz}`, c);
  }

  /** Call every frame with the craft's position. `budget` is how many chunks may be rebuilt this frame. */
  update(px: number, pz: number, budget = 2): void {
    const cx = Math.floor(px / CHUNK);
    const cz = Math.floor(pz / CHUNK);
    if (cx !== this.lastCx || cz !== this.lastCz) {
      this.lastCx = cx;
      this.lastCz = cz;
      // Free chunks that fell out of range; queue the missing ones, nearest first.
      for (const c of this.chunks) {
        if (!c.mesh.visible) continue;
        if (Math.abs(c.cx - cx) > VIEW || Math.abs(c.cz - cz) > VIEW) {
          this.index.delete(`${c.cx},${c.cz}`);
          c.mesh.visible = false;
        }
      }
      this.queue = [];
      for (let dz = -VIEW; dz <= VIEW; dz++) for (let dx = -VIEW; dx <= VIEW; dx++) if (!this.index.has(`${cx + dx},${cz + dz}`)) this.queue.push([cx + dx, cz + dz]);
      this.queue.sort((a, b) => Math.hypot(b[0] - cx, b[1] - cz) - Math.hypot(a[0] - cx, a[1] - cz));
    }
    while (budget-- > 0 && this.queue.length) {
      const [qx, qz] = this.queue.pop()!;
      if (Math.abs(qx - cx) > VIEW || Math.abs(qz - cz) > VIEW || this.index.has(`${qx},${qz}`)) continue;
      const free = this.chunks.find((c) => !c.mesh.visible);
      if (free) this.fill(free, qx, qz);
    }
  }

  /** Forget every chunk: the land changed under them. */
  invalidate(): void {
    for (const c of this.chunks) c.mesh.visible = false;
    this.index.clear();
    this.queue = [];
    this.lastCx = Infinity;
    this.lastCz = Infinity;
  }

  /** Builds everything around a point at once (the first frame). */
  prime(px: number, pz: number): void {
    this.update(px, pz, 9999);
  }

  get ready(): boolean {
    return this.queue.length === 0;
  }
}

/** Water drawn as a wide disc that follows the craft, tinted by the place. */
export function makeWater(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x0a2a3a) },
    uShallow: { value: new THREE.Color(0x3a8aa0) },
    uSky: { value: new THREE.Color(0xaad0e8) },
    uFog: { value: new THREE.Color(0xaaaaaa) },
    uFogFar: { value: 1500 },
    uCam: { value: new THREE.Vector3() },
    uSnap: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += sin(w.x*0.045+uTime*0.9)*0.5 + sin(w.z*0.06+uTime*0.7)*0.4;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uDeep, uShallow, uSky, uFog, uCam; uniform float uFogFar; varying vec3 vW;
      void main(){
        float a1 = sin(dot(vW.xz, vec2(0.071, 0.043))+uTime*0.8) + sin(dot(vW.xz, vec2(-0.052, 0.088))-uTime*0.6);
        float a2 = cos(dot(vW.xz, vec2(0.19, -0.13))+uTime*1.3) + cos(dot(vW.xz, vec2(0.11, 0.21))+uTime*1.1);
        vec3 n = normalize(vec3(a1*0.07 + a2*0.03, 1.0, (a1 - a2)*0.06));
        vec3 v = normalize(uCam - vW);
        float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        vec3 c = mix(uDeep, uShallow, 0.35 + 0.25*sin(vW.x*0.02+vW.z*0.017+uTime*0.2));
        c = mix(c, uSky, f*0.85);
        float sp = pow(clamp(dot(reflect(-v, n), normalize(vec3(0.4,0.5,0.3))), 0.0, 1.0), 60.0);
        c += sp*0.6;
        float d = length(vW - uCam);
        float fog = smoothstep(uFogFar*0.2, uFogFar, d);
        gl_FragColor = vec4(mix(c, uFog, fog), mix(0.9, 1.0, fog));
      }`,
  });
  const geo = new THREE.CircleGeometry(4200, 96);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}


