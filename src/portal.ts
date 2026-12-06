import * as THREE from "three";

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/**
 * A star-shaped doorway, the kind punched open between worlds: a five-point star of deep space with
 * the destination's colours swirling inside and a hard white-blue rim. A soft halo sits behind it.
 */
const FRAG = `
uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uHalo; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sdStar5(vec2 p, float r, float rf){
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  if (uHalo > 0.5) {
    float d = sdStar5(p * 0.62, 0.92, 0.42);
    if (d < 0.0) discard;
    float g = exp(-d * 5.5);
    if (g < 0.02) discard;
    gl_FragColor = vec4(vec3(0.45, 0.8, 1.0) * g * 1.5, g * 0.8);
    return;
  }
  float d = sdStar5(p, 0.92, 0.42);
  if (d > 0.0) discard;
  float r = length(p);
  float a = atan(p.y, p.x);
  float sw = sin(a * 5.0 + r * 8.0 - uTime * 1.6 + sin(r * 13.0 - uTime) * 0.9);
  float f = 0.5 + 0.5 * sw;
  vec3 col = mix(uB, uA, f) * (0.22 + 0.6 * f);
  vec2 g = floor(vUv * 44.0);
  float hs = hash(g);
  col += step(0.93, hs) * (0.6 + 0.4 * sin(uTime * 3.0 + hs * 40.0)) * vec3(1.0);
  col += smoothstep(0.75, 0.0, r) * vec3(0.45, 0.75, 1.0) * 0.4;
  float rim = smoothstep(-0.11, 0.0, d);
  col = mix(col, vec3(0.9, 0.97, 1.0), rim * 0.92);
  col += rim * vec3(0.25, 0.65, 1.0) * 1.7;
  gl_FragColor = vec4(col, 1.0);
}`;

/** A star-shaped doorway between worlds, with star shards flung off it. */
export class Portal {
  readonly group = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private halo: THREE.ShaderMaterial;
  private sparks: THREE.Points;
  private sp: Float32Array;
  private seed: Float32Array;
  private N = 120;

  constructor(
    private R: number,
    a: THREE.Color,
    b: THREE.Color,
  ) {
    const uniforms = (halo: number): Record<string, THREE.IUniform> => ({ uTime: { value: 0 }, uA: { value: a.clone() }, uB: { value: b.clone() }, uHalo: { value: halo } });
    this.mat = new THREE.ShaderMaterial({ uniforms: uniforms(0), vertexShader: VERT, fragmentShader: FRAG, transparent: false, side: THREE.DoubleSide, toneMapped: false });
    this.halo = new THREE.ShaderMaterial({ uniforms: uniforms(1), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 3.2, R * 3.2), this.halo);
    halo.position.z = -0.4;
    this.group.add(halo);
    this.group.add(new THREE.Mesh(new THREE.PlaneGeometry(R * 2.1, R * 2.1), this.mat));
    this.sp = new Float32Array(this.N * 3);
    this.seed = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) {
      this.seed[i * 3] = Math.random() * Math.PI * 2;
      this.seed[i * 3 + 1] = 0.6 + Math.random() * 1.4;
      this.seed[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.sp, 3));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfeaff, size: R * 0.1, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true }));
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
      const ph = (this.seed[i * 3 + 2] + time * 0.2 * sp) % 1;
      // Shards leave along the star's five points, then drift.
      const tip = Math.round(((a0 / (Math.PI * 2)) * 5) % 5);
      const ang = Math.PI / 2 + (tip / 5) * Math.PI * 2 + Math.sin(a0 * 7) * 0.18;
      const rad = R * (0.9 + ph * 1.5);
      this.sp[i * 3] = Math.cos(ang) * rad;
      this.sp[i * 3 + 1] = Math.sin(ang) * rad;
      this.sp[i * 3 + 2] = (ph - 0.5) * R * 0.2;
    }
    (this.sparks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
