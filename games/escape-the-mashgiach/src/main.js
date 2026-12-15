// Escape the Mashgiach: game bootstrap, main loop and level flow.
import * as THREE from 'three';
import { configureTextures, clearTextureCache } from './textures.js';
import { shared, mat } from './materials.js';
import { World } from './world.js';
import { F } from './flags.js';
import { Player } from './player.js';
import { Phone } from './phone.js';
import { Post } from './post.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Enemy } from './enemy.js';
import { Director } from './scares.js';
import { LEVELS, PAGES } from './levels.js';
import { Store, CODES } from './save.js';
import { FX } from './fx.js';
import { Endings } from './endings.js';
import { Menus } from './menus.js';
import { clamp, lerp, rand, Sequencer, IS_TOUCH, mulberry32, smoothstep } from './util.js';

export const DIFFS = [
  { name: 'Easy', chase: 0.9, walk: 0.9, sight: 0.8, hear: 0.75, drain: 0.7, breath: 9.5, stamina: 8.5, checkP: 0.55, scareGap: 20 },
  { name: 'Normal', chase: 1, walk: 1, sight: 1, hear: 1, drain: 1, breath: 7.5, stamina: 6.5, checkP: 1, scareGap: 0 },
  { name: 'Hard', chase: 1.07, walk: 1.12, sight: 1.2, hear: 1.25, drain: 1.3, breath: 6, stamina: 5.5, checkP: 1.35, scareGap: -5 },
];

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _up = new THREE.Vector3();

class Game {
  constructor() {
    this.store = new Store();
    this.settings = this.store.settings;
    this.state = 'boot';
    this.seq = new Sequencer();
    this.time = 0;
    this.flags = {};
    this.shake = new THREE.Vector3();
    this.shakeAmp = 0;
    this.hideUsage = { bed: 0, closet: 0, curtain: 0, table: 0 };
    this.writeups = 0;
    this.dynScale = 1;
    this.frameTimes = [];
    this.invincible = false;
  }

  get diff() { return DIFFS[this.settings.diff] || DIFFS[1]; }
  playerName() { return (this.settings.name || 'Ari').trim() || 'Ari'; }
  pagesFound() { return this.store.data.pages.length; }
  hasShoes() { return this.level && this.level.id === 1 ? !!this.L.shoes : true; }
  clockString() {
    const m = Math.max(0, Math.floor(this.clockMin || 0));
    const h = Math.floor(m / 60) % 24, mm = m % 60;
    return (h % 12 || 12) + ':' + String(mm).padStart(2, '0');
  }
  dateString() { return 'Thursday, January 12'; }

