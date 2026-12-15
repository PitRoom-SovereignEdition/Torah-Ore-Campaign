// World effects: pickups and throwables, lamps (3 real lights shared between many bulbs),
// lightning, dust in the beam, water ripples, sleeping bochurim and the building getting stranger.
import * as THREE from 'three';
import { mat } from './materials.js';
import { glowTexture } from './textures.js';
import { F } from './flags.js';
import { clamp, lerp, rand, pick, chance } from './util.js';

const colorAttr = (g, c = 1) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(c), 3)); return g; };
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _gf = new THREE.Vector3();

// Items that can be thrown: cups, shoes and negel vasser cups. Never seforim.
export const THROWABLE = { cup: 'a plastic cup', shoe: 'a shoe', negel: 'a negel vasser cup' };
const HIT_SOUND = { cup: 'cupHit', shoe: 'shoeHit', negel: 'metalCup' };

function itemMesh(kind) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(colorAttr(geo), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  switch (kind) {
    case 'cup': add(new THREE.CylinderGeometry(0.04, 0.03, 0.1, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xd8d4c8, side: THREE.DoubleSide, vertexColors: true }), 0, 0.05); break;
    case 'negel': {
      const m = mat('metal');
      add(new THREE.CylinderGeometry(0.055, 0.045, 0.12, 12), m, 0, 0.06);
      add(new THREE.TorusGeometry(0.03, 0.007, 5, 10, Math.PI), m, 0.06, 0.07, 0, 0, 0, -Math.PI / 2);
      add(new THREE.TorusGeometry(0.03, 0.007, 5, 10, Math.PI), m, -0.06, 0.07, 0, 0, 0, Math.PI / 2);
      break;
    }
    case 'shoe': {
      const m = mat('dark');
      add(new THREE.BoxGeometry(0.1, 0.06, 0.27), m, 0, 0.03);
      add(new THREE.BoxGeometry(0.09, 0.06, 0.12), m, 0, 0.08, -0.06);
      break;
    }
    case 'shoes':
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(0.1, 0.06, 0.27), mat('dark'), s * 0.07, 0.03, 0, 0, s * 0.1);
        add(new THREE.BoxGeometry(0.09, 0.06, 0.12), mat('dark'), s * 0.07, 0.08, -0.06, 0, s * 0.1);
      }
      break;
    case 'charger':
      add(new THREE.BoxGeometry(0.07, 0.025, 0.13), new THREE.MeshLambertMaterial({ color: 0x2a2c30, vertexColors: true }), 0, 0.013);
      add(new THREE.BoxGeometry(0.012, 0.006, 0.012), new THREE.MeshBasicMaterial({ color: 0x40ff70 }), 0.02, 0.028, 0.05);
      break;
    case 'key': case 'gatekey': {
      const m = new THREE.MeshLambertMaterial({ color: kind === 'gatekey' ? 0x6a5a3a : 0xb09050, vertexColors: true });
      add(new THREE.TorusGeometry(0.02, 0.005, 5, 12), m, 0, 0.006, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(0.01, 0.008, kind === 'gatekey' ? 0.11 : 0.06), m, 0, 0.006, kind === 'gatekey' ? 0.075 : 0.05);
      add(new THREE.BoxGeometry(0.02, 0.008, 0.012), m, 0.01, 0.006, kind === 'gatekey' ? 0.12 : 0.07);
      break;
    }
    case 'fuse':
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 10), new THREE.MeshLambertMaterial({ color: 0xd8d0c0, vertexColors: true }), 0, 0.018, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 10), mat('metal'), 0.04, 0.018, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 10), mat('metal'), -0.04, 0.018, 0, 0, 0, Math.PI / 2);
      break;
    case 'fuel':
      add(new THREE.BoxGeometry(0.16, 0.32, 0.3), new THREE.MeshLambertMaterial({ color: 0x7a1d16, vertexColors: true }), 0, 0.16);
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 8), mat('dark'), 0, 0.34, 0.1, 0.5);
      add(new THREE.BoxGeometry(0.03, 0.03, 0.16), mat('dark'), 0, 0.35, -0.05);
      break;
    case 'page': case 'sheet': {
      const pm = mat('paper').clone();
      pm.side = THREE.DoubleSide;
      if (kind === 'page') { pm.emissive = new THREE.Color(0x1b1a14); }
      const geo = new THREE.PlaneGeometry(0.2, 0.27, 3, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) if (kind === 'page' && pos.getX(i) > 0.05) pos.setY(i, pos.getY(i) - 0.03 * Math.sin(pos.getY(i) * 30));
      add(geo, pm, 0, 0.004, 0, -Math.PI / 2, 0, kind === 'page' ? 0.4 : 0);
      break;
    }
    case 'book':
      add(new THREE.BoxGeometry(0.32, 0.03, 0.24), new THREE.MeshLambertMaterial({ color: 0x3a1c16, vertexColors: true }), 0, 0.015);
      add(new THREE.BoxGeometry(0.3, 0.012, 0.22), mat('paper'), 0, 0.034);
      break;
    default:
      add(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat('furn'), 0, 0.05);
  }
  return g;
}

