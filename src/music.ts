import { PLACE_COUNT } from "./places";

/** Per world: key (semitones from A), and how loud each layer plays. */
export const MOOD = [
  { key: 0, pad: 0.8, bass: 0.6, drums: 0.35, arp: 0.3, lead: 0.5 },
  { key: -2, pad: 1.0, bass: 0.5, drums: 0.15, arp: 0.1, lead: 0.7 },
  { key: 3, pad: 0.7, bass: 0.5, drums: 0.3, arp: 0.8, lead: 0.5 },
  { key: -5, pad: 0.6, bass: 0.4, drums: 0.1, arp: 0.4, lead: 0.8 },
  { key: 2, pad: 0.6, bass: 0.8, drums: 0.6, arp: 0.6, lead: 0.3 },
  { key: 5, pad: 0.8, bass: 0.85, drums: 0.75, arp: 0.85, lead: 0.6 },
  { key: -7, pad: 1.0, bass: 0.5, drums: 0.05, arp: 0.55, lead: 0.9 },
  { key: -9, pad: 0.7, bass: 1.0, drums: 1.0, arp: 0.4, lead: 0.7 },
  { key: 0, pad: 1.0, bass: 0.3, drums: 0.0, arp: 0.2, lead: 1.0 },
];
MOOD.splice(8, 0, { key: -3, pad: 0.6, bass: 0.5, drums: 0.5, arp: 0.7, lead: 0.4 }, { key: 7, pad: 1.0, bass: 0.3, drums: 0.1, arp: 0.6, lead: 0.9 });
MOOD.splice(10, 0, { key: 2, pad: 0.8, bass: 0.4, drums: 0.3, arp: 0.7, lead: 0.7 }, { key: -1, pad: 0.7, bass: 0.6, drums: 0.5, arp: 0.8, lead: 0.5 });

/** Four bars: i, VI, III, VII, as roots (semitones) and chord tones. */
const BARS: { root: number; tones: number[] }[] = [
  { root: 0, tones: [0, 3, 7, 10, 14] },
  { root: -4, tones: [0, 4, 7, 11, 14] },
  { root: 3, tones: [0, 4, 7, 11] },
  { root: -2, tones: [0, 4, 7, 14] },
];
const PENT = [0, 3, 5, 7, 10];
const BPM = 84;
const STEP = 60 / BPM / 4;

const hz = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

/**
 * A generative night-drive score: slow minor chords under wide reverb, a dry syncopated bass, half-time drums,
 * a ping-pong arpeggio and a breathy falsetto line that glides between notes. Worlds change its key and mix.
 */
