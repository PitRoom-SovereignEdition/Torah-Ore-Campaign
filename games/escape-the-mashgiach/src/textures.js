// Procedural textures drawn into canvases. Nothing is loaded from outside.
import * as THREE from 'three';
import { makeNoise, mulberry32, clamp } from './util.js';

let SIZE = 512;
let anisotropy = 4;
const cache = new Map();

export function configureTextures(size, aniso) { SIZE = size; anisotropy = aniso; }

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function toTex(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
// Per-pixel pass over a canvas. fn(x, y, px) where px is [r,g,b,a] to be modified in place.
function pass(c, fn) {
  const g = c.getContext('2d');
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const px = [0, 0, 0, 0];
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      px[0] = d[i]; px[1] = d[i + 1]; px[2] = d[i + 2]; px[3] = d[i + 3];
      fn(x, y, px);
      d[i] = px[0]; d[i + 1] = px[1]; d[i + 2] = px[2]; d[i + 3] = px[3];
    }
  }
  g.putImageData(img, 0, 0);
}
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;

// Draw a rect that wraps horizontally/vertically so the texture tiles.
function wrapRect(g, S, x, y, w, h) {
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) g.fillRect(x + ox, y + oy, w, h);
}

const generators = {
  stone(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(11), r = mulberry32(5);
    g.fillStyle = '#4a443a'; g.fillRect(0, 0, S, S);
    const rows = 4, rh = S / rows, m = Math.max(2, S / 160);
    const blockShade = [];
    for (let row = 0; row < rows; row++) {
      let x = r() * rh;
      const start = x;
      while (x < start + S) {
        const bw = rh * (1.2 + r() * 0.9);
        const w = Math.min(bw, start + S - x);
        const k = 0.82 + r() * 0.3;
        g.fillStyle = rgb(170 * k, 156 * k, 130 * k);
        wrapRect(g, S, x + m, row * rh + m, w - m * 2, rh - m * 2);
        blockShade.push(k);
        x += w;
      }
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 8, y / S * 8, 4, 8);
      const chis = hash(x, y, 3);
      const isMortar = p[0] < 90;
      const k = isMortar ? 0.8 + f * 0.4 : 0.72 + f * 0.5 + (chis - 0.5) * 0.12;
      p[0] = clamp(p[0] * k, 0, 255); p[1] = clamp(p[1] * k, 0, 255); p[2] = clamp(p[2] * k * 0.98, 0, 255);
    });
    return c;
  },
  plaster(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(21), r = mulberry32(9);
    const band = S * (1 - 1.25 / 3.2);
    g.fillStyle = '#b3aa92'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#3c5245'; g.fillRect(0, band, S, S - band);
    g.fillStyle = '#26332b'; g.fillRect(0, band - S * 0.006, S, S * 0.012);
    const n2 = makeNoise(57);
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 6, y / S * 6, 5, 6);
      // vertical water streaks from the top
      const streak = n.noise(x / S * 40, 0.5, 40);
      const st = y < band ? Math.max(0, streak - 0.62) * 2.2 * (1 - y / band) : 0;
      const k = 0.78 + f * 0.42 - st * 0.5;
      // peeling paint: irregular islands of bare plaster with dark curled edges
      const pf = n2.fbm(x / S * 7 + 0.5, y / S * 7, 4, 7);
      const thr = y > band ? 0.64 : 0.69;
      if (pf > thr) {
        const q = 0.85 + (pf - thr) * 1.5;
        p[0] = 158 * q; p[1] = 150 * q; p[2] = 128 * q;
      } else if (pf > thr - 0.022) {
        const e = 0.45 + (thr - pf) / 0.022 * 0.5;
        p[0] *= e; p[1] *= e; p[2] *= e;
      }
      p[0] = clamp(p[0] * k + st * 10, 0, 255); p[1] = clamp(p[1] * k, 0, 255); p[2] = clamp(p[2] * k - st * 18, 0, 255);
      const h = hash(x, y, 7) - 0.5;
      p[0] += h * 10; p[1] += h * 10; p[2] += h * 10;
    });
    return c;
  },
  kitchenTile(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(31), r = mulberry32(3);
    const N = 12, t = S / N, gr = Math.max(1, S / 256);
    g.fillStyle = '#6c695f'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = 0.9 + r() * 0.12;
      g.fillStyle = rgb(196 * k, 192 * k, 176 * k);
      g.fillRect(i * t + gr, j * t + gr, t - gr * 2, t - gr * 2);
      if (r() < 0.06) { // crack
        g.strokeStyle = 'rgba(40,38,30,0.7)'; g.lineWidth = gr;
        g.beginPath(); let x = i * t + r() * t, y = j * t; g.moveTo(x, y);
        for (let s = 0; s < 6; s++) { x += (r() - 0.5) * t * 0.4; y += t / 6; g.lineTo(x, y); }
        g.stroke();
      }
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 5, y / S * 5, 4, 5);
      const k = 0.7 + f * 0.45;
      p[0] *= k; p[1] *= k; p[2] *= k * 0.95;
    });
    return c;
  },
  concreteWall(S) { return generators.concrete(S, 41, 120); },
  concrete(S, seed = 51, base = 105) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(seed), r = mulberry32(seed);
    g.fillStyle = rgb(base, base, base * 0.96); g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(25,25,22,0.6)';
    for (let i = 0; i < 5; i++) {
      g.lineWidth = Math.max(1, S / 400);
      g.beginPath(); let x = r() * S, y = r() * S; g.moveTo(x, y);
      for (let s = 0; s < 20; s++) { x += (r() - 0.5) * S * 0.06; y += (r() - 0.3) * S * 0.05; g.lineTo(x, y); }
      g.stroke();
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 4, y / S * 4, 5, 4);
      const stain = Math.max(0, n.noise(x / S * 3 + 7, y / S * 3, 3) - 0.6) * 1.8;
      const k = 0.65 + f * 0.6 - stain * 0.35 + (hash(x, y, 2) - 0.5) * 0.08;
      p[0] *= k; p[1] *= k; p[2] *= k * (1 - stain * 0.2);
    });
    return c;
  },
  tilePattern(S) {
    // Old Jerusalem cement tiles: 5x5 per metre, faded geometric motif.
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(61), r = mulberry32(17);
    const N = 5, t = S / N;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x0 = i * t, y0 = j * t, k = 0.88 + r() * 0.14;
      g.fillStyle = rgb(170 * k, 158 * k, 132 * k); g.fillRect(x0, y0, t, t);
      g.save(); g.beginPath(); g.rect(x0, y0, t, t); g.clip();
      g.fillStyle = rgb(118 * k, 52 * k, 40 * k);
      for (const [cx, cy] of [[0, 0], [t, 0], [0, t], [t, t]]) { g.beginPath(); g.arc(x0 + cx, y0 + cy, t * 0.36, 0, 7); g.fill(); }
      g.fillStyle = rgb(166 * k, 155 * k, 128 * k);
      for (const [cx, cy] of [[0, 0], [t, 0], [0, t], [t, t]]) { g.beginPath(); g.arc(x0 + cx, y0 + cy, t * 0.24, 0, 7); g.fill(); }
      g.fillStyle = rgb(52 * k, 70 * k, 58 * k);
      g.beginPath(); g.moveTo(x0 + t / 2, y0 + t * 0.18); g.lineTo(x0 + t * 0.82, y0 + t / 2);
      g.lineTo(x0 + t / 2, y0 + t * 0.82); g.lineTo(x0 + t * 0.18, y0 + t / 2); g.closePath(); g.fill();
      g.fillStyle = rgb(150 * k, 118 * k, 70 * k);
      g.beginPath(); g.arc(x0 + t / 2, y0 + t / 2, t * 0.09, 0, 7); g.fill();
      g.restore();
      g.fillStyle = 'rgba(30,26,20,0.75)';
      g.fillRect(x0, y0, t, Math.max(1, S / 300)); g.fillRect(x0, y0, Math.max(1, S / 300), t);
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 6, y / S * 6, 4, 6);
      const wear = Math.max(0, f - 0.45) * 1.2;
      const k = 0.75 + f * 0.35 + (hash(x, y, 9) - 0.5) * 0.1;
      p[0] = (p[0] * (1 - wear) + 150 * wear) * k; p[1] = (p[1] * (1 - wear) + 140 * wear) * k; p[2] = (p[2] * (1 - wear) + 118 * wear) * k;
    });
    return c;
  },
  wood(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(71), r = mulberry32(23);
    const planks = 12, pw = S / planks;
    for (let i = 0; i < planks; i++) {
      let y = -r() * S;
      while (y < S) {
        const len = S * (0.35 + r() * 0.5), k = 0.75 + r() * 0.35;
        g.fillStyle = rgb(96 * k, 64 * k, 40 * k);
        wrapRect(g, S, i * pw, y, pw, len);
        g.fillStyle = 'rgba(15,10,6,0.9)';
        wrapRect(g, S, i * pw, y, pw, Math.max(1, S / 400));
        y += len;
      }
      g.fillStyle = 'rgba(12,8,5,0.95)';
      g.fillRect(i * pw, 0, Math.max(1, S / 300), S);
    }
    pass(c, (x, y, p) => {
      const grain = n.noise(x / S * 96, y / S * 6, 96) * 0.6 + n.noise(x / S * 24, y / S * 3, 24) * 0.4;
      const k = 0.7 + grain * 0.5 + (hash(x, y, 1) - 0.5) * 0.06;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  stoneFloor(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(81), r = mulberry32(29);
    g.fillStyle = '#3c3830'; g.fillRect(0, 0, S, S);
    const N = 4, t = S / N, m = Math.max(1, S / 256);
    for (let j = 0; j < N; j++) {
      const off = (j % 2) * t / 2;
      for (let i = 0; i < N + 1; i++) {
        const k = 0.8 + r() * 0.3;
        g.fillStyle = rgb(150 * k, 140 * k, 120 * k);
        wrapRect(g, S, i * t + off + m, j * t + m, t - m * 2, t - m * 2);
      }
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 8, y / S * 8, 4, 8);
      const k = 0.7 + f * 0.45 + (hash(x, y, 4) - 0.5) * 0.08;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  kitchenFloor(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(91), r = mulberry32(31);
    const N = 4, t = S / N, m = Math.max(1, S / 300);
    g.fillStyle = '#2a2722'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = 0.88 + r() * 0.16;
      g.fillStyle = (i + j) % 2 ? rgb(112 * k, 44 * k, 34 * k) : rgb(176 * k, 166 * k, 146 * k);
      g.fillRect(i * t + m, j * t + m, t - m * 2, t - m * 2);
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 5, y / S * 5, 4, 5);
      const k = 0.68 + f * 0.45;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  ceiling(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(101), r = mulberry32(37);
    g.fillStyle = '#a39c8a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 3; i++) {
      const x = r() * S, y = r() * S, rad = S * (0.06 + r() * 0.12);
      g.strokeStyle = 'rgba(90,70,40,0.5)'; g.lineWidth = S / 120;
      g.fillStyle = 'rgba(140,120,80,0.25)';
      g.beginPath(); g.ellipse(x, y, rad, rad * 0.8, r(), 0, 7); g.fill(); g.stroke();
    }
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 6, y / S * 6, 4, 6);
      const k = 0.75 + f * 0.4;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  furn(S) {
    const c = cv(S, S), n = makeNoise(111);
    c.getContext('2d').fillStyle = '#5a3a26'; c.getContext('2d').fillRect(0, 0, S, S);
    pass(c, (x, y, p) => {
      const grain = n.noise(x / S * 4, y / S * 64, 64) * 0.55 + n.noise(x / S * 2, y / S * 16, 16) * 0.45;
      const ring = Math.sin(grain * 30) * 0.5 + 0.5;
      const k = 0.55 + grain * 0.35 + ring * 0.18;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  metal(S) {
    const c = cv(S, S), n = makeNoise(121), g = c.getContext('2d'), r = mulberry32(41);
    g.fillStyle = '#8b8d8e'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(40,40,40,0.35)';
    for (let i = 0; i < 40; i++) { g.lineWidth = 1; g.beginPath(); const x = r() * S, y = r() * S; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * S * 0.2, y + (r() - 0.5) * S * 0.05); g.stroke(); }
    pass(c, (x, y, p) => {
      const b = n.noise(x / S * 2, y / S * 128, 128);
      const f = n.fbm(x / S * 4, y / S * 4, 3, 4);
      const k = 0.7 + b * 0.2 + f * 0.25;
      p[0] *= k; p[1] *= k; p[2] *= k * 1.02;
    });
    return c;
  },
  blanket(S) {
    const c = cv(S, S), n = makeNoise(131), g = c.getContext('2d');
    g.fillStyle = '#5b544a'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#3e3933'; g.fillRect(0, S * 0.08, S, S * 0.05); g.fillRect(0, S * 0.87, S, S * 0.05);
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 16, y / S * 16, 3, 16);
      const weave = ((x + y) % 4 < 2 ? 0.04 : -0.04);
      const k = 0.8 + f * 0.3 + weave + (hash(x, y, 5) - 0.5) * 0.15;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  mattress(S) {
    const c = cv(S, S), g = c.getContext('2d');
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#8e8a7c' : '#3f4e66'; g.fillRect(i * S / 16, 0, S / 16, S); }
    return c;
  },
  linen(S) {
    const c = cv(S, S), n = makeNoise(141);
    c.getContext('2d').fillStyle = '#bdb6a6'; c.getContext('2d').fillRect(0, 0, S, S);
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 6, y / S * 6, 4, 6);
      const k = 0.78 + f * 0.3;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  coat(S) {
    const c = cv(S, S), n = makeNoise(151);
    c.getContext('2d').fillStyle = '#16161a'; c.getContext('2d').fillRect(0, 0, S, S);
    pass(c, (x, y, p) => {
      const f = n.fbm(x / S * 8, y / S * 8, 3, 8);
      const k = 0.8 + f * 0.5 + ((x ^ y) & 2 ? 0.06 : 0);
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  curtain(S) {
    const c = cv(S, S), n = makeNoise(161);
    c.getContext('2d').fillStyle = '#4a1418'; c.getContext('2d').fillRect(0, 0, S, S);
    pass(c, (x, y, p) => {
      const fold = Math.sin(x / S * Math.PI * 2 * 6) * 0.5 + 0.5;
      const f = n.fbm(x / S * 10, y / S * 10, 3, 10);
      const k = 0.45 + fold * 0.55 + f * 0.15;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  door(S) {
    // 1m x 2.2m door, drawn on a W x 2W canvas.
    const W = S / 2, H = S;
    const c = cv(W, H), g = c.getContext('2d'), n = makeNoise(171), r = mulberry32(43);
    g.fillStyle = '#4a3324'; g.fillRect(0, 0, W, H);
    const panel = (x, y, w, h) => {
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y, w, h);
      g.fillStyle = '#56402e'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
      g.fillStyle = 'rgba(255,230,190,0.08)'; g.fillRect(x + 3, y + 3, w - 6, 3);
    };
    panel(W * 0.12, H * 0.07, W * 0.76, H * 0.36);
    panel(W * 0.12, H * 0.5, W * 0.76, H * 0.42);
    for (let i = 0; i < 25; i++) { // paint chips
      g.fillStyle = 'rgba(150,130,100,0.35)';
      g.beginPath(); g.ellipse(r() * W, r() * H, r() * W * 0.03 + 1, r() * W * 0.02 + 1, r() * 3, 0, 7); g.fill();
    }
    pass(c, (x, y, p) => {
      const grain = n.noise(x / W * 3, y / H * 40, 40) * 0.6 + n.noise(x / W * 8, y / H * 8, 8) * 0.4;
      const k = 0.68 + grain * 0.45;
      p[0] *= k; p[1] *= k; p[2] *= k;
    });
    return c;
  },
  books(S) { return booksCanvas(S, false); },
  booksGap(S) { return booksCanvas(S, true); },
  boxes(S) {
    const c = cv(S, S), g = c.getContext('2d'), n = makeNoise(181), r = mulberry32(47);
    g.fillStyle = '#121212'; g.fillRect(0, 0, S, S);
    const rows = 3, rh = S / rows;
    for (let row = 0; row < rows; row++) {
      g.fillStyle = '#6d6f70'; g.fillRect(0, row * rh + rh - S * 0.03, S, S * 0.03);
      let x = r() * S * 0.05;
      while (x < S * 0.95) {
        const w = S * (0.15 + r() * 0.2), h = rh * (0.5 + r() * 0.4);
        if (r() < 0.8) {
          const k = 0.7 + r() * 0.4;
          g.fillStyle = r() < 0.2 ? rgb(70 * k, 70 * k, 72 * k) : rgb(128 * k, 96 * k, 60 * k);
          g.fillRect(x, row * rh + rh - S * 0.03 - h, w - 3, h);
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, row * rh + rh - S * 0.03 - h + h * 0.45, w - 3, h * 0.06);
        }
        x += w;
      }
    }
    pass(c, (x, y, p) => { const k = 0.8 + n.fbm(x / S * 8, y / S * 8, 3, 8) * 0.35; p[0] *= k; p[1] *= k; p[2] *= k; });
    return c;
  },
  paper(S) {
    const c = cv(S / 2, S / 2), n = makeNoise(191);
    c.getContext('2d').fillStyle = '#c9c0a6'; c.getContext('2d').fillRect(0, 0, S / 2, S / 2);
    pass(c, (x, y, p) => { const k = 0.85 + n.fbm(x / S * 12, y / S * 12, 3, 6) * 0.2; p[0] *= k; p[1] *= k; p[2] *= k; });
    return c;
  },
};

function booksCanvas(S, gaps) {
  const c = cv(S, S), g = c.getContext('2d'), r = mulberry32(gaps ? 53 : 59), n = makeNoise(gaps ? 201 : 211);
  if (!gaps) { g.fillStyle = '#0b0907'; g.fillRect(0, 0, S, S); }
  const rows = 4, rh = S / rows, board = S * 0.035;
  const cols = [[92, 22, 20], [60, 34, 22], [20, 20, 22], [24, 30, 56], [28, 48, 32], [84, 60, 30], [70, 18, 26], [40, 28, 20]];
  for (let row = 0; row < rows; row++) {
    const y0 = row * rh, base = y0 + rh - board;
    g.fillStyle = '#4a3020'; g.fillRect(0, base, S, board);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, base, S, 2);
    let x = 0;
    while (x < S) {
      if (gaps && r() < 0.13) { x += S * (0.05 + r() * 0.12); continue; }
      const w = S * (0.018 + r() * 0.035), h = (rh - board) * (0.7 + r() * 0.26);
      const col = cols[(r() * cols.length) | 0], k = 0.7 + r() * 0.5;
      g.fillStyle = rgb(col[0] * k, col[1] * k, col[2] * k);
      g.fillRect(x, base - h, w - 1, h);
      g.fillStyle = 'rgba(190,150,70,0.55)';
      g.fillRect(x, base - h + h * 0.08, w - 1, Math.max(1, S / 300));
      g.fillRect(x, base - h * 0.12, w - 1, Math.max(1, S / 300));
      if (r() < 0.5) g.fillRect(x + w * 0.2, base - h * 0.6, (w - 1) * 0.6, Math.max(1, S / 200));
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + w - 2, base - h, 1, h);
      x += w;
    }
    if (gaps) { // the uprights of the shelf
      g.fillStyle = '#4a3020'; g.fillRect(0, y0, S * 0.03, rh); g.fillRect(S * 0.97, y0, S * 0.03, rh);
    }
  }
  pass(c, (x, y, p) => {
    if (p[3] === 0) return;
    const k = 0.8 + n.fbm(x / S * 10, y / S * 10, 3, 10) * 0.3;
    p[0] *= k; p[1] *= k; p[2] *= k;
  });
  return c;
}

export function getTexture(name) {
  if (cache.has(name)) return cache.get(name);
  const gen = generators[name];
  if (!gen) throw new Error('No texture ' + name);
  const s = name === 'mattress' || name === 'paper' ? Math.min(SIZE, 256) : SIZE;
  const t = toTex(gen(s));
  cache.set(name, t);
  return t;
}

// Radial glow used for eye glints, bulbs and pickups.
export function glowTexture() {
  if (cache.has('_glow')) return cache.get('_glow');
  const c = cv(64, 64), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = toTex(c, false);
  cache.set('_glow', t);
  return t;
}

// A texture atlas of small labels (door plates, notices). Returns {texture, uv(i)}.
export function labelAtlas(labels, cellW = 256, cellH = 128, draw) {
  const cols = 4, rows = Math.ceil(labels.length / cols) || 1;
  let H = 1; while (H < rows * cellH) H *= 2;
  const c = cv(cols * cellW, H), g = c.getContext('2d');
  labels.forEach((lab, i) => {
    const x = (i % cols) * cellW, y = Math.floor(i / cols) * cellH;
    g.save(); g.translate(x, y); draw(g, lab, cellW, cellH, i); g.restore();
  });
  const t = toTex(c, false);
  t.generateMipmaps = true;
  return {
    texture: t,
    uv(i) {
      const x = (i % cols) * cellW, y = Math.floor(i / cols) * cellH;
      return [x / c.width, 1 - (y + cellH) / c.height, (x + cellW) / c.width, 1 - y / c.height];
    },
  };
}

export function clearTextureCache() {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
