import { Score } from "./music";

/** Procedural sound: every place hums its own chord in its own shape, wind rises with speed, and sparks chime up a scale. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  score!: Score;
  private wind!: GainNode;
  private windF!: BiquadFilterNode;
  private tick!: GainNode;
  private shep: { o: OscillatorNode; g: GainNode }[] = [];
  private shepPh = 0;
  private clockT = 0;
  enabled = true;
  /** Player volume, 0..1. */
  vol = 0.8;
  /** Dev and testing: peak and rms of what is being played. */
  meter: AnalyserNode | null = null;
  level(): { peak: number; rms: number; state: string } {
    if (!this.meter || !this.ctx) return { peak: 0, rms: 0, state: "none" };
    const b = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(b);
    let p = 0;
    let s = 0;
    for (const v of b) {
      p = Math.max(p, Math.abs(v));
      s += v * v;
    }
    return { peak: p, rms: Math.sqrt(s / b.length), state: this.ctx.state };
  }

  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.vol : 0;
    const comp = ctx.createDynamicsCompressor();
    // A gentle top-end roll-off keeps every voice soft.
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 9500;
    soft.Q.value = 0.5;
    this.master.connect(soft).connect(comp).connect(ctx.destination);
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    comp.connect(this.meter);
    this.score = new Score(ctx, this.master);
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
    // An endless rising tone: six octaves of sine under a bell curve. It only speaks when the pressure does.
    const sg = ctx.createGain();
    sg.gain.value = 0.05;
    sg.connect(this.master);
    for (let i = 0; i < 6; i++) {
      const o = ctx.createOscillator();
      o.type = "sine";
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g).connect(sg);
      o.start();
      this.shep.push({ o, g });
    }
  }

  /** Silence everything while the tab is hidden, and pick up where it left off. */
  suspend(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else if (this.enabled) void this.ctx.resume();
  }

  setVolume(v: number): void {
    this.vol = Math.min(1, Math.max(0, v));
    if (this.ctx && this.enabled) this.master.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 0.08);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    (window as unknown as { ccCalm?: { mute(m: boolean): void } }).ccCalm?.mute(!on);
    if (this.ctx) this.master.gain.setTargetAtTime(on ? this.vol : 0, this.ctx.currentTime, 0.1);
  }

  /** Called every frame: the score follows the world you are in and how hot things are. */
  update(dt: number, w: readonly number[], speed01: number, boost: number, tension: number, urgency = -1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const press = Math.max(tension * 0.8, urgency > 0 ? urgency : 0);
    this.shepPh = (this.shepPh + dt * (0.04 + press * 0.22)) % 6;
    this.shep.forEach((s, i) => {
      const x = (i + this.shepPh) % 6;
      s.o.frequency.setTargetAtTime(41 * 2 ** x, t, 0.05);
      s.g.gain.setTargetAtTime(press * Math.exp(-((x - 3) ** 2) / 2.6), t, 0.2);
    });
    if (urgency >= 0) {
      this.clockT -= dt;
      if (this.clockT <= 0) {
        this.clockT = 0.95 - 0.62 * urgency;
        this.pluck(1500 + urgency * 500, 0.04 + urgency * 0.04, "triangle", 0.04);
        this.pluck(110, 0.07, "sine", 0.12);
      }
    }
    this.score.setMix(w, tension, speed01);
    this.wind.gain.setTargetAtTime(0.02 + speed01 * 0.14 + boost * 0.12, t, 0.15);
    this.windF.frequency.setTargetAtTime(300 + speed01 * 1700 + boost * 1200, t, 0.2);
  }

  get pulse(): number {
    return this.score ? this.score.pulse : 0;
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

  /** A spark: each one in a chain rings a step higher in the key of the world. */
  spark(_place: number, chain: number): void {
    const n = Math.min(chain - 1, 12);
    this.pluck(this.score.note(n, 2), 0.1, "triangle", 0.9);
    this.pluck(this.score.note(n, 3), 0.035, "sine", 1.3);
  }

  gate(k: number, _place: number): void {
    this.pluck(this.score.note(k * 2, 2), 0.14, "triangle", 1.2);
  }

  /** A chord rising through the key: a lantern relit. */
  /** A quick rising swell for a close pass: each one in a row sits a step higher. */
  swell(k: number): void {
    if (!this.ctx) return;
    [2, 4, 6, 9].forEach((d, i) => window.setTimeout(() => this.pluck(this.score.note(d + Math.min(k, 4), 5), 0.05 + 0.008 * Math.min(k, 5), "sine", 0.34), i * 55));
  }

  chord(_place: number): void {
    for (let k = 0; k < 6; k++) window.setTimeout(() => this.pluck(this.score.note(k, 2), 0.09, "sine", 3), k * 140);
  }

  /** Sounds for the dimensions. */
  dim(kind: string, v = 0): void {
    if (!this.ctx) return;
    const n = this.score.note.bind(this.score);
    switch (kind) {
      case "kick":
        this.pluck(n(0, 0), 0.34, "sine", 0.35);
        break;
      case "hat":
        this.pluck(n(v, 5), 0.02, "square", 0.05);
        break;
      case "good":
        this.pluck(n(v, 3), 0.11, "triangle", 0.5);
        break;
      case "bad":
        this.pluck(n(1, 1), 0.2, "sawtooth", 0.4);
        break;
      case "jump":
        this.pluck(n(2 + v * 3, 3), 0.07, "sine", 0.25);
        break;
      case "orb":
        this.pluck(n(7, 4), 0.07, "triangle", 0.4);
        break;
      case "shot":
        this.pluck(n(0, 5), 0.012, "square", 0.04);
        break;
      case "boom":
        this.pluck(n(0, 1), 0.16, "sawtooth", 0.45);
        break;
      case "hb":
        this.pluck(n(0, 0) * 0.9, 0.2 * v + 0.05, "sine", 0.22);
        break;
      case "alert":
        this.pluck(n(9, 3), 0.14, "sawtooth", 0.7);
        break;
      case "win":
        this.hit("win");
        break;
      case "lose":
        this.hit("lose");
        break;
      case "warp":
        this.hit("rift");
        break;
      default:
        break;
    }
  }

  /** Wick speaks in two-note blips. */
  chirp(mood: "calm" | "alert" | "hurt" | "happy"): void {
    if (!this.ctx) return;
    const seq: Record<string, [number, number][]> = {
      calm: [[7, 0], [9, 90]],
      alert: [[9, 0], [9, 80], [9, 160]],
      hurt: [[4, 0], [1, 110]],
      happy: [[5, 0], [7, 70], [9, 140], [12, 210]],
    };
    for (const [d, t] of seq[mood]) window.setTimeout(() => this.pluck(this.score.note(d, 4), 0.06, "sine", 0.22), t);
  }

  melody(k: number): void {
    this.pluck(this.score.note(k, 3), 0.13, "triangle", 1.1);
    this.pluck(this.score.note(k, 4), 0.04, "sine", 1.6);
  }

  discover(): void {
    this.pluck(this.score.note(2, 3), 0.07, "sine", 1.6);
    window.setTimeout(() => this.pluck(this.score.note(4, 3), 0.06, "sine", 2), 160);
  }

  ping(): void {
    this.pluck(this.score.note(0, 3), 0.05, "sine", 0.7);
  }

  /** A short hit for events: low for danger, bright for a win. */
  siren(flip: boolean): void {
    this.pluck(flip ? 740 : 560, 0.045, "sawtooth", 0.3);
  }

  crack(): void {
    this.pluck(180, 0.16, "sawtooth", 0.18);
    this.pluck(90, 0.2, "sine", 0.3);
  }

  rewind(): void {
    if (!this.ctx) return;
    for (let k = 0; k < 14; k++) window.setTimeout(() => this.pluck(this.score.note(13 - k, 3), 0.07, "triangle", 0.5), k * 55);
  }

  hit(kind: "warn" | "win" | "lose" | "rift"): void {
    if (!this.ctx) return;
    if (kind === "warn") {
      this.pluck(this.score.note(0, 0), 0.22, "sawtooth", 1.4);
      window.setTimeout(() => this.pluck(this.score.note(1, 0), 0.2, "sawtooth", 1.4), 220);
    } else if (kind === "win") {
      for (let k = 0; k < 4; k++) window.setTimeout(() => this.pluck(this.score.note(k * 2, 3), 0.1, "triangle", 1.4), k * 90);
    } else if (kind === "rift") {
      for (let k = 0; k < 8; k++) window.setTimeout(() => this.pluck(this.score.note(8 - k, 3), 0.06, "sine", 0.9), k * 60);
    } else this.pluck(this.score.note(2, 1), 0.16, "sine", 1.2);
  }
}