export class Score {
  private verb: ConvolverNode;
  private delay: DelayNode;
  private bus: GainNode;
  private noise: AudioBuffer;
  private step = 0;
  private next = 0;
  private timer = 0;
  private mood = { key: 0, pad: 0.8, bass: 0.6, drums: 0.3, arp: 0.3, lead: 0.5 };
  private target = { ...this.mood };
  private tension = 0;
  private open = 0.3;
  private leadOsc: OscillatorNode[] = [];
  private leadGain: GainNode;
  private lastLead = 0;
  /** 0..1 pulse on the beat, for the picture. */
  pulse = 0;
  /** The note names sound effects tune to: A plus the world's key. */
  keyNote = 57;

  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.9;
    this.bus.connect(out);
    this.verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 3.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (0.55 + 0.45 * Math.exp(-i / (ctx.sampleRate * 0.4)));
    }
    this.verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.verb.connect(wet).connect(this.bus);
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = STEP * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const dl = ctx.createBiquadFilter();
    dl.type = "lowpass";
    dl.frequency.value = 2600;
    this.delay.connect(dl).connect(fb).connect(this.delay);
    dl.connect(this.verb);
    dl.connect(this.bus);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // The falsetto: two voices a hair apart through two vowel filters.
    this.leadGain = ctx.createGain();
    this.leadGain.gain.value = 0;
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.frequency.value = 760;
    f1.Q.value = 2.5;
    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.frequency.value = 1900;
    f2.Q.value = 3;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.4;
    const vg = ctx.createGain();
    vg.gain.value = 6;
    vib.connect(vg);
    vib.start();
    for (const det of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.detune.value = det;
      vg.connect(o.detune);
      o.connect(f1);
      o.connect(f2);
      o.start();
      this.leadOsc.push(o);
    }
    f1.connect(this.leadGain);
    f2.connect(this.leadGain);
    this.leadGain.connect(this.verb);
    this.leadGain.connect(this.bus);
    this.next = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.pump(), 30);
  }

  stop(): void {
    window.clearInterval(this.timer);
  }

  setMix(w: readonly number[], tension: number, speed01: number): void {
    const t = { key: 0, pad: 0, bass: 0, drums: 0, arp: 0, lead: 0 };
    for (let i = 0; i < PLACE_COUNT; i++) {
      const m = MOOD[i];
      t.pad += m.pad * w[i];
      t.bass += m.bass * w[i];
      t.drums += m.drums * w[i];
      t.arp += m.arp * w[i];
      t.lead += m.lead * w[i];
    }
    let best = 0;
    for (let i = 1; i < PLACE_COUNT; i++) if (w[i] > w[best]) best = i;
    t.key = MOOD[best].key;
    this.target = t;
    this.tension = tension;
    this.open = 0.25 + speed01 * 0.5;
  }

  private pump(): void {
    const ctx = this.ctx;
    if (ctx.state !== "running") {
      this.next = Math.max(this.next, ctx.currentTime);
      return;
    }
    while (this.next < ctx.currentTime + 0.15) {
      this.play(this.step, this.next);
      this.next += STEP;
      this.step = (this.step + 1) % 64;
    }
    // Ease the mix toward the world you are in.
    const k = 0.04;
    const m = this.mood;
    const t = this.target;
    m.pad += (t.pad - m.pad) * k;
    m.bass += (t.bass - m.bass) * k;
    m.drums += (t.drums - m.drums) * k;
    m.arp += (t.arp - m.arp) * k;
    m.lead += (t.lead - m.lead) * k;
    this.pulse = Math.max(0, this.pulse - 0.06);
  }

  private env(g: GainNode, t: number, a: number, peak: number, d: number): void {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private play(step: number, t: number): void {
    const bar = Math.floor(step / 16) % 4;
    const s16 = step % 16;
    const chord = BARS[bar];
    if (bar === 0 && s16 === 0 && this.step < 16) this.keyNote = 57 + Math.round(this.target.key);
    if (s16 === 0 && bar === 0) this.keyNote = 57 + Math.round(this.target.key);
    const root = this.keyNote - 24 + chord.root;
    const m = this.mood;
    const tn = this.tension;
    if (s16 % 4 === 0) this.pulse = 1;
    // Pad: a slow swell on the first step of each bar.
    if (s16 === 0) this.pad(root + 24, chord.tones, t, STEP * 16, 0.05 * m.pad);
    // Bass: syncopated, dry.
    if (m.bass > 0.05 && [0, 3, 6, 10, 14].includes(s16)) this.bass(root, t, s16 === 0 ? 0.28 : 0.2, 0.38 * m.bass);
    // Half-time drums: kick on one and the 'and' of three, clap on three.
    const dv = Math.min(1, m.drums + tn * 0.6);
    if (dv > 0.06) {
      if (s16 === 0 || s16 === 10 || (tn > 0.5 && s16 === 14)) this.kick(t, 0.5 * dv);
      if (s16 === 8) this.clap(t, 0.32 * dv);
      if (s16 % 2 === 0) this.hat(t, 0.07 * dv * (s16 % 4 === 0 ? 1 : 0.6));
      else if (tn > 0.35 && Math.random() < 0.5) this.hat(t, 0.03 * dv);
    }
    // Arp: a ping-pong line through the chord, thicker as things heat up.
    const al = Math.min(1, m.arp + tn * 0.5);
    if (al > 0.08 && s16 % 2 === 0 && Math.random() < 0.55 + al * 0.4) {
      const tones = chord.tones;
      const n = tones[(s16 / 2 + (bar % 2)) % tones.length] + (s16 % 8 >= 4 ? 12 : 0);
      this.pluck(hz(this.keyNote + chord.root + n + 12), t, 0.04 * al);
    }
    // Falsetto: a new long note every two bars.
    if (s16 === 0 && bar % 2 === 0 && m.lead > 0.08) {
      const deg = [4, 2, 3, 0, 1, 4, 2][Math.floor(Math.random() * 7)];
      const n = this.keyNote + 12 + PENT[deg % 5] + 12 * Math.floor(deg / 5);
      this.voice(hz(n), t, STEP * 28, 0.09 * m.lead);
    }
  }

  private pad(base: number, tones: number[], t: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(380, t);
    lp.frequency.linearRampToValueAtTime(900 + this.open * 1900, t + dur * 0.6);
    lp.frequency.linearRampToValueAtTime(420, t + dur);
    lp.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    lp.connect(g);
    g.connect(this.verb);
    g.connect(this.bus);
    tones.forEach((n) => {
      for (const det of [-9, 9]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = hz(base + n);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.7);
      }
    });
  }

  private bass(root: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = hz(root);
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.value = hz(root - 12);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + dur);
    const g = ctx.createGain();
    this.env(g, t, 0.01, vol, dur);
    o.connect(lp).connect(g);
    sub.connect(g);
    g.connect(this.bus);
    o.start(t);
    sub.start(t);
    o.stop(t + dur + 0.1);
    sub.stop(t + dur + 0.1);
  }

  private kick(t: number, vol: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    const g = ctx.createGain();
    this.env(g, t, 0.003, vol, 0.5);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.6);
  }

  private src(t: number, dur: number): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(t, Math.random() * 0.5, dur);
    return s;
  }

  private clap(t: number, vol: number): void {
    const ctx = this.ctx;
    const s = this.src(t, 0.4);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1700;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    this.env(g, t, 0.002, vol, 0.28);
    s.connect(bp).connect(g);
    g.connect(this.verb);
    g.connect(this.bus);
  }

  private hat(t: number, vol: number): void {
    const ctx = this.ctx;
    const s = this.src(t, 0.1);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    this.env(g, t, 0.001, vol, 0.05);
    s.connect(hp).connect(g).connect(this.bus);
  }

  private pluck(f: number, t: number, vol: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.24);
    const g = ctx.createGain();
    this.env(g, t, 0.004, vol, 0.28);
    o.connect(lp).connect(g);
    g.connect(this.delay);
    g.connect(this.bus);
    o.start(t);
    o.stop(t + 0.4);
  }

  private voice(f: number, t: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    const from = this.lastLead || f;
    this.lastLead = f;
    for (const o of this.leadOsc) {
      o.frequency.cancelScheduledValues(t);
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.35);
    }
    const g = this.leadGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.linearRampToValueAtTime(vol, t + 0.5);
    g.setTargetAtTime(0.0001, t + dur * 0.7, 0.5);
    void ctx;
  }

  /** A pitched effect in the current key: degree 0 is the tonic, five to the octave. */
  note(deg: number, oct = 2): number {
    return hz(this.keyNote + PENT[((deg % 5) + 5) % 5] + 12 * (oct + Math.floor(deg / 5)));
  }
}
