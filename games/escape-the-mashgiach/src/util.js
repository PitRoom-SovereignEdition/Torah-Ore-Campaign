// Small shared helpers.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const chance = (p) => Math.random() < p;
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export const dist2D = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export const IS_TOUCH = (() => {
  try {
    if (typeof window === 'undefined') return false;
    if (/[?&]touch=1/.test(location.search)) return true;
    return (matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window) ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  } catch (e) { return false; }
})();

// Game-time scheduler: delays, per-frame tweens. Everything stops when the game pauses
// because it is driven by the game update, not by wall-clock timers.
export class Sequencer {
  constructor() { this.items = []; this.t = 0; }
  after(delay, fn) {
    const it = { t: this.t + delay, fn, alive: true };
    this.items.push(it);
    return it;
  }
  // Calls tick(k) every frame for `dur` seconds (k goes 0..1), then done().
  during(dur, tick, done, delay = 0) {
    const it = { t: this.t + delay, start: this.t + delay, dur, tick, done, alive: true, tween: true };
    this.items.push(it);
    return it;
  }
  run(steps) {
    const group = { cancelled: false, cancel() { this.cancelled = true; } };
    for (const [d, fn] of steps) this.after(d, () => { if (!group.cancelled) fn(); });
    return group;
  }
  cancel(it) { if (it) it.alive = false; }
  update(dt) {
    this.t += dt;
    const items = this.items;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.alive || this.t < it.t) continue;
      if (it.tween) {
        const k = clamp((this.t - it.start) / it.dur, 0, 1);
        try { it.tick(k); } catch (e) { console.error(e); }
        if (k >= 1) { it.alive = false; if (it.done) try { it.done(); } catch (e) { console.error(e); } }
      } else {
        it.alive = false;
        try { it.fn(); } catch (e) { console.error(e); }
      }
    }
    if (items.some((i) => !i.alive)) this.items = items.filter((i) => i.alive);
  }
  clear() { this.items.length = 0; }
}

// Tileable value noise for procedural textures.
export function makeNoise(seed = 1) {
  const r = mulberry32(seed);
  const N = 256;
  const vals = new Float32Array(N * N);
  for (let i = 0; i < vals.length; i++) vals[i] = r();
  const fade = (t) => t * t * (3 - 2 * t);
  // period p (integer lattice cells) makes the noise tile.
  function noise(x, y, p = 256) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p;
    const x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const a = vals[(y0 & 255) * N + (x0 & 255)], b = vals[(y0 & 255) * N + (x1 & 255)];
    const c = vals[(y1 & 255) * N + (x0 & 255)], d = vals[(y1 & 255) * N + (x1 & 255)];
    const u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct = 4, p = 8) {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      s += noise(x * f, y * f, p * f) * amp;
      norm += amp; amp *= 0.5; f *= 2;
    }
    return s / norm;
  }
  return { noise, fbm, rng: r };
}
