// Shared materials. Created on demand and reused between levels so shaders compile once.
import * as THREE from 'three';
import { getTexture, glowTexture } from './textures.js';
import { makeNoise } from './util.js';

const mats = {};
export const shared = {
  time: { value: 0 },
  flash: { value: 0 },
  winBright: { value: 1 },
};

function lambert(tex, opts = {}) {
  const { bump, bumpScale, ...rest } = opts;
  const t = tex ? getTexture(tex) : null;
  const m = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, ...rest });
  if (t && bump !== false) { m.bumpMap = t; m.bumpScale = bumpScale || 1.2; }
  return m;
}

function waterNormalTex() {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S), n = makeNoise(77);
  const h = (x, y) => n.fbm(x / S * 4, y / S * 4, 4, 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1);
    const i = (y * S + x) * 4;
    img.data[i] = 128 + dx * 600; img.data[i + 1] = 128 + dy * 600; img.data[i + 2] = 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function moonTex() {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(S * 0.2, 0, S * 0.6, S);
  g.fillStyle = 'rgba(0,0,0,1)';
  g.fillRect(S * 0.48, 0, S * 0.04, S);
  g.fillRect(S * 0.2, S * 0.4, S * 0.6, S * 0.03);
  const t = new THREE.CanvasTexture(c);
  return t;
}

const windowShader = {
  uniforms: { uTime: shared.time, uFlash: shared.flash, uBright: shared.winBright },
  vertexShader: `varying vec2 vUv; varying vec3 vWorld;
    void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uTime; uniform float uFlash; uniform float uBright; varying vec2 vUv; varying vec3 vWorld;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      vec3 sky = mix(vec3(0.030,0.040,0.060), vec3(0.010,0.013,0.022), uv.y);
      float r = 0.0;
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        vec2 g = uv * vec2(11.0 + fi * 7.0, 2.0 + fi);
        vec2 id = floor(g);
        float sp = 0.5 + h(vec2(id.x, fi)) * 1.3;
        float y = fract(g.y + uTime * sp + h(vec2(id.x * 1.7, fi)) * 10.0);
        float x = fract(g.x);
        r += smoothstep(0.07, 0.0, abs(x - 0.5)) * smoothstep(0.0, 0.25, y) * smoothstep(1.0, 0.7, y) * 0.5;
      }
      vec2 dg = uv * vec2(36.0, 54.0); vec2 did = floor(dg);
      float d = step(0.9, h(did)) * smoothstep(0.45, 0.1, length(fract(dg) - 0.5));
      vec3 col = sky + vec3(0.07, 0.08, 0.11) * r + vec3(0.05, 0.06, 0.08) * d;
      col += vec3(0.75, 0.8, 0.95) * uFlash * (0.7 + 0.3 * r);
      float fx = min(abs(uv.x - 0.5), min(uv.x, 1.0 - uv.x));
      float fy = min(abs(uv.y - 0.6), min(uv.y, 1.0 - uv.y));
      float frame = 1.0 - step(0.03, min(fx, fy));
      col = mix(col, vec3(0.012, 0.01, 0.008), frame);
      float dist = length(vWorld - cameraPosition);
      col *= uBright / (1.0 + dist * 0.06);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function mat(key) {
  if (mats[key]) return mats[key];
  let m;
  switch (key) {
    case 'wall_stone': m = lambert('stone', { bumpScale: 2 }); break;
    case 'wall_plaster': m = lambert('plaster'); break;
    case 'wall_kitchenTile': m = lambert('kitchenTile', { bumpScale: 1.5 }); break;
    case 'wall_concreteWall': m = lambert('concreteWall'); break;
    case 'floor_tilePattern': m = lambert('tilePattern', { bumpScale: 0.6 }); break;
    case 'floor_wood': m = lambert('wood', { bumpScale: 1.4 }); break;
    case 'floor_stoneFloor': m = lambert('stoneFloor', { bumpScale: 1.4 }); break;
    case 'floor_kitchenFloor': m = lambert('kitchenFloor', { bumpScale: 0.8 }); break;
    case 'floor_concrete': m = lambert('concrete'); break;
    case 'ceil': m = lambert('ceiling', { bump: false }); break;
    case 'furn': m = lambert('furn'); break;
    case 'metal': m = lambert('metal', { bumpScale: 0.5 }); break;
    case 'iron': m = lambert('metal', { color: 0x2a2a2c, bump: false }); break;
    case 'blanket': m = lambert('blanket', { bumpScale: 2 }); break;
    case 'mattress': m = lambert('mattress', { bump: false }); break;
    case 'linen': m = lambert('linen', { bump: false }); break;
    case 'coat': m = lambert('coat', { bump: false, color: 0x3a3a40 }); break;
    case 'curtain': m = lambert('curtain', { bump: false, side: THREE.DoubleSide }); break;
    case 'door': m = lambert('door', { bumpScale: 1.5 }); break;
    case 'paper': m = lambert('paper', { bump: false }); break;
    case 'books': m = lambert('books', { bumpScale: 1.5 }); break;
    case 'booksGap': m = lambert('booksGap', { bumpScale: 1.5, alphaTest: 0.5, side: THREE.DoubleSide }); break;
    case 'boxes': m = lambert('boxes', { bumpScale: 1 }); break;
    case 'dark': m = new THREE.MeshLambertMaterial({ color: 0x0c0c0e, vertexColors: true }); break;
    case 'black': m = new THREE.MeshBasicMaterial({ color: 0x000000 }); break;
    case 'skin': m = new THREE.MeshLambertMaterial({ color: 0x8f8377, vertexColors: true }); break;
    case 'hair': m = new THREE.MeshLambertMaterial({ color: 0x1a1512, vertexColors: true }); break;
    case 'shirt': m = new THREE.MeshLambertMaterial({ color: 0xb8b4aa, vertexColors: true }); break;
    case 'bulb': m = new THREE.MeshBasicMaterial({ color: 0xffd9a0, vertexColors: true, fog: true }); break;
    case 'bulbOff': m = new THREE.MeshLambertMaterial({ color: 0x8a8070, vertexColors: true }); break;
    case 'paroches': m = new THREE.MeshLambertMaterial({ color: 0x1c2240, vertexColors: true }); break;
    case 'green': m = new THREE.MeshLambertMaterial({ color: 0x3d5a40, vertexColors: true, map: getTexture('metal') }); break;
    case 'window': m = new THREE.ShaderMaterial(windowShader); break;
    case 'moon':
      m = new THREE.MeshBasicMaterial({ map: moonTex(), color: 0x2a3550, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, vertexColors: true, side: THREE.DoubleSide });
      break;
    case 'water': {
      const nt = waterNormalTex();
      nt.repeat.set(0.5, 0.5);
      m = new THREE.MeshPhongMaterial({ color: 0x0d1012, specular: 0x8a9096, shininess: 70, transparent: true, opacity: 0.82, normalMap: nt, normalScale: new THREE.Vector2(0.6, 0.6), depthWrite: false });
      break;
    }
    case 'glow':
      m = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xd8dce0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
      break;
    default:
      throw new Error('Unknown material ' + key);
  }
  mats[key] = m;
  return m;
}

// Proxy so buckets can look materials up by key lazily.
export const materials = new Proxy({}, { get: (_, k) => (typeof k === 'string' ? mat(k) : undefined) });
