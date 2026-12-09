import * as THREE from "three";

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/**
 * A space-stone gate: a ring of blue-white energy with living edges around a black vortex that
 * carries a hint of the destination. A soft halo sits behind it.
 */
const FRAG = `
uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uHalo; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float s = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  if (uHalo > 0.5) {
    float g = exp(-pow(abs(r * 0.62 - 0.52), 1.0) * 6.0);
    g *= smoothstep(1.0, 0.7, r * 0.62 + 0.3);
    if (g < 0.01) discard;
    gl_FragColor = vec4(vec3(0.2, 0.5, 1.0) * g * 0.8, g * 0.5);
    return;
  }
  // The rim wobbles with travelling noise: crackling edges, never a clean circle.
  vec2 q = vec2(cos(a), sin(a)) * 1.7;
  float wob = (fbm(q * 2.0 + vec2(uTime * 0.9, -uTime * 0.6)) - 0.5) * 0.22 + (fbm(q * 5.0 - uTime * 1.7) - 0.5) * 0.07;
  float edge = 0.78 + wob;
  float d = r - edge;
  if (r > 1.0) discard;
  // Black vortex with slow spiral arms in the destination's colours.
  float spin = a + r * 4.0 - uTime * 0.9;
  float arms = 0.5 + 0.5 * sin(spin * 3.0 + fbm(p * 3.0 + uTime * 0.2) * 3.0);
  vec3 core = mix(vec3(0.0, 0.01, 0.03), mix(uB, uA, arms) * 0.5, smoothstep(0.6, 0.05, r) * 0.32 + arms * 0.1 * smoothstep(0.1, 0.7, r));
  // Hot ring and its glow.
  float ring = exp(-pow(d / 0.045, 2.0));
  float glow = exp(-abs(d) * 9.0) * 0.55;
  float flick = 0.85 + 0.15 * sin(uTime * 11.0 + a * 6.0);
  vec3 hot = mix(vec3(0.18, 0.5, 1.0), vec3(0.7, 0.9, 1.0), ring);
  vec3 col = core + hot * (ring * 1.35 * flick + glow);
  float alpha = d < 0.0 ? 1.0 : clamp(ring + glow * 1.4, 0.0, 1.0) * smoothstep(1.0, 0.86, r);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}`;

/** A space-stone gate between worlds, with energy motes spiralling off the rim. */
export class Portal {
  readonly group = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private halo: THREE.ShaderMaterial;
  private sparks: THREE.Points;
  private sp: Float32Array;
  private seed: Float32Array;
  private N = 140;

  constructor(
    private R: number,
    a: THREE.Color,
    b: THREE.Color,
  ) {
    const uniforms = (halo: number): Record<string, THREE.IUniform> => ({ uTime: { value: 0 }, uA: { value: a.clone() }, uB: { value: b.clone() }, uHalo: { value: halo } });
    this.mat = new THREE.ShaderMaterial({ uniforms: uniforms(0), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.halo = new THREE.ShaderMaterial({ uniforms: uniforms(1), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.2, R * 3.2), this.halo);
    halo.position.z = -0.4;
    this.group.add(halo);
    this.group.add(new THREE.Mesh(new THREE.PlaneGeometry(R * 2.1, R * 2.1), this.mat));
    this.sp = new Float32Array(this.N * 3);
    this.seed = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) {
      this.seed[i * 3] = Math.random() * Math.PI * 2;
      this.seed[i * 3 + 1] = 0.5 + Math.random() * 1.1;
      this.seed[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.sp, 3));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfe0ff, size: R * 0.07, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
  }

  setColors(a: THREE.Color, b: THREE.Color): void {
    for (const m of [this.mat, this.halo]) {
      (m.uniforms.uA.value as THREE.Color).copy(a);
      (m.uniforms.uB.value as THREE.Color).copy(b);
    }
  }

  update(_dt: number, time: number): void {
    this.mat.uniforms.uTime.value = time;
    this.halo.uniforms.uTime.value = time;
    const R = this.R;
    for (let i = 0; i < this.N; i++) {
      const a0 = this.seed[i * 3];
      const sp = this.seed[i * 3 + 1];
      const ph = (this.seed[i * 3 + 2] + time * 0.16 * sp) % 1;
      // Motes leave the rim on a curve, rising and thinning out.
      const ang = a0 + ph * 1.6 * sp;
      const rad = R * (0.78 + ph * 0.7);
      this.sp[i * 3] = Math.cos(ang) * rad;
      this.sp[i * 3 + 1] = Math.sin(ang) * rad;
      this.sp[i * 3 + 2] = (ph - 0.5) * R * 0.12;
    }
    (this.sparks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
