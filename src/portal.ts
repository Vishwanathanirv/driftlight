import * as THREE from "three";

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/**
 * The inside of a portal. Two ideas from film, mixed: a mirror-dimension kaleidoscope that folds the
 * view into wedges, and an ink-and-halftone comic layer that steps at twelve frames a second and splits colour.
 */
const FRAG = `
uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x);
  float seg = 3.14159265 / 4.0;
  float fa = abs(mod(a + uTime * 0.18, seg * 2.0) - seg);
  vec2 k = vec2(cos(fa), sin(fa)) * r;
  float t = uTime * 0.7;
  float ring = sin(r * 20.0 - t * 4.0 + sin(k.y * 10.0 + t) * 1.6);
  float web = sin(k.x * 15.0 + t * 2.0) * sin(k.y * 15.0 - t * 1.6);
  float f = 0.5 + 0.5 * (ring * 0.6 + web * 0.4);
  float tick = floor(uTime * 12.0);
  vec2 cell = fract(vUv * 38.0) - 0.5;
  float dotR = 0.1 + 0.4 * f * (1.0 - r * 0.45);
  float dots = smoothstep(dotR + 0.05, dotR - 0.05, length(cell));
  vec3 col = mix(uB, uA, f) * (0.35 + 0.5 * f);
  col += dots * mix(uA, vec3(1.0), 0.55) * 0.85;
  float w = 0.03 * sin(t * 3.0);
  col.r += 0.3 * smoothstep(0.07, 0.0, abs(r - 0.7 - w));
  col.b += 0.3 * smoothstep(0.07, 0.0, abs(r - 0.66 + w));
  float gb = step(0.955, hash(vec2(floor(vUv.y * 22.0), tick)));
  col = mix(col, col.gbr, gb * 0.85);
  col += smoothstep(0.8, 1.0, r) * vec3(1.0, 0.68, 0.3) * 1.3;
  gl_FragColor = vec4(col, smoothstep(1.0, 0.9, r) * 0.94);
}`;

/** A doorway between worlds: a folded, flickering disc, a runed ring, and sparks flung off the rim. */
export class Portal {
  readonly group = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private runes: THREE.Group;
  private inner: THREE.Mesh;
  private sparks: THREE.Points;
  private sp: Float32Array;
  private seed: Float32Array;
  private N = 140;

  constructor(
    private R: number,
    a: THREE.Color,
    b: THREE.Color,
  ) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uA: { value: a.clone() }, uB: { value: b.clone() } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.group.add(new THREE.Mesh(new THREE.CircleGeometry(R, 64), this.mat));
    const gold = new THREE.MeshBasicMaterial({ color: 0xffa63d, toneMapped: false });
    this.group.add(new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, R * 0.035, 8, 72), gold));
    this.inner = new THREE.Mesh(new THREE.TorusGeometry(R * 0.92, R * 0.012, 6, 72), new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false }));
    this.group.add(this.inner);
    // A ring of rune ticks that turns against the sparks.
    this.runes = new THREE.Group();
    const tickGeo = new THREE.BoxGeometry(R * 0.04, R * 0.16, R * 0.02);
    const tickMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, toneMapped: false });
    for (let i = 0; i < 48; i++) {
      const t = new THREE.Mesh(tickGeo, tickMat);
      const ang = (i / 48) * Math.PI * 2;
      const big = i % 4 === 0;
      t.position.set(Math.cos(ang) * R * 1.22, Math.sin(ang) * R * 1.22, 0);
      t.rotation.z = ang + Math.PI / 2;
      t.scale.y = big ? 1.8 : 0.9;
      this.runes.add(t);
    }
    this.group.add(this.runes);
    this.sp = new Float32Array(this.N * 3);
    this.seed = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) {
      this.seed[i * 3] = Math.random() * Math.PI * 2;
      this.seed[i * 3 + 1] = 0.6 + Math.random() * 1.4;
      this.seed[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.sp, 3));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb347, size: R * 0.09, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
  }

  setColors(a: THREE.Color, b: THREE.Color): void {
    (this.mat.uniforms.uA.value as THREE.Color).copy(a);
    (this.mat.uniforms.uB.value as THREE.Color).copy(b);
  }

  update(_dt: number, time: number): void {
    this.mat.uniforms.uTime.value = time;
    this.runes.rotation.z = -time * 0.35;
    this.inner.rotation.z = time * 0.5;
    const R = this.R;
    for (let i = 0; i < this.N; i++) {
      const a0 = this.seed[i * 3];
      const sp = this.seed[i * 3 + 1];
      const ph = (this.seed[i * 3 + 2] + time * 0.18 * sp) % 1;
      const ang = a0 + time * 0.9 * sp;
      const rad = R * (1.04 + ph * ph * 0.9);
      this.sp[i * 3] = Math.cos(ang) * rad;
      this.sp[i * 3 + 1] = Math.sin(ang) * rad;
      this.sp[i * 3 + 2] = (ph - 0.5) * R * 0.2;
    }
    (this.sparks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
