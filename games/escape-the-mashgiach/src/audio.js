// Procedural audio: every sound is synthesized here, either rendered into buffers at start-up
// or generated live with Web Audio nodes. 3D sources use PannerNodes (HRTF on desktop).
import { clamp, lerp, rand, IS_TOUCH } from './util.js';

const TAU = Math.PI * 2;

// --- tiny DSP helpers (sample-by-sample, used only while building buffers)
function biquad(type, f, q, sr) {
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = (ff, qq) => {
    const w = TAU * clamp(ff, 10, sr * 0.45) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * qq);
    const a0 = 1 + al;
    if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; }
    else if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; }
    else { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 = (-2 * cs) / a0; a2 = (1 - al) / a0;
  };
  set(f, q);
  const fn = (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
  fn.set = set;
  return fn;
}
const noise = () => Math.random() * 2 - 1;

export class Audio {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.volume = 0.8;
    this.fear = 0;
    this.hbT = 0; this.brT = 0; this.brIn = true;
    this.duckLevel = 1;
    this.loops = new Set();
    this.mobile = IS_TOUCH;
  }
  get ready() { return !!this.ctx; }

  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.sr = ctx.sampleRate;
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.buses = {};
    for (const b of ['sfx', 'enemy', 'amb', 'drone', 'ui', 'body']) { const g = ctx.createGain(); g.connect(this.master); this.buses[b] = g; }
    this.duckGain = ctx.createGain(); // ambience + drone go through a duck stage used before scares
    this.buses.amb.disconnect(); this.buses.drone.disconnect();
    this.buses.amb.connect(this.duckGain); this.buses.drone.connect(this.duckGain); this.duckGain.connect(this.master);
    this.verb = ctx.createConvolver();
    this.verbSend = ctx.createGain(); this.verbSend.gain.value = 0.35;
    this.verbSend.connect(this.verb); this.verb.connect(this.master);
    this.setReverb(1.5);
    this.build();
    this.startDrone();
    this.resume();
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }

  setReverb(seconds) {
    if (!this.ctx) return;
    const sr = this.sr, len = Math.floor(sr * seconds);
    const b = this.ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      const lp = biquad('lp', 3500, 0.7, sr);
      for (let i = 0; i < len; i++) { const t = i / sr; d[i] = lp(noise()) * Math.pow(1 - i / len, 2.2) * Math.exp(-t * 1.2) * 0.6; }
    }
    this.verb.buffer = b;
  }

  // ---------------- buffer synthesis
  buf(dur, fn, chans = 1) {
    const sr = this.sr, n = Math.max(1, Math.floor(dur * sr));
    const b = this.ctx.createBuffer(chans, n, sr);
    for (let c = 0; c < chans; c++) {
      const d = b.getChannelData(c);
      const f = fn(c);
      let peak = 0;
      for (let i = 0; i < n; i++) { const v = f(i / sr, i); d[i] = v; const a = Math.abs(v); if (a > peak) peak = a; }
      if (peak > 0.0001) { const k = 0.95 / peak; for (let i = 0; i < n; i++) d[i] *= k; }
    }
    return b;
  }
  add(name, b) { (this.buffers[name] = this.buffers[name] || []).push(b); }

  build() {
    const sr = this.sr;
    // ---- footsteps: hard soles (his), different floors (yours)
    for (let v = 0; v < 4; v++) {
      this.add('heel', this.buf(0.32, () => {
        const bp = biquad('bp', 2000 + v * 250, 1.4, sr), bp2 = biquad('bp', 900 + v * 80, 2, sr);
        return (t) => {
          const click = bp(noise()) * Math.exp(-t * 90) * 1.4;
          const toe = t > 0.07 ? bp2(noise()) * Math.exp(-(t - 0.07) * 60) * 0.6 : 0;
          const thump = Math.sin(TAU * (110 - t * 200) * t) * Math.exp(-t * 35) * 0.8;
          return click + toe + thump;
        };
      }));
    }
    const stepDefs = {
      stone: [2200, 1.2, 70, 0.4], tilePattern: [2600, 1.4, 80, 0.35], kitchenFloor: [3000, 1.5, 85, 0.3], stoneFloor: [2000, 1.2, 70, 0.4],
      wood: [520, 1.0, 45, 0.9], concrete: [1500, 0.9, 60, 0.5], sock: [700, 0.7, 40, 0.5],
    };
    for (const [k, [f, q, dec, low]] of Object.entries(stepDefs)) {
      for (let v = 0; v < 3; v++) {
        this.add('step_' + k, this.buf(0.25, () => {
          const bp = biquad('bp', f * (0.9 + v * 0.1), q, sr), lp = biquad('lp', 300, 0.7, sr);
          return (t) => bp(noise()) * Math.exp(-t * dec) + lp(noise()) * Math.exp(-t * 30) * low;
        }));
      }
    }
    for (let v = 0; v < 3; v++) {
      this.add('step_water', this.buf(0.5, () => {
        const hp = biquad('hp', 1200 + v * 300, 0.8, sr), bp = biquad('bp', 380, 3, sr);
        return (t) => hp(noise()) * Math.exp(-t * 9) * (0.6 + 0.4 * Math.sin(t * 90)) + bp(noise()) * Math.exp(-t * 14) * 1.5;
      }));
    }
    // ---- keys
    for (let v = 0; v < 5; v++) {
      const hits = [];
      let tt = 0;
      const nh = 4 + (Math.random() * 5) | 0;
      for (let h = 0; h < nh; h++) { tt += rand(0.012, 0.07); hits.push({ t: tt, f: [rand(2100, 3000), rand(3300, 4400), rand(4800, 6200), rand(6600, 8200)], a: rand(0.4, 1) }); }
      this.add('keys', this.buf(tt + 0.3, () => (t) => {
        let s = 0;
        for (const h of hits) if (t >= h.t) { const d = t - h.t, e = Math.exp(-d * 28) * h.a; for (let k = 0; k < 4; k++) s += Math.sin(TAU * h.f[k] * d) * e / (k + 1); }
        return s;
      }));
    }
    // ---- knock
    for (let v = 0; v < 2; v++) {
      this.add('knock', this.buf(0.35, () => {
        const bp = biquad('bp', 320 + v * 60, 2.5, sr), bp2 = biquad('bp', 170, 6, sr);
        return (t) => Math.sin(TAU * (100 - t * 120) * t) * Math.exp(-t * 28) + bp(noise()) * Math.exp(-t * 60) * 1.2 + bp2(noise()) * Math.exp(-t * 18) * 0.8;
      }));
    }
    // ---- pen scratching (loopable)
    this.add('pen', this.buf(3.0, () => {
      const bp = biquad('bp', 4200, 1.6, sr), bp2 = biquad('bp', 2400, 3, sr);
      const strokes = [];
      let tt = 0.02;
      while (tt < 2.9) { const d = rand(0.05, 0.22); strokes.push([tt, d, rand(0.5, 1)]); tt += d + rand(0.01, 0.18); }
      return (t) => {
        let e = 0;
        for (const [s, d, a] of strokes) if (t >= s && t < s + d) { const k = (t - s) / d; e = Math.sin(Math.PI * k) * a; break; }
        return (bp(noise()) * 0.8 + bp2(noise()) * 0.4) * e * (0.7 + 0.3 * Math.sin(t * 380));
      };
    }));
    // ---- doors
    const creak = (dur, f0, f1, res) => () => {
      const bp = biquad('bp', res, 8, sr), bp2 = biquad('bp', res * 1.9, 6, sr);
      let ph = 0;
      return (t) => {
        const k = t / dur;
        const f = lerp(f0, f1, k) * (1 + Math.sin(t * 23) * 0.15 + Math.sin(t * 7.3) * 0.2);
        ph += f / sr;
        const pulse = ph % 1 < 0.08 ? 1 : 0;
        const env = Math.sin(Math.PI * Math.min(1, k)) * (0.6 + 0.4 * Math.sin(t * 11));
        return (bp(pulse) * 1.2 + bp2(pulse) * 0.5) * env;
      };
    };
    for (let v = 0; v < 3; v++) this.add('doorOpen', this.buf(1.0 + v * 0.2, creak(1.0 + v * 0.2, 35 + v * 10, 60 + v * 8, 700 + v * 220)));
    for (let v = 0; v < 4; v++) this.add('creak', this.buf(0.6 + v * 0.15, creak(0.6 + v * 0.15, 20 + v * 9, 45, 450 + v * 260)));
    this.add('doorClose', this.buf(0.6, () => {
      const lp = biquad('lp', 220, 0.8, sr), bp = biquad('bp', 2800, 4, sr);
      return (t) => lp(noise()) * Math.exp(-t * 14) * 3 + Math.sin(TAU * 62 * t) * Math.exp(-t * 16) + (t > 0.05 ? bp(noise()) * Math.exp(-(t - 0.05) * 70) : 0);
    }));
    this.add('heavyDoor', this.buf(1.4, () => {
      const lp = biquad('lp', 180, 0.8, sr);
      const parts = [97, 231, 388, 517, 860];
      return (t) => lp(noise()) * Math.exp(-t * 5) * 2.5 + parts.reduce((s, f, i) => s + Math.sin(TAU * f * t) * Math.exp(-t * (4 + i * 2)) / (i + 1), 0);
    }));
    this.add('rattle', this.buf(0.6, () => {
      const bp = biquad('bp', 2500, 3, sr);
      const hits = [0, 0.07, 0.13, 0.22, 0.29, 0.38];
      return (t) => { let s = 0; for (const h of hits) if (t >= h) s += Math.exp(-(t - h) * 80); return bp(noise()) * s + Math.sin(TAU * 140 * t) * Math.exp(-t * 20) * 0.3; };
    }));
    this.add('gate', this.buf(2.0, () => {
      const c = creak(1.6, 25, 45, 900)();
      const parts = [180, 433, 712, 1220, 1980];
      return (t) => c(t) * 0.8 + (t > 1.4 ? parts.reduce((s, f, i) => s + Math.sin(TAU * f * (t - 1.4)) * Math.exp(-(t - 1.4) * (3 + i)) / (i + 1), 0) : 0);
    }));
    this.add('closet', this.buf(0.35, () => { const bp = biquad('bp', 1100, 3, sr); return (t) => bp(noise()) * Math.exp(-t * 30) + Math.sin(TAU * 150 * t) * Math.exp(-t * 25) * 0.5; }));
    // ---- building
    for (let v = 0; v < 2; v++) {
      this.add('pipe', this.buf(1.8, () => {
        const parts = [143 + v * 30, 311, 467 + v * 40, 702, 1188];
        return (t) => parts.reduce((s, f, i) => s + Math.sin(TAU * f * t + i) * Math.exp(-t * (2 + i * 1.5)) / (1 + i * 0.6), 0) * (1 + (t < 0.01 ? noise() : 0));
      }));
    }
    this.add('drip', this.buf(0.25, () => (t) => Math.sin(TAU * (500 + t * 6000) * t) * Math.exp(-t * 40)));
    for (let v = 0; v < 2; v++) {
      this.add('thunder', this.buf(5.5, () => {
        const lp = biquad('lp', 120 + v * 40, 0.7, sr), lp2 = biquad('lp', 900, 0.7, sr);
        let br = 0;
        return (t) => {
          br = br * 0.995 + noise() * 0.05;
          const env = t < 0.08 ? t / 0.08 : Math.exp(-(t - 0.08) * 0.75) * (0.7 + 0.3 * Math.sin(t * 3.1 + v));
          const crack = t < 0.6 ? lp2(noise()) * Math.exp(-t * 6) * 0.6 : 0;
          return (lp(br) * 6 + crack) * env;
        };
      }));
    }
    // ---- stingers (loud, used for major scares)
    this.add('stinger', this.buf(2.4, () => { // screeching cluster
      const fs = [415, 440, 466, 494, 523, 880, 932].map((f) => f * rand(0.98, 1.02));
      const hp = biquad('hp', 2000, 0.7, sr);
      const ph = fs.map(() => 0);
      return (t) => {
        let s = 0;
        const env = Math.min(1, t * 80) * Math.exp(-t * 1.2);
        fs.forEach((f, i) => { ph[i] += f * (1 + Math.sin(t * 6.5 + i) * 0.012) / sr; let w = 0; for (let h = 1; h < 7; h++) w += Math.sin(TAU * ph[i] * h) / h; s += w; });
        return s * env * 0.25 + hp(noise()) * Math.exp(-t * 7) * 1.2 + Math.sin(TAU * 38 * t) * Math.exp(-t * 2) * 1.6;
      };
    }));
    this.add('stinger', this.buf(2.4, () => { // metal slam
      const parts = [117, 289, 433, 661, 1019, 1433, 2219, 3301];
      return (t) => {
        const bend = 1 - t * 0.08;
        return parts.reduce((s, f, i) => s + Math.sin(TAU * f * bend * t + i) * Math.exp(-t * (1 + i * 0.6)) / (1 + i * 0.4), 0) + noise() * Math.exp(-t * 18) * 2 + Math.sin(TAU * 42 * t) * Math.exp(-t * 2.5) * 1.5;
      };
    }));
    this.add('stinger', this.buf(2.0, () => { // low blare with distortion
      const fs = [55, 58.3, 61.7, 110.5, 116];
      const ph = fs.map(() => 0);
      return (t) => {
        let s = 0;
        fs.forEach((f, i) => { ph[i] += f / sr; s += (ph[i] % 1) * 2 - 1; });
        const env = Math.min(1, t * 50) * Math.exp(-t * 1.3);
        return Math.tanh(s * 1.8) * env + noise() * Math.exp(-t * 12) * 0.8;
      };
    }));
    this.add('swell', this.buf(3.0, () => { // reverse swell for build-ups
      const bp = biquad('bp', 800, 0.8, sr);
      return (t) => { const k = t / 3; return (bp(noise()) * 0.7 + Math.sin(TAU * (60 + k * 200) * t) * 0.4) * Math.pow(k, 3); };
    }));
    // ---- body
    this.add('heart', this.buf(0.5, () => (t) => Math.sin(TAU * 52 * t) * Math.exp(-t * 26) * (t < 0.12 ? 1 : 0) + (t > 0.17 ? Math.sin(TAU * 46 * (t - 0.17)) * Math.exp(-(t - 0.17) * 24) * 0.7 : 0)));
    for (let v = 0; v < 2; v++) {
      this.add('breathIn', this.buf(0.9, () => { const bp = biquad('bp', 1000 + v * 200, 0.9, sr); return (t) => bp(noise()) * Math.sin(Math.PI * Math.min(1, t / 0.9)) * (0.4 + t); }));
      this.add('breathOut', this.buf(1.0, () => { const bp = biquad('bp', 650 + v * 100, 0.8, sr); return (t) => bp(noise()) * Math.sin(Math.PI * Math.min(1, t / 1.0)) * (1.2 - t); }));
    }
    this.add('gasp', this.buf(0.7, () => { const bp = biquad('bp', 1200, 1.2, sr); return (t) => { bp.set(900 + t * 2200, 1.4); return bp(noise()) * Math.sin(Math.PI * Math.min(1, t / 0.7)) * 2; }; }));
    this.add('pant', this.buf(2.0, () => { const bp = biquad('bp', 900, 1, sr); return (t) => bp(noise()) * Math.max(0, Math.sin(TAU * 2.2 * t)) * Math.exp(-t * 0.5); }));
    // ---- phone
    const vib = (pattern) => () => {
      const lp = biquad('lp', 600, 1, sr);
      return (t) => { const on = pattern(t) ? 1 : 0; return lp(Math.sign(Math.sin(TAU * 172 * t)) * 0.7 + noise() * 0.3) * on * (0.7 + 0.3 * Math.sin(TAU * 31 * t)); };
    };
    this.add('vibrate', this.buf(0.75, vib((t) => t < 0.25 || (t > 0.4 && t < 0.65))));
    this.add('buzz', this.buf(1.2, vib((t) => t < 0.5)));
    this.add('ring', this.buf(1.6, () => {
      const notes = [0, 0.13, 0.26, 0.52, 0.65, 0.78].map((s, i) => [s, [784, 988, 1175, 784, 988, 1319][i]]);
      return (t) => { let s = 0; for (const [st, f] of notes) if (t >= st) { const d = t - st; s += (Math.sin(TAU * f * d) + Math.sin(TAU * f * 2 * d) * 0.3) * Math.exp(-d * 9); } return s; };
    }));
    this.add('click', this.buf(0.05, () => (t) => noise() * Math.exp(-t * 300)));
    this.add('notify', this.buf(0.3, () => (t) => Math.sin(TAU * 1320 * t) * Math.exp(-t * 18) + Math.sin(TAU * 1760 * (t - 0.08)) * (t > 0.08 ? Math.exp(-(t - 0.08) * 18) : 0)));
    // ---- foley
    this.add('cloth', this.buf(0.45, () => { const lp = biquad('lp', 2500, 0.7, sr); return (t) => lp(noise()) * Math.sin(Math.PI * t / 0.45) * (0.5 + 0.5 * Math.random()); }));
    this.add('slide', this.buf(0.6, () => { const lp = biquad('lp', 900, 0.8, sr); return (t) => lp(noise()) * Math.sin(Math.PI * t / 0.6); }));
    this.add('pickup', this.buf(0.3, () => { const bp = biquad('bp', 3000, 1, sr); return (t) => bp(noise()) * Math.exp(-t * 15) + Math.sin(TAU * 900 * t) * Math.exp(-t * 40) * 0.3; }));
    this.add('paper', this.buf(0.6, () => { const hp = biquad('hp', 2000, 0.7, sr); return (t) => hp(noise()) * Math.sin(Math.PI * t / 0.6) * (Math.random() < 0.3 ? 1 : 0.4); }));
    this.add('cupHit', this.buf(0.6, () => { const bp = biquad('bp', 1600, 4, sr); const hits = [0, 0.16, 0.27, 0.34]; return (t) => { let s = 0; hits.forEach((h, i) => { if (t >= h) s += bp(noise()) * Math.exp(-(t - h) * 60) / (i + 1); }); return s; }; }));
    this.add('shoeHit', this.buf(0.5, () => { const lp = biquad('lp', 400, 0.8, sr); return (t) => lp(noise()) * (Math.exp(-t * 30) + (t > 0.2 ? Math.exp(-(t - 0.2) * 40) * 0.4 : 0)) * 3; }));
    this.add('metalCup', this.buf(1.4, () => { const parts = [1830, 2950, 4410, 5900]; const hp = biquad('hp', 2500, 0.7, sr); return (t) => parts.reduce((s, f, i) => s + Math.sin(TAU * f * t) * Math.exp(-t * (3 + i * 2)) / (i + 1), 0) + hp(noise()) * Math.exp(-t * 6) * 0.5; }));
    this.add('clatter', this.buf(1.6, () => {
      const hits = [];
      for (let i = 0; i < 14; i++) hits.push([Math.pow(Math.random(), 1.6) * 1.2, [rand(300, 700), rand(900, 1600), rand(2000, 3500)], rand(0.3, 1)]);
      return (t) => { let s = 0; for (const [h, fs, a] of hits) if (t >= h) { const d = t - h; s += (Math.sin(TAU * fs[0] * d) + Math.sin(TAU * fs[1] * d) * 0.7 + Math.sin(TAU * fs[2] * d) * 0.5) * Math.exp(-d * 9) * a; } return s; };
    }));
    this.add('switch', this.buf(0.6, () => { const lp = biquad('lp', 300, 1, sr); return (t) => lp(noise()) * Math.exp(-t * 20) * 3 + Math.sin(TAU * 2400 * t) * Math.exp(-t * 90); }));
    this.add('bulbPop', this.buf(0.8, () => { const hp = biquad('hp', 3000, 0.7, sr); return (t) => noise() * Math.exp(-t * 80) * 2 + hp(noise()) * Math.exp(-t * 6) * (Math.random() < 0.2 ? 1 : 0); }));
    this.add('hum', this.buf(1.0, () => (t) => Math.sin(TAU * 100 * t) * 0.5 + Math.sin(TAU * 200 * t) * 0.25 + Math.sin(TAU * 300 * t) * 0.12 + noise() * 0.03));
    this.add('scrape', this.buf(2.2, () => { const lp = biquad('lp', 260, 1.5, sr); return (t) => lp(noise()) * Math.sin(Math.PI * t / 2.2) * (0.6 + 0.4 * Math.sin(t * 37)) * 3; }));
    this.add('thump', this.buf(0.6, () => { const lp = biquad('lp', 150, 0.8, sr); return (t) => lp(noise()) * Math.exp(-t * 10) * 3 + Math.sin(TAU * 48 * t) * Math.exp(-t * 9); }));
    this.add('whisper', this.buf(1.8, () => {
      const bp1 = biquad('bp', 3200, 3, sr), bp2 = biquad('bp', 6000, 2, sr), bp3 = biquad('bp', 1400, 4, sr);
      const syl = []; let tt = 0.05; while (tt < 1.7) { const d = rand(0.08, 0.22); syl.push([tt, d, Math.random()]); tt += d + rand(0.02, 0.1); }
      return (t) => { let e = 0, k = 0.5; for (const [s, d, r] of syl) if (t >= s && t < s + d) { e = Math.sin(Math.PI * (t - s) / d); k = r; } return (bp1(noise()) * k + bp2(noise()) * (1 - k) + bp3(noise()) * 0.4) * e; };
    }));
    this.add('pull', this.buf(1.6, () => {
      const bp = biquad('bp', 1800, 1, sr), lp = biquad('lp', 200, 1, sr);
      return (t) => (t < 0.35 ? bp(noise()) * Math.sin(Math.PI * t / 0.35) : 0) + (t > 0.3 ? lp(noise()) * Math.max(0, Math.sin(TAU * 9 * t)) * Math.exp(-(t - 0.3) * 2.5) * 4 : 0);
    }));
    this.add('tick', this.buf(0.06, () => { const bp = biquad('bp', 3500, 4, sr); return (t) => bp(noise()) * Math.exp(-t * 120); }));
    this.add('sleeper', this.buf(1.2, () => { const bp = biquad('bp', 300, 2, sr), lp = biquad('lp', 600, 1, sr); return (t) => (bp(noise()) * 0.5 + lp(Math.sin(TAU * (120 + Math.sin(t * 9) * 25) * t))) * Math.sin(Math.PI * t / 1.2); }));
    this.add('shout', this.buf(1.0, () => {
      let ph = 0; const f1 = biquad('bp', 700, 6, sr), f2 = biquad('bp', 1200, 6, sr);
      return (t) => { ph += (170 + Math.sin(t * 5) * 20 - t * 40) / sr; const src = (ph % 1) * 2 - 1; return (f1(src) + f2(src) * 0.6) * Math.sin(Math.PI * Math.min(1, t / 0.9)); };
    }));
    // engine loop for the generator
    this.add('engine', this.buf(1.0, () => {
      const lp = biquad('lp', 700, 1.2, sr), bp = biquad('bp', 220, 2, sr);
      let ph = 0;
      return (t) => { ph += 26 / sr; const fire = Math.exp(-(ph % 1) * 9); return Math.tanh((lp(noise()) * 2 + fire * 1.5) * 1.6) * 0.8 + bp(noise()) * fire * 1.5; };
    }));
    this.noiseBuf = this.buf(4, () => { let b = 0; return () => { b = b * 0.985 + noise() * 0.15; return b; }; });
    this.whiteBuf = this.buf(3, () => () => noise());
  }

  // ---------------- playback
  panner(pos) {
    const ctx = this.ctx;
    const p = ctx.createPanner();
    p.panningModel = this.mobile ? 'equalpower' : 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 1.2; p.maxDistance = 60; p.rolloffFactor = 1.25;
    this.setPannerPos(p, pos);
    return p;
  }
  setPannerPos(p, pos) {
    if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; }
    else p.setPosition(pos[0], pos[1], pos[2]);
  }
  pick(name) {
    const list = this.buffers[name];
    if (!list) return null;
    return list[(Math.random() * list.length) | 0];
  }
  play(name, o = {}) {
    if (!this.ctx) return null;
    const buf = o.buffer || this.pick(name);
    if (!buf) return null;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!o.loop;
    src.playbackRate.value = (o.rate || 1) * (o.vary === false ? 1 : rand(0.94, 1.06));
    const g = ctx.createGain();
    g.gain.value = o.vol === undefined ? 1 : o.vol;
    src.connect(g);
    let out = g, pan = null;
    if (o.pos) { pan = this.panner(o.pos); g.connect(pan); out = pan; }
    out.connect(this.buses[o.bus || (o.pos ? 'sfx' : 'ui')]);
    if (o.pos && o.verb !== false) out.connect(this.verbSend);
    const t0 = ctx.currentTime + (o.delay || 0);
    src.start(t0);
    const h = {
      src, gain: g, pan,
      setPos: (p) => pan && this.setPannerPos(pan, p),
      setVol: (v, tc = 0.05) => g.gain.setTargetAtTime(v, ctx.currentTime, tc),
      stop: (fade = 0.05) => {
        try { g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); src.stop(ctx.currentTime + fade + 0.05); } catch (e) { /* already stopped */ }
        this.loops.delete(h);
      },
    };
    if (o.loop) this.loops.add(h);
    else src.onended = () => { try { g.disconnect(); if (pan) pan.disconnect(); } catch (e) { /* ignore */ } };
    return h;
  }
  loop(name, o = {}) { return this.play(name, { ...o, loop: true, vary: false }); }
  stopAllLoops() { for (const h of [...this.loops]) h.stop(0.2); this.loops.clear(); }

  step(surface, vol, sprint, shoes = true) {
    if (!this.ctx) return;
    let key = 'step_' + surface;
    if (!shoes && surface !== 'water') key = 'step_sock';
    if (!this.buffers[key]) key = 'step_stone';
    this.play(key, { vol: vol * 0.55, bus: 'body', rate: sprint ? 1.1 : 1 });
  }

  setListener(pos, fwd, up) {
    if (!this.ctx) return;
    const L = this.ctx.listener;
    if (L.positionX) {
      const t = this.ctx.currentTime;
      L.positionX.setValueAtTime(pos.x, t); L.positionY.setValueAtTime(pos.y, t); L.positionZ.setValueAtTime(pos.z, t);
      L.forwardX.setValueAtTime(fwd.x, t); L.forwardY.setValueAtTime(fwd.y, t); L.forwardZ.setValueAtTime(fwd.z, t);
      L.upX.setValueAtTime(up.x, t); L.upY.setValueAtTime(up.y, t); L.upZ.setValueAtTime(up.z, t);
    } else {
      L.setPosition(pos.x, pos.y, pos.z);
      L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  // Duck ambience and drone (silence before a scare). level 0..1
  duck(level, time = 1.5) {
    if (!this.ctx) return;
    this.duckLevel = level;
    this.duckGain.gain.setTargetAtTime(level, this.ctx.currentTime, time / 3);
  }

  // ---------------- continuous layers
  startDrone() {
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 2;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 41.2;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 43.65;
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = 82.4;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 220; nb.Q.value = 3;
    const ng = ctx.createGain(); ng.gain.value = 0.6;
    o1.connect(lp); o2.connect(lp); o3.connect(lp); n.connect(nb); nb.connect(ng); ng.connect(lp);
    lp.connect(g); g.connect(this.buses.drone);
    o1.start(); o2.start(); o3.start(); n.start();
    this.drone = { g, lp, o2 };
  }
  // k: 0..1 proximity / tension
  setDrone(k) {
    if (!this.drone) return;
    const t = this.ctx.currentTime;
    this.drone.g.gain.setTargetAtTime(k * k * 0.55, t, 0.4);
    this.drone.lp.frequency.setTargetAtTime(120 + k * 500, t, 0.4);
    this.drone.o2.detune.setTargetAtTime(k * 70, t, 0.6);
  }

  // Wind, rain and room tone for a level.
  ambience(cfg) {
    if (!this.ctx) return;
    this.stopAmbience();
    const ctx = this.ctx, nodes = [];
    const mk = (buf, filters, vol) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
      let last = s;
      for (const [type, f, q] of filters) { const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; last.connect(fl); last = fl; }
      const g = ctx.createGain(); g.gain.value = vol; last.connect(g); g.connect(this.buses.amb);
      s.start(ctx.currentTime + Math.random() * 0.1);
      nodes.push(s);
      return { s, g, last };
    };
    this.amb = {};
    if (cfg.wind) {
      const w = mk(this.noiseBuf, [['bandpass', 380, 0.6]], cfg.wind * 0.9);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06; const lg = ctx.createGain(); lg.gain.value = cfg.wind * 0.6;
      lfo.connect(lg); lg.connect(w.g.gain); lfo.start(); nodes.push(lfo);
      this.amb.wind = w;
    }
    if (cfg.rain) { this.amb.rain = mk(this.whiteBuf, [['highpass', 1200, 0.5], ['lowpass', 7000, 0.5]], cfg.rain * 0.08); this.amb.rainBase = cfg.rain * 0.08; }
    if (cfg.hum) this.amb.hum = { s: this.loop('hum', { vol: cfg.hum * 0.05, bus: 'amb' }) };
    if (cfg.room) mk(this.noiseBuf, [['lowpass', 140, 0.7]], cfg.room * 0.7);
    this.ambNodes = nodes;
    this.ambCfg = cfg;
    this.ambT = 0;
  }
  stopAmbience() {
    if (this.ambNodes) for (const n of this.ambNodes) { try { n.stop(); } catch (e) { /* ignore */ } }
    if (this.amb && this.amb.hum && this.amb.hum.s) this.amb.hum.s.stop(0.2);
    this.ambNodes = null;
    this.amb = null;
  }
  setRainProximity(k) { if (this.amb && this.amb.rain) this.amb.rain.g.gain.setTargetAtTime(this.amb.rainBase * (0.35 + k * 1.4), this.ctx.currentTime, 0.5); }

  // Murmured learning from an empty room: chant-like voices through moving vowel formants.
  murmur(pos, voices = 3) {
    if (!this.ctx) return null;
    const ctx = this.ctx;
    const out = ctx.createGain(); out.gain.value = 0;
    const pan = this.panner(pos);
    out.connect(pan); pan.connect(this.buses.sfx); pan.connect(this.verbSend);
    const vs = [];
    for (let i = 0; i < voices; i++) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120 + i * 17;
      const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 7; f1.frequency.value = 600;
      const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 9; f2.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.value = 0;
      const mix = ctx.createGain(); mix.gain.value = 0.55;
      o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(mix); mix.connect(g); g.connect(out);
      o.start();
      vs.push({ o, f1, f2, g, base: 105 + i * 22 + Math.random() * 10, t: ctx.currentTime + Math.random() * 0.5, phrase: 0 });
    }
    const vowels = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1700]];
    const h = {
      out, pan, vs, alive: true, vol: 0.5,
      update: () => {
        if (!h.alive) return;
        const now = ctx.currentTime;
        for (const v of vs) {
          while (v.t < now + 0.6) {
            if (v.phrase <= 0) { v.t += rand(0.3, 1.1); v.phrase = 5 + ((Math.random() * 12) | 0); continue; }
            const d = rand(0.11, 0.28), vw = vowels[(Math.random() * vowels.length) | 0];
            const end = v.phrase === 1;
            const p = v.base * (1 + Math.sin(v.t * 0.9) * 0.12) * (end ? 0.85 : 1) * (Math.random() < 0.15 ? 1.18 : 1);
            v.o.frequency.setTargetAtTime(p, v.t, 0.04);
            v.f1.frequency.setTargetAtTime(vw[0], v.t, 0.03);
            v.f2.frequency.setTargetAtTime(vw[1], v.t, 0.03);
            v.g.gain.setTargetAtTime(rand(0.5, 1), v.t, 0.02);
            v.g.gain.setTargetAtTime(0.05, v.t + d * 0.8, 0.03);
            v.t += d; v.phrase--;
          }
        }
      },
      setVol: (x, tc = 0.3) => { h.vol = x; out.gain.setTargetAtTime(x, ctx.currentTime, tc); },
      stop: (fade = 0.05) => {
        h.alive = false;
        out.gain.setTargetAtTime(0, ctx.currentTime, fade);
        setTimeout(() => { for (const v of vs) try { v.o.stop(); } catch (e) { /* ignore */ } }, (fade * 6 + 0.2) * 1000);
      },
    };
    h.setVol(0.5, 1.5);
    this.loops.add(h);
    return h;
  }

  // Per-frame: heartbeat, breathing, scheduled murmurs.
  update(dt, st) {
    if (!this.ctx) return;
    for (const h of this.loops) if (h.update) h.update();
    const fear = st.fear;
    // heartbeat
    this.hbT -= dt;
    if (fear > 0.25 && this.hbT <= 0) {
      this.hbT = lerp(1.1, 0.42, fear);
      this.play('heart', { vol: Math.pow((fear - 0.25) / 0.75, 1.3) * 0.9, bus: 'body', vary: false, rate: 1 });
    }
    // breathing (yours): silent while holding breath
    this.brT -= dt;
    const exert = st.exert || 0;
    const br = Math.max(fear * 0.8, exert);
    if (!st.holding && br > 0.2 && this.brT <= 0) {
      const name = this.brIn ? 'breathIn' : 'breathOut';
      this.play(name, { vol: br * 0.45, bus: 'body', rate: 1 + br * 0.5 });
      this.brT = lerp(1.6, 0.55, br) * (this.brIn ? 0.9 : 1.1);
      this.brIn = !this.brIn;
    }
  }
}
