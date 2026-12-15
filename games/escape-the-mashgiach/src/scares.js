// Scare director. Tracks tension and time, keeps at least 90 seconds between major scares
// (plus random variation and difficulty offset), never scares during a chase or with him close,
// and runs each major scare as: near-silent buildup -> sudden visual + stinger + shake + distortion.
import * as THREE from 'three';
import { buildFigure, poseFigure } from './enemy.js';
import { getCoatGeo, getHatGeo } from './props.js';
import { mat } from './materials.js';
import { F } from './flags.js';
import { clamp, lerp, rand, pick, chance, wrapAngle, shuffle } from './util.js';

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);
const HEAD_H = 2.26; // standing height of his head centre

// A tiny timeline: steps [[t, fn]], optional tick(t, dt) that returns true when finished.
function timeline(steps, tick) {
  const st = steps.slice().sort((a, b) => a[0] - b[0]);
  let t = 0, i = 0;
  return {
    get t() { return t; },
    update(dt) {
      t += dt;
      while (i < st.length && st[i][0] <= t) { const r = st[i][1](); i++; if (r === 'end') return true; }
      if (tick) { const r = tick(t, dt); if (r === true) return true; }
      return i >= st.length && !tick;
    },
  };
}

export class Director {
  constructor(game) {
    this.game = game;
    this.ghost = buildFigure();
    this.ghost.root.visible = false;
    game.scene.add(this.ghost.root);
    // stand-in for the player's own body: only the phone camera and the photo see it (layer 1)
    const me = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.75, 10), mat('shirt'));
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.2, 0.62, 10, 1, true), mat('dark'));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), mat('hair'));
    const kip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 4, 0, Math.PI * 2, 0, 0.5), mat('dark'));
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.85, 8), mat('dark'));
    for (const m of [torso, jacket, head, kip, legs]) { m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(m.geometry.attributes.position.count * 3).fill(1), 3)); me.add(m); }
    torso.position.y = 1.12; jacket.position.y = 1.18; head.position.y = 1.6; kip.position.y = 1.64; legs.position.y = 0.43;
    me.traverse((o) => o.layers.set(1));
    me.visible = false;
    game.scene.add(me);
    this.me = me;
    // a separate long hand for the curtain scare
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.03), mat('skin'));
    palm.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(palm.geometry.attributes.position.count * 3).fill(1), 3));
    hand.add(palm);
    this.fingers = [];
    for (let i = 0; i < 4; i++) {
      const fg = new THREE.Group();
      fg.position.set(-0.026 + i * 0.017, -0.065, 0);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.2, 0.014), mat('skin'));
      seg.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(seg.geometry.attributes.position.count * 3).fill(1), 3));
      seg.position.y = -0.1;
      fg.add(seg);
      hand.add(fg);
      this.fingers.push(fg);
    }
    hand.visible = false;
    game.scene.add(hand);
    this.hand = hand;
    this.stats = { majors: [], fakes: [] };
    this.fearBoost = 0; this.droneBoost = 0; this.distort = 0; this.flash = 0; this.red = 0;
    this.selfieCam = new THREE.PerspectiveCamera(75, 0.5, 0.05, 40);
    this.selfieCam.layers.enable(1);
    this.photoCam = new THREE.PerspectiveCamera(60, 4 / 3, 0.05, 40);
    this.photoCam.layers.enable(1);
    this.lastMajor = -1e9;
  }

  // ---------------------------------------------------------------- pacing
  makeGap() { return 90 + Math.max(0, rand(0, 45) + this.game.diff.scareGap); }
  reset(def) {
    this.def = def;
    this.busy = false;
    this.active = null;
    this.activeId = null;
    this.ctx = null;
    this.armed = null;
    this.levelT = 0;
    this.nextGap = this.makeGap();
    this.used = new Set();
    this.fakeNext = rand(28, 50);
    this.buzzNext = def.id === 1 ? rand(70, 110) : rand(45, 100);
    this.stillT = 0; this.hideT = 0;
    this.fearBoost = 0; this.droneBoost = 0; this.distort = 0; this.flash = 0; this.red = 0;
    this.hideGhost();
    this.hand.visible = false;
    this.me.visible = false;
    if (this.game.audio.ready) this.game.audio.duck(1, 0.5);
    if (this.game.phone) this.game.phone.showCamera(null);
    this.removePhotoPop();
  }
  majorReady(frac = 1) {
    const g = this.game;
    if (this.busy || g.state !== 'play') return false;
    if (this.levelT < 45) return false;
    return g.time - this.lastMajor >= Math.max(90, this.nextGap * frac);
  }
  // He is far enough away, nobody is chasing anybody: a scare is fair now.
  safe(minDist = 10) {
    const e = this.game.enemy;
    if (!e.active) return true;
    if (e.state === 'chase' || e.state === 'rush' || e.forcedChase) return false;
    if (e.seated) return e.distToPlayer > 6;
    return e.distToPlayer > minDist;
  }

  // ---------------------------------------------------------------- the hit
  hit(power = 1, major = true) {
    const g = this.game;
    g.audio.play('stinger', { vol: 1.15 * power, bus: 'ui' });
    g.audio.duck(1, 2.5);
    g.addShake(0.95 * power);
    this.distort = power;
    this.flash = Math.max(this.flash, (g.settings.reduce ? 0.12 : 0.5) * power);
    this.red = 0.6 * power;
    this.fearBoost = 1;
    if (major) { this.lastMajor = g.time; this.nextGap = this.makeGap(); this.stats.majors.push(this.activeId); }
  }
  buildup(t = 2) { this.game.audio.duck(0.1, t); }
  release(t = 2) { this.game.audio.duck(1, t); }

  start(id, ctx = {}) {
    const s = SCARES[id];
    if (!s) return false;
    this.used.add(id);
    this.busy = true;
    this.activeId = id;
    this.armed = null;
    // level callbacks (then / done) must run exactly once, even if the scare is cut short
    for (const k of ['then', 'done']) {
      if (typeof ctx[k] !== 'function') continue;
      const fn = ctx[k]; let called = false;
      ctx[k] = () => { if (called) return; called = true; fn(); };
    }
    this.ctx = ctx;
    this.active = s.run(this.game, this, ctx);
    if (s.fake) this.stats.fakes.push(id);
    return true;
  }
  scripted(id, ctx) { if (this.busy) return false; return this.start(id, ctx); }
  finish() {
    const ctx = this.ctx;
    this.ctx = null;
    this.active = null;
    this.busy = false;
    this.armed = null;
    if (ctx) { if (ctx.then) ctx.then(); if (ctx.done) ctx.done(); }
    this.hideGhost();
    this.hand.visible = false;
    this.me.visible = false;
    if (this.game.audio.duckLevel < 1) this.release(2.5);
    this.fakeNext = Math.max(this.fakeNext, rand(25, 40));
  }
  abort() { if (this.active) { this.finish(); } }

  // ---------------------------------------------------------------- ghost helpers
  hideGhost() {
    const f = this.ghost;
    f.root.visible = false;
    f.root.scale.setScalar(1);
    f.root.quaternion.identity();
    f.root.position.set(0, -50, 0);
    for (const o of [f.lower, f.upper, ...f.legs, ...f.arms.map((a) => a.sh)]) o.visible = true;
    f.root.traverse((o) => o.layers.set(0));
    for (const e of f.eyes) e.material.opacity = 0.3;
    poseFigure(f, { headTilt: 0.45 });
  }
  showGhost(x, z, yaw, opts = {}) {
    const f = this.ghost;
    f.root.visible = true;
    f.root.position.set(x, opts.y || 0, z);
    f.root.rotation.set(0, yaw, 0);
    poseFigure(f, { headTilt: opts.tilt !== undefined ? opts.tilt : 0.5, headPitch: opts.pitch || 0, bend: opts.bend || 0, reach: opts.reach || 0, lean: opts.lean || 0 });
    for (const e of f.eyes) e.material.opacity = opts.eyes !== undefined ? opts.eyes : 0.6;
    if (opts.layer) f.root.traverse((o) => o.layers.set(opts.layer));
    return f;
  }
  facingYaw(fromX, fromZ, toX, toZ) { return Math.atan2(toX - fromX, toZ - fromZ); }
  camFwd() { this.game.camera.getWorldDirection(_f); return _f; }
  lookingAt(x, y, z, cos = 0.9) {
    const cam = this.game.camera;
    _v.set(x - cam.position.x, y - cam.position.y, z - cam.position.z).normalize();
    return _v.dot(this.camFwd()) > cos;
  }
  inBeam(x, y, z, maxD = 12) {
    const g = this.game;
    if (!g.phone.lightOn) return false;
    const d = Math.hypot(x - g.camera.position.x, z - g.camera.position.z);
    return d < maxD && this.lookingAt(x, y, z, 0.9);
  }
  // A point in front of the player at distance d, if it is open floor and in sight.
  pointAhead(d, minD = 0) {
    const g = this.game, p = g.player, w = g.world;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (let dd = d; dd >= Math.max(minD, 1); dd -= 0.5) {
      const x = p.pos.x + fx * dd, z = p.pos.z + fz * dd;
      const f = w.fl(Math.floor(x), Math.floor(z));
      if ((f & F.WALK) && !(f & F.SOLID) && w.los(p.pos.x, p.pos.z, x, z)) return { x, z, d: dd };
    }
    return null;
  }

  // ---------------------------------------------------------------- events from the game
  onChaseStart() {
    const g = this.game;
    g.audio.play('stinger', { vol: 0.75, bus: 'ui', rate: 0.85 });
    g.addShake(0.35);
    this.fearBoost = 1; this.droneBoost = 1;
    this.distort = Math.max(this.distort, 0.4);
    // a fake-out has no business running during a chase; a real scare plays out (its level callbacks still fire)
    if (this.active && SCARES[this.activeId] && SCARES[this.activeId].fake) this.abort();
  }
  onChaseEnd() { this.droneBoost = 0; }
  onKnock() { this.fearBoost = Math.max(this.fearBoost, 0.35); }
  onSpotSpared() { this.fearBoost = Math.max(this.fearBoost, 0.6); }
  onHideAttempt(spot) {
    const g = this.game;
    if (spot.type !== 'closet' || this.used.has('closetInside') || !SCARES.closetInside.levels.includes(this.def.id)) return false;
    if (!this.majorReady() || !this.safe(12) || spot.doorT > 0.05) return false;
    if (!chance(this.armed === spot ? 0.85 : 0.4)) return false;
    this.start('closetInside', { spot });
    return true;
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game, p = g.player;
    this.distort = Math.max(0, this.distort - dt * 1.6);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.red = Math.max(0, this.red - dt * 0.7);
    this.fearBoost = Math.max(0, this.fearBoost - dt * 0.12);
    if (g.state !== 'play') return;
    this.levelT += dt;
    if (this.active) {
      if (this.active.update(dt) === true) this.finish();
      return;
    }
    this.stillT = p.speed < 0.15 && !p.hidden ? this.stillT + dt : 0;
    this.hideT = p.hidden ? this.hideT + dt : 0;
    // random phone buzz: two seconds to silence it
    this.buzzNext -= dt;
    if (this.buzzNext <= 0) {
      this.buzzNext = rand(80, 160);
      if (!g.phone.dead && this.safe(4)) g.phone.startBuzz(pick(['Ima', 'Shloimy', 'Unknown', 'Unknown', 'Bubby']));
    }
    // arm a closet: let the silence come first
    if (!this.armed && this.majorReady() && this.safe(12) && !this.used.has('closetInside') && SCARES.closetInside.levels.includes(this.def.id)) {
      for (const s of g.world.hides) if (s.type === 'closet' && !s.disabled && Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < 2.2 && this.lookingAt(s.x, 1.2, s.z, 0.75)) { this.armed = s; this.armedT = 0; this.buildup(1.5); break; }
    }
    if (this.armed) {
      this.armedT += dt;
      if (this.armedT > 8 || Math.hypot(this.armed.x - p.pos.x, this.armed.z - p.pos.z) > 3.5 || !this.safe(10)) { this.armed = null; this.release(2); }
      return;
    }
    const noMajor = this.def.noRandomMajors && this.def.noRandomMajors(g);
    if (!noMajor && this.majorReady() && this.safe(10) && chance(dt / 12)) {
      const cands = [];
      for (const [id, s] of Object.entries(SCARES)) {
        if (s.fake || s.scripted || this.used.has(id) || !s.levels.includes(this.def.id)) continue;
        const ctx = s.cond(g, this);
        if (ctx) cands.push({ id, ctx, w: s.weight || 1 });
      }
      if (cands.length) {
        let r = Math.random() * cands.reduce((a, c) => a + c.w, 0);
        let c = cands[0];
        for (const q of cands) { r -= q.w; if (r <= 0) { c = q; break; } }
        this.start(c.id, c.ctx);
        return;
      }
    }
    // fake-outs in between
    this.fakeNext -= dt;
    if (this.fakeNext <= 0 && this.safe(12) && this.levelT > 20) {
      this.fakeNext = rand(35, 70);
      const cands = [];
      for (const [id, s] of Object.entries(SCARES)) {
        if (!s.fake) continue;
        const ctx = s.cond(g, this);
        if (ctx) cands.push({ id, ctx });
      }
      if (cands.length) { const c = pick(cands); this.start(c.id, c.ctx); }
    }
  }

  // ---------------------------------------------------------------- phone camera & photo
  selfieRT() {
    if (!this._selfie) { this._selfie = new THREE.WebGLRenderTarget(256, 512); this._selfie.texture.colorSpace = THREE.NoColorSpace; }
    return this._selfie;
  }
  placeMe() {
    const p = this.game.player;
    this.me.position.set(p.pos.x, 0, p.pos.z);
    this.me.rotation.y = p.yaw;
    this.me.visible = true;
  }
  renderSelfie() {
    const g = this.game, p = g.player, cam = g.camera;
    const rt = this.selfieRT();
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const sc = this.selfieCam;
    sc.position.set(cam.position.x + fx * 0.32 + rx * 0.16, cam.position.y - 0.08, cam.position.z + fz * 0.32 + rz * 0.16);
    sc.lookAt(cam.position.x - fx * 1.5 + rx * 0.25, cam.position.y + 0.15, cam.position.z - fz * 1.5 + rz * 0.25);
    this.placeMe();
    const pv = g.phone.group.visible;
    g.phone.group.visible = false;
    const r = g.renderer;
    const prev = r.getRenderTarget();
    r.setRenderTarget(rt);
    r.render(g.scene, sc);
    r.setRenderTarget(prev);
    g.phone.group.visible = pv;
    this.me.visible = false;
  }
  takePhoto() {
    const g = this.game, p = g.player, w = g.world;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let back = 2.4;
    while (back > 0.9 && !w.los(p.pos.x, p.pos.z, p.pos.x - fx * back, p.pos.z - fz * back)) back -= 0.3;
    const pc = this.photoCam;
    pc.position.set(p.pos.x - fx * back, 1.85, p.pos.z - fz * back);
    pc.lookAt(p.pos.x + fx * 0.5, 1.25, p.pos.z + fz * 0.5);
    this.placeMe();
    const W = 320, H = 240;
    const rt = new THREE.WebGLRenderTarget(W, H);
    const r = g.renderer, prev = r.getRenderTarget();
    const pv = g.phone.group.visible; g.phone.group.visible = false;
    const li = g.phone.light.intensity;
    // the flash of the camera that took it
    const flashL = new THREE.PointLight(0xfff4e0, 6, 8, 2);
    flashL.position.copy(pc.position);
    g.scene.add(flashL);
    r.setRenderTarget(rt);
    r.render(g.scene, pc);
    const buf = new Uint8Array(W * H * 4);
    r.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    r.setRenderTarget(prev);
    g.scene.remove(flashL); flashL.dispose();
    g.phone.group.visible = pv; g.phone.light.intensity = li;
    this.me.visible = false;
    rt.dispose();
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const si = ((H - 1 - y) * W + x) * 4, di = (y * W + x) * 4;
      const n = (Math.random() - 0.5) * 26;
      for (let k = 0; k < 3; k++) img.data[di + k] = clamp(Math.pow(buf[si + k] / 255, 1 / 2.2) * 255 * 1.25 + n, 0, 255);
      img.data[di + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.fillStyle = 'rgba(255,200,120,0.85)'; ctx.font = '14px monospace';
    ctx.fillText(g.clockString(), W - 52, H - 10);
    return c;
  }
  showPhotoPop(canvas) {
    this.removePhotoPop();
    const d = document.createElement('div');
    d.id = 'photoPop';
    d.style.cssText = 'position:absolute;left:50%;top:46%;transform:translate(-50%,-50%) rotate(-2deg);padding:10px 10px 30px;background:#111318;border:1px solid #333;box-shadow:0 20px 60px #000;z-index:30;pointer-events:none;transition:opacity .6s';
    const lab = document.createElement('div');
    lab.style.cssText = 'font:600 13px system-ui;color:#c66;margin:0 0 8px';
    lab.textContent = 'Unknown sent a photo';
    canvas.style.cssText = 'display:block;width:min(420px,60vw);height:auto;image-rendering:auto';
    d.append(lab, canvas);
    document.body.appendChild(d);
    this.photoPop = d;
  }
  removePhotoPop() { if (this.photoPop) { this.photoPop.remove(); this.photoPop = null; } }
}