  // ---------------- boot
  async boot() {
    const app = document.getElementById('app');
    const q = this.quality();
    configureTextures(q.tex, q.aniso);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    } catch (e) {
      document.getElementById('loading').textContent = 'This browser cannot run WebGL. Try a recent Chrome, Edge, Firefox or Safari.';
      throw e;
    }
    this.renderer = renderer;
    renderer.setClearColor(0x000000, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    app.appendChild(renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x040506, 0.08);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.03, 80);
    this.scene.add(this.camera);
    this.hemi = new THREE.HemisphereLight(0x50607e, 0x16130f, 0.3);
    this.scene.add(this.hemi);
    this.lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffc98a, 0, 12, 2); this.scene.add(l); return l; });
    this.post = new Post(renderer);
    this.audio = new Audio();
    this.input = new Input(this, renderer.domElement);
    this.ui = new UI(this);
    this.player = new Player(this);
    this.phone = new Phone(this, this.camera);
    this.phone.setShadowSize(q.shadow);
    this.fx = new FX(this);
    this.enemy = new Enemy(this);
    this.director = new Director(this);
    this.endings = new Endings(this);
    this.menus = new Menus(this);
    this.applySettings();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.clockMin = 67;
    // warm up shaders with the first level so the first chapter starts without hitches
    this.startLevel(1, { menu: true, bare: true });
    this.state = 'menu';
    this.menus.start();
    this.last = performance.now();
    renderer.setAnimationLoop((t) => this.frame(t));
    window.addEventListener('beforeunload', (e) => { if (this.state === 'play') { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
  }

  quality() {
    let q = this.settings.quality;
    if (q === 'auto') q = IS_TOUCH ? 'low' : 'medium';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (q === 'low') return { name: q, scale: Math.min(dpr, 1) * 0.8, min: 0.5, max: Math.min(dpr, 1), shadow: 512, tex: 256, aniso: 2 };
    if (q === 'high') return { name: q, scale: Math.min(dpr, 1.5), min: 0.75, max: Math.min(dpr, 2), shadow: 1024, tex: 512, aniso: 8 };
    return { name: q, scale: Math.min(dpr, 1), min: 0.6, max: Math.min(dpr, 1.5), shadow: 1024, tex: 512, aniso: 4 };
  }

  applySettings() {
    const s = this.settings;
    this.audio.setVolume(s.volume);
    this.q = this.quality();
    this.dynScale = this.q.scale;
    if (this.phone) this.phone.setShadowSize(this.q.shadow);
    this.resize();
  }

  resize() {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.dynScale);
    this.renderer.setSize(w, h, false);
    this.post.setSize(w, h, this.dynScale);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.2 ? 80 : 72;
    this.camera.updateProjectionMatrix();
  }

  // ---------------- level flow
  startLevel(n, opts = {}) {
    const def = LEVELS[n - 1];
    if (!def) return;
    this.seq.clear();
    if (this.world) { this.world.dispose(); this.world = null; }
    this.fx.clear();
    this.audio.stopAllLoops();
    this.level = def;
    this.levelNum = n;
    this.rng = mulberry32((Math.random() * 1e9) | 0);
    this.L = { t: 0 };
    this.flags = {};
    if (!opts.keepWriteups) this.writeups = 0;
    this.strange = this.writeups;
    this.world = new World(this, def, this.rng);
    this.scene.add(this.world.group);
    const start = this.world.marker('@') || { x: 1, z: 1 };
    this.player.reset(start.x + 0.5, start.z + 0.5, def.startYaw || 0);
    this.player.eye.set(start.x + 0.5, 1.6, start.z + 0.5);
    const battery = opts.battery !== undefined ? opts.battery : Math.max(this.store.data.battery || 45, def.minBattery || 35);
    this.phone.reset(battery);
    this.phone.messages = [];
    this.clockMin = def.clock;
    this.scene.fog.density = def.fog || 0.08;
    this.scene.fog.color.setHex(def.fogColor || 0x040506);
    this.baseFog = def.fog || 0.08;
    this.ambientOverride = undefined;
    this.scene.background = null;
    this.hemi.color.setHex(0x50607e); this.hemi.groundColor.setHex(0x16130f);
    this.hemi.intensity = 0;
    this.player.camOverride = null;
    for (const l of this.lamps) { l.intensity = 0; l.userData = {}; }
    this.enemy.reset(this.world, def);
    this.director.reset(def);
    this.objectiveText = '';
    this.ui.clearTransient();
    this.fx.levelStart(def);
    if (def.setup && !opts.bare) def.setup(this, this.world, this.L);
    if (opts.menu) { this.enemy.setActive(false); this.ui.hud(false); return; }
    this.audio.setReverb(def.audio.reverb || 1.5);
    this.audio.ambience(def.audio);
    this.ui.title(def.numeral, def.name, def.subtitle);
    this.ui.hud(true);
    this.state = 'play';
    this.input.enabled = true;
    this.fade = 1;
    this.seq.during(2.5, (k) => { this.fade = 1 - k; });
    this.store.data.current = n;
    this.store.save();
  }

  restartLevel() {
    this.ui.clearTransient();
    this.startLevel(this.levelNum, { battery: this.L.startBattery });
  }

  completeLevel() {
    if (this.state !== 'play') return;
    this.state = 'transition';
    this.input.enabled = false;
    const n = this.levelNum;
    this.store.unlock(n + 1);
    this.store.data.battery = Math.ceil(this.phone.battery);
    this.store.save();
    this.ui.toast('Progress saved');
    this.seq.during(1.6, (k) => { this.fade = k; }, () => {
      if (n >= LEVELS.length) return;
      this.startLevel(n + 1);
    });
  }

  setObjective(text, silent) {
    if (this.objectiveText === text) return;
    this.objectiveText = text;
    this.phone.dirty = true;
    if (!silent) this.ui.objective(text);
  }

  // ---------------- events
  noise(x, z, r, type) {
    if (this.state !== 'play') return;
    r *= this.diff.hear;
    if (this.enemy) this.enemy.hear(x, z, r, type);
    if (this.level && this.level.onNoise) this.level.onNoise(this, x, z, r, type);
    this.fx.sleeperNoise(x, z, r, type);
  }
  onBump(hits, speed) {
    for (const i of hits) {
      const pot = this.world.pots.find((p) => p.i === i);
      if (pot && this.time - pot.last > 1.2 && !this.player.crouch) {
        pot.last = this.time;
        this.audio.play('clatter', { pos: [pot.x + 0.5, 0.2, pot.z + 0.5], vol: 1 });
        this.noise(pot.x + 0.5, pot.z + 0.5, 16, 'clatter');
        this.ui.say('The pots clatter.');
        this.addShake(0.15);
      }
    }
  }
  onPlayerHide(spot) {
    this.hideUsage[spot.type] = (this.hideUsage[spot.type] || 0) + 1;
    this.enemy.onPlayerHide(spot);
  }
  onPlayerUnhide(spot) { this.enemy.onPlayerUnhide(spot); }
  isBlockingDoor(door) {
    const cx = door.x + 0.5, cz = door.z + 0.5;
    const near = (p, r) => Math.abs(p.x - cx) < 0.5 + r && Math.abs(p.z - cz) < 0.5 + r && Math.hypot(p.x - cx, p.z - cz) < 0.75;
    if (near(this.player.pos, 0.25)) return true;
    if (this.enemy.active && near(this.enemy.pos, 0.25)) return true;
    return false;
  }
  onLostLock() { if (this.state === 'play' && !this.input.touch) this.pause(); }

  addShake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'pause';
    this.input.enabled = false;
    this.input.clear();
    this.input.releaseLock();
    this.audio.suspend();
    this.menus.pause();
  }
  resume() {
    if (this.state !== 'pause') return;
    this.state = 'play';
    this.ui.screen(null);
    this.input.enabled = true;
    this.input.clear();
    this.audio.resume();
    this.input.requestLock();
    this.last = performance.now();
  }

  // ---------------- capture / write-ups
  captured(by) {
    if (this.state !== 'play' || this.invincible) return;
    this.state = 'capture';
    this.input.enabled = false;
    this.writeups++;
    const final = this.writeups >= 3;
    this.endings.captureSequence(final, () => {
      if (final && this.level.id === 5) { this.endings.caught(); return; }
      if (final) {
        this.ui.say('Three write-ups. The night starts over.', 4);
        this.writeups = 0;
        this.startLevel(this.levelNum, { battery: this.L.startBattery });
        return;
      }
      this.respawnAfterWriteup();
    });
  }
  respawnAfterWriteup() {
    const def = this.level;
    this.strange = this.writeups;
    const p = this.player;
    if (p.hidden) p.exitHide(true);
    const sp = (def.respawn && def.respawn(this)) || this.world.marker('@');
    p.reset(sp.x + 0.5, sp.z + 0.5, def.startYaw || 0);
    p.item = null;
    this.enemy.afterWriteup();
    if (def.onWriteup) def.onWriteup(this, this.writeups);
    this.fx.onStrange(this.writeups);
    this.state = 'play';
    this.input.enabled = true;
    this.input.requestLock();
    this.seq.during(1.5, (k) => { this.fade = 1 - k; });
    this.ui.say(this.writeups === 1 ? 'Write-up one. Something in the building has changed.' : 'Write-up two. One more and the night starts over.', 5);
  }

  // ---------------- per frame
  frame(now) {
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (dt <= 0) dt = 0.016;
    this.adaptResolution(dt);
    if (this.state === 'play' || this.state === 'capture' || this.state === 'transition' || this.state === 'cutscene') this.update(dt);
    else if (this.state === 'menu') this.menuUpdate(dt);
    else if (this.state === 'ending') return; // the ending screen covers a black frame: no need to keep drawing it
    this.render(dt);
  }

  adaptResolution(dt) {
    if (this.settings.quality !== 'auto' || this.state !== 'play') return;
    const ft = this.frameTimes;
    ft.push(dt);
    if (ft.length < 90) return;
    const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
    ft.length = 0;
    const target = IS_TOUCH ? 1 / 32 : 1 / 58;
    let s = this.dynScale;
    if (avg > target * 1.12) s = Math.max(this.q.min, s * 0.88);
    else if (avg < target * 0.75) s = Math.min(this.q.max, s * 1.06);
    if (Math.abs(s - this.dynScale) > 0.01) { this.dynScale = s; this.resize(); }
  }

  menuUpdate(dt) {
    this.time += dt;
    shared.time.value = this.time;
    this.fx.update(dt);
    const t = this.time * 0.05;
    const m = this.level && this.level.menuCam;
    if (m) {
      this.camera.position.set(m[0] + Math.sin(t) * 0.25, 1.55 + Math.sin(t * 1.7) * 0.03, m[1]);
      this.camera.rotation.set(Math.sin(t * 0.8) * 0.03, m[2] + Math.sin(t * 0.6) * 0.06, 0, 'YXZ');
    }
    this.hemi.intensity = 0.25 * this.settings.bright;
    this.post.uniforms.uFade.value = 0;
  }

  update(dt) {
    const p = this.player;
    this.time += dt;
    shared.time.value = this.time;
    this.L.t += dt;
    this.clockMin += dt / 12;
    const inp = this.input.frame(this.settings.sens, this.settings.invert);
    if (this.state === 'play') {
      if (inp.pause) { this.pause(); return; }
      if (this.ui.paperOpen) {
        if (inp.interact || inp.phone) { this.ui.hidePaper(); this.audio.play('paper', { vol: 0.4 }); inp.interact = false; }
      }
      if (inp.light) this.phone.toggleLight();
      if (inp.phone) { if (!this.phone.dead) this.phone.toggleRaise(); else this.ui.say('The battery is dead.'); }
      if (inp.throw && p.item && !p.hidden) this.fx.throwItem();
      p.update(dt, inp);
      this.updateInteraction(dt, inp);
    }
    this.phone.update(dt);
    this.world.update(dt);
    this.enemy.update(dt);
    this.director.update(dt);
    if (this.level.update && this.state === 'play') this.level.update(this, dt, this.L);
    this.fx.update(dt);
    this.seq.update(dt);
    this.ui.update(dt);
    // fear: proximity + chase
    const e = this.enemy;
    let fearT = 0;
    if (e.active) {
      const d = e.distToPlayer;
      fearT = clamp(1 - (d - 2) / 12, 0, 1) * (e.visibleToPlayer ? 1 : 0.75);
      if (e.state === 'chase') fearT = Math.max(fearT, 0.85);
    }
    fearT = Math.max(fearT, this.director.fearBoost);
    p.fear = lerp(p.fear, fearT, clamp(dt * (fearT > p.fear ? 3 : 0.4), 0, 1));
    this.audio.update(dt, { fear: p.fear, holding: p.holding, exert: p.exhausted ? 0.8 : p.sprinting ? 0.5 : 0 });
    this.audio.setDrone(Math.max(e.active ? clamp(1 - e.distToPlayer / 16, 0, 1) : 0, this.director.droneBoost));
    // HUD meters
    this.ui.meters(p.stamina, p.air, p.stamina < 0.99 && !p.hidden, p.air < 0.99 || p.holding);
    this.ui.setLightLabel(this.phone.buzz ? 'Silence' : 'Light');
    this.ui.setThrow(!!p.item && !p.hidden, p.item ? 'Throw' : '');
  }

  updateInteraction(dt, inp) {
    const p = this.player;
    if (p.hidden) {
      this.ui.prompt(p.hideAnim >= 1 ? 'Leave hiding spot' : null, 'E');
      this.ui.setUseLabel('Leave');
      this.holdT = 0; this.ui.hold(0);
      return;
    }
    const cam = this.camera;
    cam.getWorldPosition(_v);
    cam.getWorldDirection(_v2);
    let best = null, bs = 1e9;
    for (const it of this.world.interactables) {
      if (it.enabled && !it.enabled(this)) continue;
      const dx = it.pos.x - _v.x, dy = it.pos.y - _v.y, dz = it.pos.z - _v.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 2.0 + it.radius * 0.6) continue;
      const proj = dx * _v2.x + dy * _v2.y + dz * _v2.z;
      if (proj < 0.05) continue;
      const perp = Math.sqrt(Math.max(0, d * d - proj * proj));
      if (perp > it.radius * 0.8 + 0.08) continue;
      if (!this.world.los(_v.x, _v.z, it.pos.x, it.pos.z)) continue;
      const lab = it.label(this);
      if (!lab) continue;
      const score = perp + d * 0.2;
      if (score < bs) { bs = score; best = it; best._lab = lab; }
    }
    if (this.ui.paperOpen) best = null;
    this.target = best;
    this.ui.prompt(best ? best._lab : null, 'E');
    this.ui.setUseLabel(best ? (best.hold ? 'Hold' : 'Use') : 'Use');
    if (best && best.hold) {
      if (inp.interactHeld && this.holdTarget === best) {
        this.holdT += dt;
        this.ui.hold(this.holdT / best.hold);
        if (best.onHoldTick) best.onHoldTick(this, this.holdT / best.hold, dt);
        if (this.holdT >= best.hold) { this.holdT = 0; this.ui.hold(0); this.holdTarget = null; best.use(this); }
      } else if (inp.interact) { this.holdTarget = best; this.holdT = 0; }
      else if (!inp.interactHeld) { this.holdT = 0; this.holdTarget = null; this.ui.hold(0); }
    } else {
      this.holdT = 0; this.ui.hold(0);
      if (inp.interact && best) best.use(this);
    }
  }

  render(dt) {
    const p = this.player;
    // camera shake decays
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.4);
    const a = this.shakeAmp;
    this.shake.set((Math.random() - 0.5) * a * 0.12, (Math.random() - 0.5) * a * 0.12, (Math.random() - 0.5) * a * 0.08);
    if (this.state !== 'menu') p.applyCamera(this.camera, this.shake);
    this.camera.updateMatrixWorld();
    // listener
    if (this.audio.ready) {
      this.camera.getWorldDirection(_v2);
      _up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.audio.setListener(this.camera.position, _v2, _up);
    }
    // lighting + post
    const s = this.settings;
    const lv = this.level || {};
    const strange = this.strange || 0;
    const amb = this.ambientOverride !== undefined ? this.ambientOverride : (lv.ambient || 0.2) * 1.45;
    if (this.state !== 'menu') this.hemi.intensity = amb * s.bright * (1 + this.fx.lightning * 6);
    this.lightIntensity = (lv.flashlight || 10) * (0.9 + 0.1 * s.bright);
    const u = this.post.uniforms;
    u.uTime.value = this.time;
    const near = this.enemy.active ? clamp(1 - (this.enemy.distToPlayer - 1.5) / 7, 0, 1) : 0;
    u.uAberr.value = near * 1.2 + strange * 0.15 + this.director.distort * 0.3;
    u.uDistort.value = this.director.distort;
    u.uGrain.value = (IS_TOUCH ? 0.05 : 0.065) + strange * 0.015 + near * 0.03;
    u.uBright.value = s.bright;
    u.uVignette.value = 1 + p.fear * 0.35 + (p.hidden ? 0.25 : 0);
    u.uFlash.value = Math.min(0.6, this.fx.lightning * (s.reduce ? 0.04 : 0.18) + this.director.flash * (s.reduce ? 0.15 : 1));
    u.uFade.value = clamp(this.fade || 0, 0, 1);
    u.uRed.value = this.director.red;
    u.uWarp.value = strange * 0.08;
    u.uDesat.value = 0.25 + strange * 0.1;
    shared.flash.value = this.fx.lightning * (s.reduce ? 0.35 : 1);
    this.scene.fog.density = (this.baseFog || 0.08) * (1 + strange * 0.12);
    this.post.render(this.scene, this.camera);
  }
}

const game = new Game();
window.__ETM = game;
game.boot().catch((e) => {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.textContent = 'Something went wrong while starting: ' + (e && e.message ? e.message : e);
});
export { F, PAGES, CODES };
