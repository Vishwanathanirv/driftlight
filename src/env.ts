import * as THREE from "three";
import { PLACES, PLACE_COUNT, type Style } from "./places";

const c = (n: number): THREE.Color => new THREE.Color(n);
const skyTop = PLACES.map((p) => c(p.sky[0]));
const skyMid = PLACES.map((p) => c(p.sky[1]));
const skyHor = PLACES.map((p) => c(p.sky[2]));
const fogC = PLACES.map((p) => c(p.fog));
const sunC = PLACES.map((p) => c(p.sun));
const hemiS = PLACES.map((p) => c(p.hemiSky));
const hemiG = PLACES.map((p) => c(p.hemiGround));

function mix(list: THREE.Color[], w: readonly number[], out: THREE.Color): THREE.Color {
  out.setRGB(0, 0, 0);
  for (let i = 0; i < PLACE_COUNT; i++) {
    if (w[i] < 0.002) continue;
    out.r += list[i].r * w[i];
    out.g += list[i].g * w[i];
    out.b += list[i].b * w[i];
  }
  return out;
}

/** The sky, the light and the fog of the world, mixed from the places around the craft. */
export class Env {
  readonly sky: THREE.Mesh;
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
  readonly fog = new THREE.Fog(0xffffff, 50, 1500);
  readonly style: Style = { ...PLACES[0].style, tint: [1, 1, 1] };
  readonly sunDir = new THREE.Vector3(0.4, 0.5, 0.3).normalize();
  private u: Record<string, THREE.IUniform>;
  private t0 = new THREE.Color();
  private t1 = new THREE.Color();
  private t2 = new THREE.Color();
  /** 0..1: how lit the world is (relit lanterns brighten the sky a little). */
  glow = 0;

  constructor() {
    this.u = {
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3() },
      uSunCol: { value: new THREE.Color() },
      uTime: { value: 0 },
      uStars: { value: 0 },
    };
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(5200, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop,uMid,uHor,uSun,uSunCol; uniform float uTime,uStars; varying vec3 vD;
          float h(vec3 p){ p = fract(p*vec3(443.8,441.4,437.2)); p += dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
          void main(){
            float y = clamp(vD.y, -0.2, 1.0);
            vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.28, y));
            c = mix(c, uTop, smoothstep(0.2, 0.9, y));
            float s = max(dot(normalize(vD), uSun), 0.0);
            c += uSunCol * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.28);
            vec3 q = floor(vD*190.0);
            float st = step(0.9965, h(q)) * uStars * smoothstep(0.12, 0.6, y);
            c += st * (0.6 + 0.4*sin(uTime*2.0 + h(q)*30.0));
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
  }

  update(w: readonly number[], t: number, camPos: THREE.Vector3): void {
    mix(skyTop, w, this.u.uTop.value as THREE.Color);
    mix(skyMid, w, this.u.uMid.value as THREE.Color);
    mix(skyHor, w, this.u.uHor.value as THREE.Color);
    mix(fogC, w, this.t0);
    const g = this.glow * 0.08;
    this.fog.color.copy(this.t0).addScalar(g + 0.03);
    this.u.uTime.value = t;
    let far = 0;
    let power = 0;
    let stars = 0;
    for (let i = 0; i < PLACE_COUNT; i++) {
      far += PLACES[i].fogFar * w[i];
      power += PLACES[i].sunPower * w[i];
      // The marsh, the neon and the glass skies are night skies.
      if (i === 1 || i === 5) stars += w[i];
      if (i === 2) stars += w[i] * 0.5;
      if (i === 6) stars += w[i] * 1.8;
      if (i === 9) stars += w[i] * 0.9;
    }
    this.u.uStars.value = stars;
    this.fog.near = 40;
    this.fog.far = far;
    this.sun.color.copy(mix(sunC, w, this.t1));
    this.sun.intensity = power * 0.8 * (1 + this.glow * 0.1);
    this.hemi.color.copy(mix(hemiS, w, this.t2));
    this.hemi.groundColor.copy(mix(hemiG, w, this.t1));
    // Clarity floor: no world is ever too dark to read.
    this.hemi.color.addScalar(0.1);
    this.hemi.groundColor.addScalar(0.14);
    // The sun drifts slowly round the sky, never setting.
    const a = t * 0.01;
    this.sunDir.set(Math.cos(a) * 0.55, 0.5 + 0.12 * Math.sin(a * 1.7), Math.sin(a) * 0.55).normalize();
    (this.u.uSun.value as THREE.Vector3).copy(this.sunDir);
    (this.u.uSunCol.value as THREE.Color).copy(this.sun.color);
    this.sun.position.copy(camPos).addScaledVector(this.sunDir, 400);
    this.sun.target.position.copy(camPos);
    this.sky.position.copy(camPos);
    // The post style is the places' styles blended.
    const s = this.style;
    const keys: (keyof Style)[] = ["pixel", "levels", "outline", "hatch", "chroma", "bloom", "grain", "glitch", "scan", "boil", "sat", "contrast", "vignette"];
    for (const k of keys) {
      let v = 0;
      for (let i = 0; i < PLACE_COUNT; i++) v += (PLACES[i].style[k] as number) * w[i];
      (s as unknown as Record<string, number>)[k] = v;
    }
    // Pixel size is not blended smoothly: it ramps in only where it dominates, or the picture would shimmer.
    let px = 0;
    for (let i = 0; i < PLACE_COUNT; i++) px += PLACES[i].style.pixel > 1 ? w[i] : 0;
    s.pixel = px > 0.55 ? Math.round(1 + (PLACES[4].style.pixel - 1) * Math.min(1, (px - 0.55) / 0.2)) : 1;
    s.tint = [0, 0, 0];
    for (let i = 0; i < PLACE_COUNT; i++) for (let k = 0; k < 3; k++) s.tint[k] += PLACES[i].style.tint[k] * w[i];
  }
}
