import { PLACES, PLACE_COUNT } from "./places";

const semi = (root: number, s: number): number => root * Math.pow(2, s / 12);

/** Procedural sound: every place hums its own chord in its own shape, wind rises with speed, and sparks chime up a scale. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private pads: { gains: GainNode[]; oscs: OscillatorNode[] }[] = [];
  private wind!: GainNode;
  private windF!: BiquadFilterNode;
  private tick!: GainNode;
  private noteT = 2;
  enabled = true;
  private scaleIdx = 0;

  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.8 : 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    for (let i = 0; i < PLACE_COUNT; i++) {
      const p = PLACES[i];
      const gains: GainNode[] = [];
      const oscs: OscillatorNode[] = [];
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = p.music.wave === "sawtooth" || p.music.wave === "square" ? 700 : 2400;
      lp.connect(this.master);
      const picks = [0, 2, 4, 1];
      for (let k = 0; k < 4; k++) {
        const o = ctx.createOscillator();
        o.type = p.music.wave;
        const s = p.music.scale[picks[k] % p.music.scale.length] + (k === 3 ? 12 : 0) + (k === 0 ? -12 : 0);
        o.frequency.value = semi(p.music.root, s);
        o.detune.value = (k - 1.5) * 6;
        const g = ctx.createGain();
        g.gain.value = 0;
        o.connect(g).connect(lp);
        o.start();
        gains.push(g);
        oscs.push(o);
      }
      this.pads.push({ gains, oscs });
    }
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    this.windF = ctx.createBiquadFilter();
    this.windF.type = "bandpass";
    this.windF.frequency.value = 500;
    this.windF.Q.value = 0.7;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    src.connect(this.windF).connect(this.wind).connect(this.master);
    src.start();
    this.tick = ctx.createGain();
    this.tick.gain.value = 1;
    this.tick.connect(this.master);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.1);
  }

  /** Called every frame: place weights set how loud each place's pad is. */
  update(dt: number, w: readonly number[], speed01: number, boost: number, lit: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < PLACE_COUNT; i++) {
      const base = w[i] * (0.05 + 0.012 * lit);
      this.pads[i].gains.forEach((g, k) => g.gain.setTargetAtTime(base * (k === 0 ? 1.4 : 0.8), t, 0.5));
    }
    this.wind.gain.setTargetAtTime(0.02 + speed01 * 0.16 + boost * 0.12, t, 0.15);
    this.windF.frequency.setTargetAtTime(300 + speed01 * 1700 + boost * 1200, t, 0.2);
    // A sparse melody from the place you are in.
    this.noteT -= dt;
    if (this.noteT <= 0) {
      let b = 0;
      for (let i = 1; i < PLACE_COUNT; i++) if (w[i] > w[b]) b = i;
      const p = PLACES[b];
      const s = p.music.scale[Math.floor(Math.random() * p.music.scale.length)] + (Math.random() < 0.4 ? 12 : 24);
      this.pluck(semi(p.music.root, s), 0.05 + 0.04 * w[b], p.music.wave === "square" ? "square" : "sine", 1.6 + Math.random());
      this.noteT = (p.fps > 0 ? 1.4 : 2.6) + Math.random() * 3;
    }
  }

  private pluck(f: number, vol: number, type: OscillatorType, dur: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  /** A spark: each one in a chain rings a step higher on that place's scale. */
  spark(place: number, chain: number): void {
    const p = PLACES[place];
    const n = Math.min(chain - 1, 9);
    const s = p.music.scale[n % p.music.scale.length] + 12 * (1 + Math.floor(n / p.music.scale.length));
    this.pluck(semi(p.music.root, s + 12), 0.12, "triangle", 0.9);
    this.pluck(semi(p.music.root, s + 24), 0.04, "sine", 1.2);
  }

  gate(k: number, place: number): void {
    const p = PLACES[place];
    this.pluck(semi(p.music.root, p.music.scale[k % p.music.scale.length] + 24), 0.16, "triangle", 1.2);
  }

  /** A chord rising through the place's scale: a lantern relit. */
  chord(place: number): void {
    const p = PLACES[place];
    p.music.scale.forEach((s, k) => window.setTimeout(() => this.pluck(semi(p.music.root, s + 24), 0.1, "sine", 3), k * 140));
  }

  discover(): void {
    this.pluck(523, 0.08, "sine", 1.6);
    window.setTimeout(() => this.pluck(784, 0.07, "sine", 2), 160);
  }

  ping(): void {
    this.scaleIdx++;
    this.pluck(660, 0.05, "sine", 0.6);
  }
}