export class FX {
  constructor(game) {
    this.game = game;
    this.lightning = 0;
    this.items = [];
    this.thrown = [];
    this.lampList = [];
    this.group = new THREE.Group();
    game.scene.add(this.group);
    // ripples
    this.ripples = [];
    const rg = new THREE.RingGeometry(0.85, 1, 24);
    rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0x8ea0ae, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      this.group.add(m);
      this.ripples.push({ m, t: 1 });
    }
    // dust motes that only show up in the beam
    const N = 260;
    const pg = new THREE.BufferGeometry();
    const pp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pp[i * 3] = rand(-4, 4); pp[i * 3 + 1] = rand(0, 3); pp[i * 3 + 2] = rand(-4, 4); }
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.dustMat = new THREE.PointsMaterial({ size: 0.014, color: 0xcfc6b0, map: glowTexture(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true, fog: true, blending: THREE.AdditiveBlending });
    this.dust = new THREE.Points(pg, this.dustMat);
    this.dust.frustumCulled = false;
    game.scene.add(this.dust);
    this.glowMat = mat('glow');
  }

  clear() {
    for (const it of this.items) { if (it.mesh.parent) it.mesh.parent.remove(it.mesh); if (it.glintSprite) this.group.remove(it.glintSprite); }
    for (const t of this.thrown) if (t.mesh.parent) t.mesh.parent.remove(t.mesh);
    for (const l of this.lampList) { if (l.sprite) this.group.remove(l.sprite); if (l.bulb) this.group.remove(l.bulb); }
    this.items = []; this.thrown = []; this.lampList = [];
    this.lightning = 0;
    this.strikes = null;
  }

  levelStart(def) {
    this.def = def;
    this.nextStrike = def.lightning ? rand(def.lightning[0] * 0.4, def.lightning[1] * 0.6) : 1e9;
    this.lightning = 0;
    for (const l of def.lamps ? def.lamps(this.game.world) : []) this.addLamp(l);
    const w = this.game.world;
    // one random sleeper in level 1 is not a bochur
    this.sleepers = w.sleepers || [];
  }

  // ---------------- lamps
  addLamp(l) {
    const lamp = { x: l.x, y: l.y || 2.6, z: l.z, color: new THREE.Color(l.color || 0xffc98a), int: l.int || 3, range: l.range || 9, on: l.on !== false ? 1 : 0, level: l.on !== false ? 1 : 0, flick: l.flicker || 0, ft: 0, fv: 1, id: l.id, group: l.group };
    const sp = new THREE.Sprite(this.glowMat.clone());
    sp.material.color.copy(lamp.color);
    sp.scale.setScalar(l.glow || 0.7);
    sp.position.set(lamp.x, lamp.y, lamp.z);
    this.group.add(sp);
    lamp.sprite = sp;
    if (!l.noBulb) {
      const bulb = new THREE.Mesh(colorAttr(new THREE.SphereGeometry(0.06, 8, 6)), mat('bulb').clone());
      bulb.position.set(lamp.x, lamp.y, lamp.z);
      const cord = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4)), mat('dark'));
      cord.position.y = 0.33;
      bulb.add(cord);
      this.group.add(bulb);
      lamp.bulb = bulb;
    }
    this.lampList.push(lamp);
    return lamp;
  }
  setLamp(lamp, on, pop) {
    lamp.on = on ? 1 : 0;
    if (pop && !on && this.game.audio.ready) this.game.audio.play('bulbPop', { pos: [lamp.x, lamp.y, lamp.z], vol: 0.8 });
  }
  lampsWhere(fn) { return this.lampList.filter(fn); }
  // brightness of lamp light at a point (0..)
  litAt(x, z) {
    let s = 0;
    for (const l of this.lampList) {
      if (l.level < 0.3) continue;
      const d = Math.hypot(l.x - x, l.z - z);
      if (d > l.range * 0.55) continue;
      if (!this.game.world.los(l.x, l.z, x, z)) continue;
      s += l.level * (1 - d / (l.range * 0.55));
    }
    return s;
  }

  updateLamps(dt) {
    const g = this.game, p = g.player.pos;
    for (const l of this.lampList) {
      // flicker
      let f = 1;
      if (l.flick > 0) {
        l.ft -= dt;
        if (l.ft <= 0) { l.fv = chance(l.flick) ? rand(0, 0.35) : rand(0.85, 1); l.ft = l.fv < 0.5 ? rand(0.04, 0.2) : rand(0.08, 1.2); if (l.fv < 0.5 && g.audio.ready && chance(0.3)) g.audio.play('tick', { pos: [l.x, l.y, l.z], vol: 0.25 }); }
        f = l.fv;
      }
      l.level = lerp(l.level, l.on * f, clamp(dt * (l.on ? 18 : 30), 0, 1));
      const v = l.level;
      l.sprite.material.opacity = v * 0.85;
      l.sprite.visible = v > 0.02;
      if (l.bulb) l.bulb.material.color.setRGB(0.25 + v * 0.75, 0.22 + v * 0.63, 0.18 + v * 0.45);
    }
    // the three nearest lit lamps get the real lights
    const cand = this.lampList.filter((l) => l.level > 0.02).map((l) => ({ l, d: Math.hypot(l.x - p.x, l.z - p.z) })).filter((c) => c.d < 16).sort((a, b) => a.d - b.d).slice(0, 3);
    for (let i = 0; i < 3; i++) {
      const light = g.lamps[i];
      const c = cand[i];
      if (!c) { light.intensity = lerp(light.intensity, 0, clamp(dt * 8, 0, 1)); continue; }
      const l = c.l;
      if (light.userData.lamp !== l) { light.userData.lamp = l; light.intensity = 0; }
      light.position.set(l.x, l.y - 0.08, l.z);
      light.color.copy(l.color);
      light.distance = l.range;
      const fade = clamp((16 - c.d) / 4, 0, 1);
      light.intensity = l.int * l.level * fade * (0.85 + 0.15 * g.settings.bright);
    }
  }

  // ---------------- lightning
  strike(opts = {}) {
    if (this.strikes) return;
    const seq = [[0.9, 0.06], [0.15, 0.07], [1, 0.1], [0.55, 0.08], [0.8, 0.05], [0, 0.4]];
    this.strikes = { seq, i: 0, t: 0, onPeak: opts.onPeak, peaked: false, dim: opts.dim || 1 };
    const g = this.game;
    if (g.audio.ready) g.audio.play('thunder', { vol: (opts.thunderVol || 0.75) * (g.level && g.level.indoorThunder ? 0.7 : 1), delay: opts.thunderDelay !== undefined ? opts.thunderDelay : rand(0.5, 2.2), bus: 'amb' });
  }
  updateLightning(dt) {
    const g = this.game;
    if (g.state === 'play' && this.def && this.def.lightning) {
      this.nextStrike -= dt;
      if (this.nextStrike <= 0) { this.nextStrike = rand(this.def.lightning[0], this.def.lightning[1]); if (!g.director.busy) this.strike(); }
    }
    const s = this.strikes;
    if (!s) { this.lightning = Math.max(0, this.lightning - dt * 4); return; }
    s.t += dt;
    const [v, d] = s.seq[s.i];
    this.lightning = lerp(this.lightning, v * s.dim, clamp(dt * 40, 0, 1));
    if (!s.peaked && v >= 1) { s.peaked = true; if (s.onPeak) s.onPeak(); }
    if (s.t >= d) { s.t = 0; s.i++; if (s.i >= s.seq.length) this.strikes = null; }
  }

  // ---------------- pickups
  addPickup(spec) {
    const g = this.game, w = g.world;
    const mesh = spec.mesh || itemMesh(spec.kind);
    mesh.position.set(spec.x, spec.y || 0.01, spec.z);
    mesh.rotation.y = spec.ry !== undefined ? spec.ry : rand(0, 6.28);
    this.group.add(mesh);
    const it = { ...spec, mesh, taken: false };
    const inter = {
      id: 'item' + this.items.length, kind: 'item', item: it,
      pos: new THREE.Vector3(spec.x, (spec.y || 0) + 0.1, spec.z), radius: spec.radius || 0.45, hold: 0,
      label: (gg) => (it.taken ? null : typeof spec.label === 'function' ? spec.label(gg, it) : spec.label || 'Pick up'),
      use: (gg) => this.take(it),
      onHoldTick: spec.onHoldTick,
      enabled: spec.enabled,
    };
    // hold time may depend on the situation (the attendance book only needs holding when you can write in it)
    if (typeof spec.hold === 'function') Object.defineProperty(inter, 'hold', { get: () => spec.hold(g, it) });
    else inter.hold = spec.hold || 0;
    it.inter = w.addInteractable(inter);
    // the things you need catch the light
    if (spec.glint) {
      const sp = new THREE.Sprite(this.glowMat.clone());
      sp.material.color.setHex(0xfff2d0);
      sp.material.opacity = 0;
      sp.scale.setScalar(0.16);
      sp.position.set(spec.x, (spec.y || 0.01) + 0.08, spec.z);
      this.group.add(sp);
      it.glintSprite = sp;
      it.glintPhase = rand(0, 6.28);
    }
    this.items.push(it);
    return it;
  }
  removePickup(it) {
    it.taken = true;
    if (it.glintSprite) { this.group.remove(it.glintSprite); it.glintSprite = null; }
    if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
    this.game.world.removeInteractable(it.inter);
  }
  take(it) {
    const g = this.game, p = g.player;
    if (it.taken) return;
    if (it.onUse && it.onUse(g, it) === false) return;
    if (THROWABLE[it.kind]) {
      if (p.item) { this.dropAt(p.item, p.pos.x, p.pos.z); }
      p.item = it.kind;
      this.removePickup(it);
      g.audio.play('pickup', { vol: 0.4 });
      if (!g.flags.throwTip) { g.flags.throwTip = true; g.ui.say(g.input.touch ? 'Tap THROW to throw it. The noise draws him away.' : 'Left click or G to throw it. The noise draws him away.', 5); }
      else g.ui.say('You pick up ' + THROWABLE[it.kind] + '.', 2);
      return;
    }
    if (it.keep) return; // readable things stay where they are
    this.removePickup(it);
    if (it.onTake) it.onTake(g, it);
  }
  dropAt(kind, x, z) {
    const w = this.game.world;
    const c = w.nearestWalkable(x, z, 2);
    if (!c) return;
    this.addPickup({ kind, x: c.x + 0.5 + rand(-0.2, 0.2), z: c.z + 0.5 + rand(-0.2, 0.2), label: 'Pick up ' + THROWABLE[kind] });
  }

  // ---------------- throwing
  throwItem() {
    const g = this.game, p = g.player, cam = g.camera;
    const kind = p.item;
    if (!kind) return;
    p.item = null;
    const mesh = itemMesh(kind);
    cam.getWorldPosition(_v);
    cam.getWorldDirection(_d);
    mesh.position.copy(_v).addScaledVector(_d, 0.35);
    mesh.position.y -= 0.1;
    this.group.add(mesh);
    const sp = 8.5;
    this.thrown.push({ kind, mesh, vx: _d.x * sp, vy: _d.y * sp + 2.2, vz: _d.z * sp, spin: rand(6, 12), hit: false, rest: 0, t: 0 });
    g.audio.play('cloth', { vol: 0.25 });
  }
  updateThrown(dt) {
    const g = this.game, w = g.world;
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const t = this.thrown[i];
      t.t += dt;
      const m = t.mesh.position;
      const steps = 3;
      for (let s = 0; s < steps; s++) {
        const h = dt / steps;
        t.vy -= 9.8 * h;
        const nx = m.x + t.vx * h, nz = m.z + t.vz * h, ny = m.y + t.vy * h;
        const solidAt = (x, z, y) => {
          const cx = Math.floor(x), cz = Math.floor(z);
          const f = w.fl(cx, cz);
          if (!(f & F.SOLID)) return false;
          if ((f & F.LOW) && y > 0.95) return false;
          if (f & (F.WALL | F.VOID | F.TALL | F.DOOR)) return true;
          return w.pointSolid(x, z) && y < 0.9;
        };
        let bounced = false;
        if (solidAt(nx, m.z, m.y)) { t.vx *= -0.35; bounced = true; } else m.x = nx;
        if (solidAt(m.x, nz, m.y)) { t.vz *= -0.35; bounced = true; } else m.z = nz;
        const ceil = w.zone(Math.floor(m.x), Math.floor(m.z)).ceil;
        if (ny > ceil - 0.1) { t.vy = -Math.abs(t.vy) * 0.3; bounced = true; }
        else if (ny < 0.02) {
          m.y = 0.02;
          if (Math.abs(t.vy) > 1.2) bounced = true;
          t.vy = Math.abs(t.vy) * 0.3; t.vx *= 0.6; t.vz *= 0.6;
          if (Math.abs(t.vy) < 0.4) t.vy = 0;
        } else m.y = ny;
        if (bounced) this.impact(t);
      }
      t.mesh.rotation.x += t.spin * dt * (t.vy !== 0 ? 1 : 0);
      t.mesh.rotation.z += t.spin * 0.5 * dt * (t.vy !== 0 ? 1 : 0);
      const speed = Math.hypot(t.vx, t.vy, t.vz);
      if ((m.y <= 0.03 && speed < 0.3) || t.t > 6) {
        t.rest += dt;
        if (t.rest > 0.2 || t.t > 6) {
          this.group.remove(t.mesh);
          this.thrown.splice(i, 1);
          if (!t.hit) this.impact(t);
          this.dropAt(t.kind, m.x, m.z);
        }
      }
    }
  }
  impact(t) {
    const g = this.game, m = t.mesh.position;
    const first = !t.hit;
    t.hit = true;
    g.audio.play(HIT_SOUND[t.kind] || 'cupHit', { pos: [m.x, m.y, m.z], vol: first ? 1 : 0.4 });
    const f = g.world.fl(Math.floor(m.x), Math.floor(m.z));
    if (f & F.WATER) { g.audio.play('step_water', { pos: [m.x, 0.05, m.z], vol: 0.8 }); this.ripple(m.x, m.z); }
    if (first) {
      g.noise(m.x, m.z, t.kind === 'negel' ? 14 : 11, 'distract');
      if (!g.flags.firstThrow) { g.flags.firstThrow = true; g.ui.say('The noise carries down the hall.', 2.5); }
    }
  }

  // ---------------- ripples
  ripple(x, z) {
    const r = this.ripples.find((q) => q.t >= 1) || this.ripples[0];
    r.t = 0; r.m.visible = true;
    r.m.position.set(x + rand(-0.1, 0.1), 0.045, z + rand(-0.1, 0.1));
  }
  updateRipples(dt) {
    for (const r of this.ripples) {
      if (r.t >= 1) continue;
      r.t = Math.min(1, r.t + dt / 1.3);
      const s = 0.1 + r.t * 0.8;
      r.m.scale.set(s, 1, s);
      r.m.material.opacity = (1 - r.t) * 0.35;
      if (r.t >= 1) r.m.visible = false;
    }
  }

  // ---------------- sleepers
  sleeperNoise(x, z, r, type) {
    if (!this.sleepers || !this.sleepers.length) return;
    const g = this.game;
    for (const s of this.sleepers) {
      if (s.fake || s.state === 'gone' || s.state === 'wake') continue;
      const d = Math.hypot(s.x - x, s.z - z);
      const rr = r * 0.6;
      if (d > rr) continue;
      if (!g.world.los(s.x, s.z, x, z) && d > 2) continue;
      const w = type === 'step' || type === 'hide' ? 0.3 : type === 'door' ? 0.55 : 0.8;
      s.disturb += (1 - d / rr) * w;
    }
  }
  updateSleepers(dt) {
    const g = this.game, p = g.player;
    for (const s of this.sleepers || []) {
      if (s.state === 'gone') continue;
      s.phase += dt * (s.state === 'wake' ? 3 : 1.1);
      const br = Math.sin(s.phase) * 0.012;
      if (s.state !== 'sit') s.lump.scale.y = (s.fake ? 0.2 : 0.16) + br;
      if (s.fake) continue;
      // phone light in the face disturbs them
      if (g.phone.lightOn) {
        const d = Math.hypot(s.headPos.x - p.pos.x, s.headPos.z - p.pos.z);
        if (d < 3.2) {
          _v.set(s.headPos.x - g.camera.position.x, s.headPos.y - g.camera.position.y, s.headPos.z - g.camera.position.z).normalize();
          g.camera.getWorldDirection(_d);
          if (_v.dot(_d) > 0.9) s.disturb += dt * 0.35;
        }
      }
      s.disturb = Math.max(0, s.disturb - dt * 0.07);
      if (s.state === 'sleep' && s.disturb > 0.55) {
        s.state = 'stir'; s.stirT = 0;
        g.audio.play('sleeper', { pos: [s.headPos.x, 0.7, s.headPos.z], vol: 0.6 });
        if (!g.flags.stirTip) { g.flags.stirTip = true; g.ui.say('A bochur stirs in his sleep. Quieter.', 3); }
      }
      if (s.state === 'stir') {
        s.stirT += dt;
        s.head.rotation.y = Math.sin(s.stirT * 2) * 0.3;
        s.lump.rotation.z = Math.sin(s.stirT * 1.5) * 0.08;
        if (s.disturb > 1.05) {
          s.state = 'wake'; s.wakeT = 0;
          g.audio.play('shout', { pos: [s.headPos.x, 0.9, s.headPos.z], vol: 1 });
          g.ui.say(pick(['"Who\'s there?!"', '"Hey! Turn that off!"', '"What... who is that?"']), 3);
          g.noise(s.x, s.z, 18, 'shout');
          g.addShake(0.1);
        } else if (s.disturb < 0.25) { s.state = 'sleep'; s.head.rotation.y = 0; s.lump.rotation.z = 0; }
      }
      if (s.state === 'wake') {
        s.wakeT += dt;
        const k = clamp(s.wakeT / 0.5, 0, 1) * (s.wakeT > 6 ? clamp(1 - (s.wakeT - 6) / 1.5, 0, 1) : 1);
        s.head.position.y = 0.74 + k * 0.28;
        s.lump.rotation.x = -k * 0.3 * s.headSign;
        if (s.wakeT > 7.5) { s.state = 'sleep'; s.disturb = 0; s.head.position.y = 0.74; s.lump.rotation.x = 0; }
      }
    }
  }

  // ---------------- strangeness after write-ups
  onStrange(n) {
    const g = this.game, w = g.world;
    // doors that were shut now stand open, open ones are shut
    for (const d of w.doors) {
      if (d.locked || d.style === 'gate' || g.isBlockingDoor(d)) continue;
      if (chance(0.5)) w.setDoor(d, d.target < 0.5, { silent: true, speed: 9 });
    }
    // the sleepers all face the same way now
    for (const s of this.sleepers || []) if (!s.fake) { s.head.rotation.y = n > 1 ? Math.PI : 0.9; }
    // the clock on your phone has gone backwards
    g.clockMin -= 9 + n * 4;
    if (g.level.onStrange) g.level.onStrange(g, n);
    if (g.audio.ready) g.audio.play('swell', { vol: 0.5 });
  }

  // ---------------- per frame
  updateGlints(dt) {
    const g = this.game, cam = g.camera;
    const on = g.phone.lightOn;
    _gf.set(0, 0, -1).applyQuaternion(cam.quaternion);
    for (const it of this.items) {
      const sp = it.glintSprite;
      if (!sp) continue;
      const dx = sp.position.x - cam.position.x, dy = sp.position.y - cam.position.y, dz = sp.position.z - cam.position.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      let k = 0;
      if (on && d < 9) {
        const c = (dx * _gf.x + dy * _gf.y + dz * _gf.z) / d;
        k = clamp((c - 0.9) / 0.08, 0, 1) * clamp((9 - d) / 3, 0, 1);
      }
      it.glintPhase += dt * 2.2;
      const tw = 0.55 + 0.45 * Math.sin(it.glintPhase * 2.7) * Math.sin(it.glintPhase * 1.3);
      sp.material.opacity = lerp(sp.material.opacity, k * tw * 0.9 + 0.05 * (0.5 + 0.5 * Math.sin(it.glintPhase)), clamp(dt * 8, 0, 1));
      sp.material.rotation = it.glintPhase * 0.3;
    }
  }
  update(dt) {
    const g = this.game;
    this.updateLightning(dt);
    this.updateLamps(dt);
    this.updateThrown(dt);
    this.updateRipples(dt);
    this.updateSleepers(dt);
    for (const it of this.items) if (it.spin && !it.taken) it.mesh.rotation.y += dt * it.spin;
    this.updateGlints(dt);
    // dust drifts around the camera; a mote only shows while it is inside the phone's beam
    const cam = g.camera;
    _gf.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const pos = this.dust.geometry.attributes.position, col = this.dust.geometry.attributes.color;
    const arr = pos.array, ca = col.array;
    const on = g.phone.lightOn ? 1 : 0;
    this.dustK = lerp(this.dustK || 0, on, clamp(dt * 5, 0, 1));
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= dt * 0.03;
      arr[i] += Math.sin(g.time * 0.3 + i) * dt * 0.02;
      if (arr[i + 1] < 0) arr[i + 1] = 3;
      // keep motes inside an 8 m box around the camera
      let dx = arr[i] - cx, dz = arr[i + 2] - cz;
      if (dx > 4) arr[i] -= 8; else if (dx < -4) arr[i] += 8;
      if (dz > 4) arr[i + 2] -= 8; else if (dz < -4) arr[i + 2] += 8;
      dx = arr[i] - cx; dz = arr[i + 2] - cz;
      const dy = arr[i + 1] - cy;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const c = (dx * _gf.x + dy * _gf.y + dz * _gf.z) / d;
      const k = this.dustK > 0.01 && d > 0.25 && d < 4.5 ? clamp((c - 0.9) / 0.06, 0, 1) * (1 - d / 4.5) * this.dustK * 0.8 : 0;
      ca[i] = ca[i + 1] = ca[i + 2] = k;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}

export { itemMesh };
