import * as THREE from "three";
import type { Style } from "./places";

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const BRIGHT = /* glsl */ `
precision highp float;
uniform sampler2D tScene; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(0.62, 1.15, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

const BLUR = /* glsl */ `
precision highp float;
uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){
  vec3 s = texture2D(tSrc, vUv).rgb * 0.227027;
  s += texture2D(tSrc, vUv + uDir*1.3846).rgb * 0.3162162;
  s += texture2D(tSrc, vUv - uDir*1.3846).rgb * 0.3162162;
  s += texture2D(tSrc, vUv + uDir*3.2308).rgb * 0.0702703;
  s += texture2D(tSrc, vUv - uDir*3.2308).rgb * 0.0702703;
  gl_FragColor = vec4(s, 1.0);
}`;

const COMPOSE = /* glsl */ `
precision highp float;
uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tBloom;
uniform vec2 uRes; uniform float uTime; uniform float uNear; uniform float uFar;
uniform float uPixel, uLevels, uOutline, uHatch, uChroma, uBloom, uGrain, uGlitch, uScan, uBoil, uSat, uContrast, uVignette, uFlash, uFade, uSwirl, uWashK, uHue;
uniform vec3 uTint; uniform vec3 uWash;
varying vec2 vUv;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float lin(float d){ float z = d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear - z*(uFar-uNear)); }
float bayer(vec2 p){
  vec2 q = mod(p, 4.0);
  float a = mod(q.x,2.0)*2.0 + mod(q.y,2.0)*1.0; // 2x2
  float b = floor(q.x/2.0)*2.0 + floor(q.y/2.0);
  return (a*4.0 + b*1.0 + 0.5)/16.0;
}
float hline(float v, float w){ return smoothstep(0.5-w, 0.5, abs(fract(v)-0.5)) ; }
void main(){
  vec2 uv = vUv;
  if (uSwirl > 0.001) {
    float asp = uRes.x / uRes.y;
    vec2 d = uv - 0.5; d.x *= asp;
    float r = length(d);
    float ang = uSwirl * uSwirl * 5.0 * exp(-r * 2.2);
    float cs = cos(ang), sn = sin(ang);
    d = mat2(cs, -sn, sn, cs) * d;
    d *= 1.0 - 0.62 * uSwirl * exp(-r * 1.6);
    d.x /= asp;
    uv = clamp(0.5 + d, 0.002, 0.998);
  }
  float bt = floor(uTime*6.0);
  uv += vec2(sin(uv.y*38.0+bt*1.7), cos(uv.x*38.0+bt*2.3)) * 0.0017 * uBoil;
  float gt = floor(uTime*9.0);
  float band = step(0.968, hash(vec2(floor(uv.y*34.0), gt))) * uGlitch;
  uv.x += band * 0.03 * (hash(vec2(gt, 3.0)) - 0.5);
  vec2 frag = gl_FragCoord.xy;
  if (uPixel > 1.01) { vec2 p = uRes / uPixel; uv = (floor(uv*p)+0.5)/p; frag = floor(frag/uPixel); }
  vec2 c = uv - 0.5;
  float ca = uChroma*0.006*dot(c,c)*4.0 + band*0.012 + uSwirl*0.09*dot(c,c)*4.0;
  vec3 col;
  col.r = texture2D(tScene, uv + c*ca).r;
  col.g = texture2D(tScene, uv).g;
  col.b = texture2D(tScene, uv - c*ca).b;
  // Crispness: an unsharp mask so edges stay clean under every art style (not on chunky pixel styles).
  if (uPixel < 1.01) {
    vec2 tx = 1.0 / uRes;
    vec3 nb = (texture2D(tScene, uv + vec2(tx.x, 0.0)).rgb + texture2D(tScene, uv - vec2(tx.x, 0.0)).rgb + texture2D(tScene, uv + vec2(0.0, tx.y)).rgb + texture2D(tScene, uv - vec2(0.0, tx.y)).rgb) * 0.25;
    col += (col - nb) * 0.6;
    col = max(col, 0.0);
  }
  if (uOutline > 0.001) {
    vec2 px = (uPixel > 1.01 ? uPixel : 1.0) / uRes;
    float d0 = lin(texture2D(tDepth, uv).r);
    float e = 0.0;
    e += abs(lin(texture2D(tDepth, uv + vec2(px.x,0.0)).r) - d0);
    e += abs(lin(texture2D(tDepth, uv - vec2(px.x,0.0)).r) - d0);
    e += abs(lin(texture2D(tDepth, uv + vec2(0.0,px.y)).r) - d0);
    e += abs(lin(texture2D(tDepth, uv - vec2(0.0,px.y)).r) - d0);
    float edge = smoothstep(0.035, 0.12, e / max(d0, 1.0) * 4.0);
    col = mix(col, col*0.28, edge*uOutline);
  }
  col += texture2D(tBloom, uv).rgb * uBloom;
  col *= 0.74;
  col = (col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  if (uHatch > 0.001) {
    float s = (frag.x + frag.y) * 0.32; float s2 = (frag.x - frag.y) * 0.32;
    float h = 0.0;
    h += (1.0 - smoothstep(0.55, 0.75, l)) * hline(s, 0.18);
    h += (1.0 - smoothstep(0.34, 0.5, l)) * hline(s2, 0.18);
    h += (1.0 - smoothstep(0.16, 0.3, l)) * hline(frag.y*0.3, 0.2);
    col = mix(col, col*(1.0 - 0.62*clamp(h,0.0,1.0)), uHatch);
  }
  if (uLevels > 0.5) {
    float dth = uPixel > 1.01 ? (bayer(frag) - 0.5) * 0.9 / uLevels : 0.0;
    // Bands on brightness, not on each colour channel: the hue stays true, so no world turns garish.
    float lm = dot(col, vec3(0.299, 0.587, 0.114));
    float lq = (floor(clamp(lm + dth, 0.0, 0.999) * uLevels) + 0.5) / uLevels;
    col *= lq / max(lm, 0.03);
  }
  col *= 1.0 - uScan * (0.10 + 0.10*sin(gl_FragCoord.y*3.14159));
  col = (col - 0.5) * uContrast + 0.5;
  float g = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(g), col, uSat) * uTint;
  // Clarity: a touch of exposure and lifted shadows, lighter vignette.
  col = col * 1.12 + 0.04 * (1.0 - col);
  col *= 1.0 - uVignette * 0.6 * smoothstep(0.25, 0.95, length(vUv - 0.5) * 1.35);
  col += (hash(gl_FragCoord.xy + uTime*61.0) - 0.5) * uGrain;
  col += uFlash;
  col = mix(col, uWash, uWashK);
  { float hc = cos(uHue), hs = sin(uHue); vec3 k = vec3(0.57735); col = col * hc + cross(k, col) * hs + k * dot(k, col) * (1.0 - hc); }
  col *= uFade;
  col = pow(max(col, 0.0), vec3(1.0/2.2));
  gl_FragColor = vec4(col, 1.0);
}`;

export interface Fx {
  flash: number;
  fade: number;
  swirl?: number;
  hue?: number;
  wash?: THREE.Color;
  washK?: number;
}

/** The scene is drawn to a texture, then a pass bends it into the look of the place you are in. */
export class Post {
  private scene: THREE.WebGLRenderTarget;
  private bloomA: THREE.WebGLRenderTarget;
  private bloomB: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private root = new THREE.Scene();
  private bright: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private compose: THREE.ShaderMaterial;

  constructor(private renderer: THREE.WebGLRenderer, samples = 4) {
    const mk = (type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(4, 4, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4);
    this.bloomA = mk();
    this.bloomB = mk();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    const m = (frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.bright = m(BRIGHT, { tScene: { value: null } });
    this.blur = m(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    const u = (v: number): THREE.IUniform => ({ value: v });
    this.compose = m(COMPOSE, {
      tScene: { value: null }, tDepth: { value: null }, tBloom: { value: null },
      uRes: { value: new THREE.Vector2(1, 1) }, uTime: u(0), uNear: u(0.5), uFar: u(6000),
      uPixel: u(1), uLevels: u(0), uOutline: u(0), uHatch: u(0), uChroma: u(0), uBloom: u(0.3), uGrain: u(0.03), uGlitch: u(0), uScan: u(0), uBoil: u(0),
      uSat: u(1), uContrast: u(1), uVignette: u(0.25), uFlash: u(0), uFade: u(1), uSwirl: u(0), uHue: u(0), uWashK: u(0), uWash: { value: new THREE.Vector3(1, 1, 1) }, uTint: { value: new THREE.Vector3(1, 1, 1) },
    });
    this.quad = new THREE.Mesh(geo, this.compose);
    this.quad.frustumCulled = false;
    this.root.add(this.quad);
  }

  resize(w: number, h: number): void {
    this.scene.setSize(w, h);
    const bw = Math.max(2, Math.floor(w / 4));
    const bh = Math.max(2, Math.floor(h / 4));
    this.bloomA.setSize(bw, bh);
    this.bloomB.setSize(bw, bh);
    (this.compose.uniforms.uRes.value as THREE.Vector2).set(w, h);
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.root, this.cam);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number, s: Style, fx: Fx): void {
    const r = this.renderer;
    r.setRenderTarget(this.scene);
    r.render(scene, camera);
    this.bright.uniforms.tScene.value = this.scene.texture;
    this.pass(this.bright, this.bloomA);
    const bw = this.bloomA.width;
    const bh = this.bloomA.height;
    this.blur.uniforms.tSrc.value = this.bloomA.texture;
    (this.blur.uniforms.uDir.value as THREE.Vector2).set(1 / bw, 0);
    this.pass(this.blur, this.bloomB);
    this.blur.uniforms.tSrc.value = this.bloomB.texture;
    (this.blur.uniforms.uDir.value as THREE.Vector2).set(0, 1 / bh);
    this.pass(this.blur, this.bloomA);
    const u = this.compose.uniforms;
    u.tScene.value = this.scene.texture;
    u.tDepth.value = this.scene.depthTexture;
    u.tBloom.value = this.bloomA.texture;
    u.uTime.value = time;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uPixel.value = s.pixel;
    u.uLevels.value = s.levels;
    u.uOutline.value = s.outline;
    u.uHatch.value = s.hatch;
    u.uChroma.value = s.chroma;
    u.uBloom.value = s.bloom;
    u.uGrain.value = s.grain;
    u.uGlitch.value = s.glitch;
    u.uScan.value = s.scan;
    u.uBoil.value = s.boil;
    u.uSat.value = s.sat;
    u.uContrast.value = s.contrast;
    u.uVignette.value = s.vignette;
    u.uFlash.value = fx.flash;
    u.uFade.value = fx.fade;
    u.uSwirl.value = fx.swirl ?? 0;
    u.uHue.value = fx.hue ?? 0;
    u.uWashK.value = fx.washK ?? 0;
    if (fx.wash) (u.uWash.value as THREE.Vector3).set(fx.wash.r, fx.wash.g, fx.wash.b);
    (u.uTint.value as THREE.Vector3).set(s.tint[0], s.tint[1], s.tint[2]);
    this.pass(this.compose, null);
  }
}