// ======================================================================== the scares
const SCARES = {
  // ------------------------------------------------ 1. he is under the bed you hide under
  bedUnder: {
    levels: [1], weight: 3,
    cond(g, D) { const h = g.player.hidden; return h && h.spot.type === 'bed' && D.hideT > 2.5 && g.player.hideAnim >= 1 ? { spot: h.spot } : null; },
    run(g, D, ctx) {
      const p = g.player, h = p.hidden, s = ctx.spot;
      D.buildup(2);
      let shown = false, hitT = -1;
      const ax = s.alongX ? 1 : 0, az = s.alongX ? 0 : 1;
      const cam = h.cam;
      const along = s.alongX ? cam.x - s.x : cam.z - s.z;
      const sgn = along > 0 ? -1 : 1;
      const ux = h.front.x + 0.5 - s.x, uz = h.front.z + 0.5 - s.z, ul = Math.hypot(ux, uz) || 1;
      const hx = cam.x - (ux / ul) * 0.06 + ax * sgn * 0.6, hz = cam.z - (uz / ul) * 0.06 + az * sgn * 0.6;
      return timeline([], (t) => {
        if (!p.hidden || p.hidden.spot !== s) { if (!shown || hitT < 0) return true; }
        if (!shown && t > 2.6) {
          shown = true;
          const f = D.ghost;
          f.root.visible = true;
          poseFigure(f, { headTilt: 0.2 });
          // lying on his side, head next to yours, body stretched away under the bed
          const up = new THREE.Vector3(-ax * sgn, 0, -az * sgn);
          const q1 = new THREE.Quaternion().setFromUnitVectors(Y, up);
          const face = new THREE.Vector3(0, 0, 1).applyQuaternion(q1);
          const want = new THREE.Vector3(cam.x - hx, 0, cam.z - hz);
          want.addScaledVector(up, -want.dot(up)).normalize();
          const ang = Math.atan2(face.clone().cross(want).dot(up), face.dot(want));
          const q2 = new THREE.Quaternion().setFromAxisAngle(up, ang);
          f.root.quaternion.copy(q2.multiply(q1));
          f.root.position.set(hx - up.x * HEAD_H, 0.2, hz - up.z * HEAD_H);
          for (const e of f.eyes) e.material.opacity = 0.85;
          g.audio.play('breathOut', { pos: [hx, 0.25, hz], vol: 0.5, bus: 'enemy' });
        }
        if (shown && hitT < 0 && (D.lookingAt(hx, 0.22, hz, 0.86) || t > 8.5)) {
          hitT = t;
          D.hit(1);
          D.ghost.neck.rotation.z = 1.1;
        }
        if (hitT >= 0 && t - hitT > 0.75) {
          if (p.hidden) p.exitHide(true);
          g.ui.say('Nothing is under the bed. Nothing.', 3);
          return true;
        }
        return false;
      });
    },
  },
  // ------------------------------------------------ 2. he is in the closet you just opened
  closetInside: {
    levels: [1, 2, 3, 5],
    cond() { return null; }, // event-driven: Director.onHideAttempt
    run(g, D, ctx) {
      const s = ctx.spot;
      const fx = s.fronts[0].x + 0.5 - s.x, fz = s.fronts[0].z + 0.5 - s.z;
      return timeline([
        [0, () => { g.audio.play('closet', { pos: [s.x, 1.2, s.z], vol: 0.8, rate: 1.2 }); }],
        [0.12, () => {
          const f = D.showGhost(s.x - fx * 0.08, s.z - fz * 0.08, Math.atan2(fx, fz), { tilt: 0.9, eyes: 1, pitch: 0.15 });
          f.root.scale.set(0.88, 0.86, 0.88);
          D.hit(1);
        }],
        [0.75, () => { g.phone.flicker = 0.25; }],
        [0.85, () => { D.hideGhost(); }],
        [1.5, () => { g.audio.play('creak', { pos: [s.x, 1.2, s.z], vol: 0.4 }); }],
        [3.2, () => 'end'],
      ], (t) => {
        const k = t < 0.15 ? t / 0.15 : t < 1.5 ? 1 : Math.max(0, 1 - (t - 1.5) / 1.5);
        s.setDoor(k * 1.15);
        return false;
      });
    },
  },
  // ------------------------------------------------ 3. the phone camera shows him behind you
  phoneCamera: {
    levels: [1, 2, 3, 5], weight: 2,
    cond(g, D) { const p = g.player; return !p.hidden && !g.phone.dead && D.safe(14) && p.speed < 2.6 ? {} : null; },
    run(g, D) {
      const p = g.player, ph = g.phone;
      let on = false, gx = 0, gz = 0;
      D.buildup(1.5);
      const place = (back, side) => {
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        gx = p.pos.x - fx * back + rx * side; gz = p.pos.z - fz * back + rz * side;
        const f = D.showGhost(gx, gz, Math.atan2(p.pos.x - gx, p.pos.z - gz), { tilt: 0.7, eyes: 0.9, layer: 1 });
        f.root.position.y = -0.55;
      };
      return timeline([
        [1.8, () => { if (!ph.raised) ph.toggleRaise(); g.audio.play('click', { vol: 0.4 }); on = true; ph.showCamera(D.selfieRT().texture); g.ui.say('The camera opened by itself.', 2.5); }],
        [3.0, () => place(1.1, 0.35)],
        [3.9, () => place(0.75, 0.25)],
        [4.6, () => { place(0.5, 0.18); D.hit(1); }],
        [5.1, () => { on = false; ph.showCamera(null); D.hideGhost(); if (ph.raised) ph.toggleRaise(); }],
        [5.4, () => 'end'],
      ], () => { if (on) { if (D.ghost.root.visible) { D.ghost.root.rotation.y = Math.atan2(p.pos.x - gx, p.pos.z - gz); } D.renderSelfie(); } return false; });
    },
  },
  // ------------------------------------------------ 4. a hanging coat turns its head
  coatTurn: {
    levels: [2], weight: 2,
    cond(g, D) {
      const p = g.player, w = g.world;
      const sp = g.L.disguiseSpot;
      for (const cs of shuffle((w.coatSpots || []).slice())) {
        if (!cs.coats.length) continue;
        if (sp && Math.abs(cs.x - sp.x) + Math.abs(cs.z - sp.z) < 2) continue;
        const d = Math.hypot(cs.cx - p.pos.x, cs.cz - p.pos.z);
        if (d > 3 && d < 9 && D.lookingAt(cs.cx, 1.6, cs.cz, 0.5) && w.los(p.pos.x, p.pos.z, cs.cx, cs.cz)) return { cs, coat: cs.coats[0] };
      }
      return null;
    },
    run(g, D, ctx) {
      const w = g.world, c = ctx.coat;
      const ci = w.instanced.coats.indexOf(c.matrix), hi = w.instanced.hats.indexOf(c.hat);
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      const grp = new THREE.Group();
      const coat = new THREE.Mesh(getCoatGeo(), mat('coat'));
      const head = new THREE.Group();
      const hat = new THREE.Mesh(getHatGeo(), mat('coat'));
      hat.position.y = 0.2;
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat('black'));
      skull.position.y = 0.08;
      const eyes = [-1, 1].map((s) => { const e = new THREE.Sprite(mat('glow').clone()); e.scale.setScalar(0.025); e.position.set(s * 0.03, 0.08, 0.09); e.material.opacity = 0; head.add(e); return e; });
      head.add(hat, skull);
      head.position.y = 0.02;
      grp.add(coat, head);
      c.matrix.decompose(grp.position, grp.quaternion, grp.scale);
      let started = false, turnT = 0, hitDone = false, t0 = 0, sw = false;
      D.buildup(2);
      return timeline([], (t, dt) => {
        const p = g.player;
        if (!sw && t > 0.5) {
          sw = true;
          if (ci >= 0 && w.coatMesh) { w.coatMesh.setMatrixAt(ci, zero); w.coatMesh.instanceMatrix.needsUpdate = true; }
          if (hi >= 0 && w.hatMesh) { w.hatMesh.setMatrixAt(hi, zero); w.hatMesh.instanceMatrix.needsUpdate = true; }
          w.group.add(grp);
        }
        if (!started) {
          const d = Math.hypot(grp.position.x - p.pos.x, grp.position.z - p.pos.z);
          if ((D.lookingAt(grp.position.x, 1.6, grp.position.z, 0.93) && (g.phone.lightOn || d < 4)) || d < 2.2) { started = true; t0 = t; g.audio.play('creak', { pos: [grp.position.x, 1.9, grp.position.z], vol: 0.6, rate: 0.6 }); }
          if (t > 18) return true;
          return false;
        }
        turnT = t - t0;
        const k = clamp(turnT / 1.5, 0, 1);
        const want = wrapAngle(Math.atan2(p.pos.x - grp.position.x, p.pos.z - grp.position.z) - grp.rotation.y);
        head.rotation.y = want * k * k;
        head.rotation.z = 0.5 * k;
        for (const e of eyes) e.material.opacity = k * 0.8;
        if (k >= 1 && !hitDone) { hitDone = true; D.hit(1); }
        if (hitDone && turnT > 2.3) return true; // it stays turned
        return false;
      });
    },
  },
  // ------------------------------------------------ 5. his face fills the gap in the shelf
  shelfGap: {
    levels: [4], weight: 3,
    cond(g, D) {
      const p = g.player, w = g.world;
      const cx = Math.floor(p.pos.x), cz = Math.floor(p.pos.z);
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const x = cx + dx, z = cz + dz;
        if (w.ch(x, z) !== 'o') continue;
        const d = Math.hypot(x + 0.5 - p.pos.x, z + 0.5 - p.pos.z);
        if (d < 1.2 || d > 2.8) continue;
        // the cell behind the gap (seen from the player) must be open floor so he has somewhere to stand
        const ux = (x + 0.5 - p.pos.x) / d, uz = (z + 0.5 - p.pos.z) / d;
        const bx = Math.floor(x + 0.5 + ux * 0.9), bz = Math.floor(z + 0.5 + uz * 0.9);
        if (!(w.fl(bx, bz) & F.WALK)) continue;
        if (!D.lookingAt(x + 0.5, 1.5, z + 0.5, 0.6)) continue;
        return { x, z, ux, uz };
      }
      return null;
    },
    run(g, D, ctx) {
      const { x, z, ux, uz } = ctx;
      const hx = x + 0.5 + ux * 0.32, hz = z + 0.5 + uz * 0.32;
      let placed = false, seenT = -1;
      D.buildup(2);
      return timeline([], (t) => {
        const p = g.player;
        if (!placed && t > 1.6) {
          placed = true;
          const f = D.showGhost(hx, hz, Math.atan2(-ux, -uz), { tilt: 0.75, eyes: 0.25 });
          f.root.position.y = 1.45 - HEAD_H;
        }
        if (!placed) return false;
        const d = Math.hypot(hx - p.pos.x, hz - p.pos.z);
        if (seenT < 0 && D.lookingAt(hx, 1.45, hz, 0.95) && d < 3.2) { seenT = t; for (const e of D.ghost.eyes) e.material.opacity = 1; g.audio.play('breathIn', { pos: [hx, 1.45, hz], vol: 0.4, bus: 'enemy' }); }
        if (seenT >= 0 && t - seenT > 0.55 && D.ghost.root.visible && !ctx.hit) { ctx.hit = true; D.hit(1); }
        if (ctx.hit && t - seenT > 1.0) { D.hideGhost(); return true; }
        if (seenT < 0 && (t > 16 || d > 5)) return true;
        return false;
      });
    },
  },
  // ------------------------------------------------ 6. the lights go out one by one, toward you
  lightsOut: {
    levels: [2, 3], weight: 2,
    cond(g, D) {
      const p = g.player;
      const ls = g.fx.lampList.filter((l) => l.on && l.level > 0.5 && !l.noFlickerScare && Math.hypot(l.x - p.pos.x, l.z - p.pos.z) < 20);
      return ls.length >= 3 ? {} : null;
    },
    run(g, D, ctx) {
      const p = g.player;
      let ls;
      if (ctx.hall) ls = g.fx.lampList.filter((l) => l.group === 'hall' && l.z > p.pos.z - 2 && l.z < p.pos.z + 34);
      else ls = g.fx.lampList.filter((l) => l.on && l.level > 0.5 && Math.hypot(l.x - p.pos.x, l.z - p.pos.z) < 20);
      ls.sort((a, b) => Math.hypot(b.x - p.pos.x, b.z - p.pos.z) - Math.hypot(a.x - p.pos.x, a.z - p.pos.z));
      for (const l of ls) l.flick = 0;
      D.buildup(1.2);
      const steps = [];
      ls.forEach((l, i) => steps.push([1.4 + i * 0.55, () => g.fx.setLamp(l, false, true)]));
      const tEnd = 1.4 + ls.length * 0.55;
      steps.push([tEnd + 0.1, () => { g.phone.flicker = 1.0; }]);
      steps.push([tEnd + 0.9, () => {
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
        const gx = p.pos.x + fx * 1.15, gz = p.pos.z + fz * 1.15;
        D.showGhost(gx, gz, Math.atan2(p.pos.x - gx, p.pos.z - gz), { tilt: 0.6, eyes: 1, bend: 0.25 });
        g.phone.flicker = 0;
        D.hit(1);
      }]);
      steps.push([tEnd + 1.35, () => { D.hideGhost(); g.phone.flicker = 0.3; }]);
      steps.push([tEnd + 3.5, () => { for (const l of ls) { g.fx.setLamp(l, true); l.flick = ctx.hall ? 0.03 : l.flick; } g.audio.play('tick', { vol: 0.4 }); }]);
      steps.push([tEnd + 4, () => { if (ctx.done) ctx.done(); return 'end'; }]);
      return timeline(steps);
    },
  },
  // ------------------------------------------------ 7. a photo of you, taken from behind, just now
  photoText: {
    levels: [2, 3, 4],
    cond(g, D) { const p = g.player; return !p.hidden && !g.phone.dead && D.safe(14) ? {} : null; },
    run(g, D) {
      D.buildup(2);
      return timeline([
        [2.3, () => {
          const c = D.takePhoto();
          g.phone.text('Unknown', '', { photo: c, quiet: true });
          D.showPhotoPop(c);
          D.hit(0.9);
        }],
        [4.6, () => { if (D.photoPop) D.photoPop.style.opacity = '0'; }],
        [5.3, () => { D.removePhotoPop(); g.ui.say('You turn around. The hall behind you is empty.', 3); }],
        [5.5, () => 'end'],
      ]);
    },
  },
  // ------------------------------------------------ 8. three knocks from inside your own closet
  closetKnock: {
    levels: [1, 2, 3, 5], weight: 3,
    cond(g, D) { const h = g.player.hidden; return h && h.spot.type === 'closet' && D.hideT > 3 ? { spot: h.spot } : null; },
    run(g, D, ctx) {
      const s = ctx.spot;
      const fx = s.fronts[0].x + 0.5 - s.x, fz = s.fronts[0].z + 0.5 - s.z;
      const kx = s.x - fx * 0.3, kz = s.z - fz * 0.3;
      D.buildup(1.4);
      const knock = () => { g.audio.play('knock', { pos: [kx, 1.3, kz], vol: 1.2, bus: 'enemy' }); g.addShake(0.18); };
      let burst = -1;
      return timeline([[2.6, knock], [3.1, knock], [3.6, knock],
        [4.5, () => { if (g.player.hidden && g.player.hidden.spot === s) { g.player.exitHide(true); } burst = 0; D.hit(1); g.audio.play('closet', { pos: [s.x, 1.2, s.z], vol: 1, rate: 1.4 }); }],
        [6.5, () => 'end']], (t, dt) => {
        if (burst >= 0) { burst += dt; s.setDoor(burst < 0.12 ? burst / 0.12 : Math.max(0, 1 - (burst - 0.8) / 1.0)); }
        if (t < 4.4 && !(g.player.hidden && g.player.hidden.spot === s) && burst < 0) return true;
        return false;
      });
    },
  },
  // ------------------------------------------------ 9. lightning shows him at the end of the hall
  lightningEnd: {
    levels: [1, 2, 5], weight: 2,
    cond(g, D) { if (g.player.hidden) return null; const pt = D.pointAhead(15, 8); return pt ? pt : null; },
    run(g, D, ctx) {
      const p = g.player;
      D.buildup(1.5);
      let peaked = false, shown = false;
      return timeline([[2.0, () => {
        g.fx.strike({ thunderDelay: 0.35, thunderVol: 1, onPeak: () => {
          const pt = D.pointAhead(15, 7) || ctx;
          D.showGhost(pt.x, pt.z, Math.atan2(p.pos.x - pt.x, p.pos.z - pt.z), { tilt: 0.55, eyes: 0.9 });
          shown = true; peaked = true;
          D.hit(0.9);
        } });
      }]], (t) => {
        if (shown && g.fx.lightning < 0.2) { D.hideGhost(); shown = false; }
        if (peaked && !shown && t > 3.5) return true;
        if (t > 6) return true;
        return false;
      });
    },
  },
  // ------------------------------------------------ 10. the sleeper who is not a bochur (scripted in chapter I)
  fakeSleeper: {
    levels: [1], scripted: true,
    cond() { return null; },
    run(g, D, ctx) {
      const s = ctx.s;
      g.audio.duck(0.05, 0.3);
      const eyes = [-1, 1].map((k) => { const e = new THREE.Sprite(mat('glow').clone()); e.scale.setScalar(0.022); e.position.set(k * 0.03, 0.0, 0.09); e.material.opacity = 0; s.head.add(e); return e; });
      return timeline([
        [0.35, () => g.audio.play('creak', { pos: [s.headPos.x, 0.8, s.headPos.z], vol: 0.6, rate: 0.5 })],
        [1.9, () => { D.hit(1); }],
        [2.5, () => { g.phone.flicker = 0.4; }],
        [2.75, () => { s.state = 'gone'; s.lump.visible = false; s.head.visible = false; }],
        [4.0, () => { g.ui.say('The bed is empty. It was never slept in.', 3.5); return 'end'; }],
      ], (t) => {
        if (s.state === 'gone') return false;
        const k = clamp(t / 1.8, 0, 1);
        s.head.rotation.y = k * k * 2.7;
        s.head.rotation.x = k * 0.4;
        for (const e of eyes) e.material.opacity = k * 0.9;
        if (t > 1.9) { const u = clamp((t - 1.9) / 0.25, 0, 1); s.lump.rotation.x = -u * 0.9 * s.headSign; s.head.position.y = 0.74 + u * 0.45; }
        return false;
      });
    },
  },
  // ------------------------------------------------ 11. breathing on your neck
  breathNeck: {
    levels: [1, 2, 3, 4, 5],
    cond(g, D) { const p = g.player; return !p.hidden && D.stillT > 3 && D.safe(13) && !(g.level.isLit && g.level.isLit(g, p.pos.x, p.pos.z)) ? {} : null; },
    run(g, D) {
      const p = g.player;
      const sx = p.pos.x, sz = p.pos.z;
      D.buildup(2);
      const behind = () => { const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); return [p.pos.x - fx * 0.32, p.eye.y + 0.05, p.pos.z - fz * 0.32]; };
      let placed = false, ghostAt = null, hitT = -1;
      return timeline([
        [2.4, () => g.audio.play('breathIn', { pos: behind(), vol: 0.55, bus: 'enemy', rate: 0.8 })],
        [3.9, () => g.audio.play('breathOut', { pos: behind(), vol: 0.6, bus: 'enemy', rate: 0.75 })],
        [5.0, () => {
          g.audio.play('whisper', { pos: behind(), vol: 0.45, bus: 'enemy' });
          const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
          const gx = p.pos.x - fx * 0.55, gz = p.pos.z - fz * 0.55;
          const f = D.showGhost(gx, gz, Math.atan2(fx, fz), { tilt: 0.85, eyes: 1 });
          f.root.position.y = p.eye.y - HEAD_H + 0.05;
          ghostAt = { x: gx, z: gz, y: p.eye.y };
          placed = true;
        }],
      ], (t) => {
        if (Math.hypot(p.pos.x - sx, p.pos.z - sz) > 1.6 && hitT < 0) return true;
        if (placed && hitT < 0) {
          if (D.lookingAt(ghostAt.x, ghostAt.y, ghostAt.z, 0.7)) { hitT = t; D.hit(1); }
          else if (t > 11) { D.hideGhost(); return true; }
        }
        if (hitT >= 0 && t - hitT > 0.4) { D.hideGhost(); return true; }
        return false;
      });
    },
  },
  // ------------------------------------------------ 12. the freezer door (scripted in chapter III)
  freezerDoor: {
    levels: [3], scripted: true,
    cond() { return null; },
    run(g, D, ctx) {
      const d = ctx.door, w = g.world, p = g.player;
      const wasLocked = d.locked;
      return timeline([
        [0, () => { d.locked = false; w.setDoor(d, false, { force: true, slam: true, speed: 6 }); g.audio.duck(0.04, 0.2); g.addShake(0.3); }],
        [0.25, () => { d.locked = true; w.updateDoorFlags(d); g.phone.flicker = 2.6; }],
        [0.9, () => { g.audio.play('knock', { pos: [d.x + 0.5, 1.3, d.z + 0.5], vol: 1.2, bus: 'enemy' }); g.addShake(0.15); }],
        [1.4, () => { g.audio.play('knock', { pos: [d.x + 0.5, 1.3, d.z + 0.5], vol: 1.2, bus: 'enemy' }); g.addShake(0.15); }],
        [1.9, () => { g.audio.play('knock', { pos: [d.x + 0.5, 1.3, d.z + 0.5], vol: 1.2, bus: 'enemy' }); g.addShake(0.15); }],
        [3.1, () => {
          g.phone.flicker = 0;
          const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
          let gx = p.pos.x + fx * 1.1, gz = p.pos.z + fz * 1.1;
          if (!(w.fl(Math.floor(gx), Math.floor(gz)) & F.WALK)) { gx = p.pos.x + fx * 0.7; gz = p.pos.z + fz * 0.7; }
          D.showGhost(gx, gz, Math.atan2(p.pos.x - gx, p.pos.z - gz), { tilt: 0.7, eyes: 1, bend: 0.35 });
          D.hit(1);
        }],
        [3.5, () => { D.hideGhost(); g.phone.flicker = 0.2; }],
        [4.8, () => { d.locked = wasLocked; w.setDoor(d, true, { force: true, speed: 0.45 }); g.audio.play('creak', { pos: [d.x + 0.5, 1.1, d.z + 0.5], vol: 0.7, rate: 0.6 }); }],
        [6, () => 'end'],
      ]);
    },
  },
  // ------------------------------------------------ 13. standing in a doorway ahead
  doorwayStand: {
    levels: [1, 2, 3, 5], weight: 1.5,
    cond(g, D) {
      const p = g.player, w = g.world;
      if (p.hidden) return null;
      for (const d of shuffle(w.doors.slice())) {
        if (d.locked || d.t < 0.85 || d.style === 'gate') continue;
        const cx = d.x + 0.5, cz = d.z + 0.5;
        const dd = Math.hypot(cx - p.pos.x, cz - p.pos.z);
        if (dd < 5 || dd > 12) continue;
        if (!D.lookingAt(cx, 1.5, cz, 0.8) || !w.los(p.pos.x, p.pos.z, cx, cz)) continue;
        return { x: cx, z: cz };
      }
      return null;
    },
    run(g, D, ctx) {
      const p = g.player;
      let shown = false, seenT = -1;
      D.buildup(1.5);
      return timeline([[1.5, () => { D.showGhost(ctx.x, ctx.z, Math.atan2(p.pos.x - ctx.x, p.pos.z - ctx.z), { tilt: 0.6, eyes: 0.5 }); shown = true; }]], (t) => {
        if (!shown) return false;
        const d = Math.hypot(ctx.x - p.pos.x, ctx.z - p.pos.z);
        D.ghost.root.rotation.y = Math.atan2(p.pos.x - ctx.x, p.pos.z - ctx.z);
        if (seenT < 0 && (D.inBeam(ctx.x, 1.6, ctx.z, 13) || d < 4.2)) { seenT = t; }
        if (seenT >= 0 && t - seenT > 0.25 && !ctx.hit) { ctx.hit = true; D.hit(1); }
        if (ctx.hit && t - seenT > 0.45) { D.hideGhost(); return true; }
        if (seenT < 0 && t > 10) { D.hideGhost(); return true; }
        return false;
      });
    },
  },
  // ------------------------------------------------ 14. the generator flash (scripted in chapter III)
  generatorFlash: {
    levels: [3], scripted: true,
    cond() { return null; },
    run(g, D, ctx) {
      const p = g.player;
      g.audio.duck(0.03, 0.15);
      return timeline([
        [1.3, () => {
          if (ctx.then) ctx.then();
          const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
          let gx = p.pos.x + fx * 1.6, gz = p.pos.z + fz * 1.6;
          if (!(g.world.fl(Math.floor(gx), Math.floor(gz)) & F.WALK)) { gx = p.pos.x + fx * 0.9; gz = p.pos.z + fz * 0.9; }
          D.showGhost(gx, gz, Math.atan2(p.pos.x - gx, p.pos.z - gz), { tilt: 0.5, eyes: 1, reach: 0.6 });
          D.flash = g.settings.reduce ? 0.15 : 0.9;
          D.hit(1.1);
        }],
        [1.62, () => D.hideGhost()],
        [3, () => 'end'],
      ]);
    },
  },
  // ------------------------------------------------ 15. a hand around the edge of the curtain
  handCurtain: {
    levels: [1, 2, 5], weight: 3,
    cond(g, D) { const h = g.player.hidden; return h && h.spot.type === 'curtain' && D.hideT > 2.5 ? { spot: h.spot } : null; },
    run(g, D, ctx) {
      const s = ctx.spot, p = g.player;
      const ux = s.front[0], uz = s.front[1];
      const rx = uz, rz = -ux;
      const side = chance(0.5) ? 1 : -1;
      const ex = s.x + ux * 0.36 + rx * 0.52 * side, ez = s.z + uz * 0.36 + rz * 0.52 * side;
      const hand = D.hand;
      D.buildup(1.5);
      let hitT = -1;
      return timeline([[2.4, () => { hand.visible = true; g.audio.play('cloth', { pos: [ex, 1.5, ez], vol: 0.5 }); }]], (t) => {
        if (!(p.hidden && p.hidden.spot === s) && hitT < 0) { hand.visible = false; return true; }
        if (t < 2.4) return false;
        const k = clamp((t - 2.4) / 0.7, 0, 1);
        hand.position.set(ex + ux * (0.25 * (1 - k)), 1.55, ez + uz * (0.25 * (1 - k)));
        hand.rotation.set(0, Math.atan2(-rx * side, -rz * side), -side * 0.4);
        for (const f of D.fingers) f.rotation.x = -k * 1.1;
        if (k >= 1 && hitT < 0) { hitT = t; D.hit(0.95); }
        if (hitT >= 0 && t - hitT > 0.8) { hand.visible = false; return true; }
        return false;
      });
    },
  },
  // ------------------------------------------------ 16. his face at the window in the lightning
  windowFace: {
    levels: [1, 2, 4],
    cond(g, D) {
      const p = g.player, w = g.world;
      if (p.hidden) return null;
      for (const win of shuffle(w.windows.slice())) {
        const d = Math.hypot(win.x - p.pos.x, win.z - p.pos.z);
        if (d < 2.5 || d > 7) continue;
        if (!D.lookingAt(win.x, 1.8, win.z, 0.75) || !w.los(p.pos.x, p.pos.z, win.x + win.nx * 0.6, win.z + win.nz * 0.6)) continue;
        return { win };
      }
      return null;
    },
    run(g, D, ctx) {
      const win = ctx.win;
      let shown = false;
      D.buildup(1.8);
      return timeline([[2.2, () => {
        g.fx.strike({ thunderDelay: 0.25, thunderVol: 1, onPeak: () => {
          const f = D.showGhost(win.x + win.nx * 0.07, win.z + win.nz * 0.07, Math.atan2(win.nx, win.nz), { tilt: 0.75, eyes: 1 });
          for (const o of [f.lower, f.upper, ...f.legs, ...f.arms.map((a) => a.sh)]) o.visible = false;
          f.root.position.y = 1.72 - HEAD_H;
          shown = true;
          D.hit(0.95);
        } });
      }]], (t) => {
        if (shown && g.fx.lightning < 0.2) { D.hideGhost(); return true; }
        if (t > 6) { D.hideGhost(); return true; }
        return false;
      });
    },
  },

  // ======================================================== fake-outs (no stinger)
  fakeFootsteps: {
    fake: true,
    cond(g) { return {}; },
    run(g, D) {
      const p = g.player, w = g.world;
      const a = Math.random() * Math.PI * 2;
      const sx = p.pos.x + Math.cos(a) * 8, sz = p.pos.z + Math.sin(a) * 8;
      const steps = [];
      for (let i = 0; i < 6; i++) {
        const k = i / 6;
        steps.push([i * 0.62, () => g.audio.play('heel', { pos: [lerp(sx, p.pos.x, k * 0.5), 0.05, lerp(sz, p.pos.z, k * 0.5)], vol: 0.75, bus: 'enemy' })]);
      }
      steps.push([5, () => 'end']);
      return timeline(steps);
    },
  },
  fakeKeys: {
    fake: true,
    cond(g) { return {}; },
    run(g) {
      const p = g.player;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      return timeline([[0.2, () => g.audio.play('keys', { pos: [p.pos.x - fx * 3.5, 1, p.pos.z - fz * 3.5], vol: 0.55, bus: 'enemy' })], [3, () => 'end']]);
    },
  },
  fakeKnob: {
    fake: true,
    cond(g) {
      const p = g.player;
      const d = g.world.doors.find((q) => q.t < 0.1 && q.style !== 'gate' && Math.hypot(q.x + 0.5 - p.pos.x, q.z + 0.5 - p.pos.z) < 6);
      return d ? { d } : null;
    },
    run(g, D, ctx) {
      const d = ctx.d;
      return timeline([[0.1, () => g.audio.play('rattle', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 0.7 })], [1.1, () => g.audio.play('rattle', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 0.5, rate: 0.9 })], [3, () => 'end']]);
    },
  },
  fakeCloset: {
    fake: true,
    cond(g) {
      const p = g.player;
      const s = g.world.hides.find((h) => h.type === 'closet' && !h.occupied && h.doorT < 0.05 && Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 6 && Math.hypot(h.x - p.pos.x, h.z - p.pos.z) > 1.5);
      return s ? { s } : null;
    },
    run(g, D, ctx) {
      const s = ctx.s;
      g.audio.play('creak', { pos: [s.x, 1.2, s.z], vol: 0.6, rate: 0.7 });
      return timeline([[9, () => 'end']], (t) => { s.setDoor(t < 2.5 ? (t / 2.5) * 0.55 : t > 7 ? Math.max(0, 0.55 * (1 - (t - 7) / 1.5)) : 0.55); return false; });
    },
  },
  fakeText: {
    fake: true,
    cond(g) { return g.phone.dead ? null : {}; },
    run(g) {
      return timeline([[0.1, () => g.phone.text('Shloimy', pick(['sorry wrong chat', 'u up?', 'did you hear that?', 'nvm', 'are you still in the building', 'why is your location showing the roof']), { quiet: true })], [2, () => 'end']]);
    },
  },
  fakeShadow: {
    fake: true,
    cond(g, D) {
      if (g.player.hidden) return null;
      const pt = D.pointAhead(14, 10);
      if (!pt) return null;
      const p = g.player, w = g.world, rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      for (const s of [-1.6, 1.6]) if (!(w.fl(Math.floor(pt.x + rx * s), Math.floor(pt.z + rz * s)) & F.WALK)) return null;
      return { pt, rx, rz };
    },
    run(g, D, ctx) {
      const { pt, rx, rz } = ctx;
      const dir = chance(0.5) ? 1 : -1;
      let ph = 0;
      return timeline([[2.2, () => 'end']], (t, dt) => {
        const k = clamp(t / 1.8, 0, 1);
        const x = pt.x + rx * dir * lerp(-1.6, 1.6, k), z = pt.z + rz * dir * lerp(-1.6, 1.6, k);
        const f = D.showGhost(x, z, Math.atan2(rx * dir, rz * dir), { tilt: 0.45, eyes: 0.15 });
        ph += dt * 6;
        poseFigure(f, { phase: ph, stride: 1, headTilt: 0.45 });
        if (k >= 1) D.hideGhost();
        return false;
      });
    },
  },
};

export { SCARES };
