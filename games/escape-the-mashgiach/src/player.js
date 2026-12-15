// First-person controller: walking, crouching, sprinting with stamina, leaning, footstep noise,
// hiding spots with limited look and breath holding.
import * as THREE from 'three';
import { clamp, lerp, wrapAngle, rand } from './util.js';
import { F } from './flags.js';

const STAND_EYE = 1.62, CROUCH_EYE = 0.98;
const _fwd = new THREE.Vector3();

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3();
    this.vx = 0; this.vz = 0;
    this.radius = 0.27;
    this.reset(1.5, 1.5, 0);
  }
  reset(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.vx = this.vz = 0;
    this.yaw = yaw; this.pitch = 0;
    this.crouch = false; this.crouchT = 0;
    this.stamina = 1; this.exhausted = false; this.sprinting = false;
    this.lean = 0;
    this.air = 1; this.holding = false; this.gaspLock = 0;
    this.hidden = null; this.hideAnim = 0;
    this.fear = 0; this.bobPhase = 0; this.stepDist = 0; this.speed = 0;
    this.frozen = false;
    this.item = null;
    this.adrenaline = false;
    this.lastStepNoise = 0;
    this.camOverride = null;
    this.eye = new THREE.Vector3(x, STAND_EYE, z);
  }
  get eyeHeight() { return lerp(STAND_EYE, CROUCH_EYE, this.crouchT); }
  forward(out = _fwd) {
    return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }
  cell() { return { x: Math.floor(this.pos.x), z: Math.floor(this.pos.z) }; }

  update(dt, inp) {
    const g = this.game;
    const diff = g.diff;
    // ---- breath
    const wantHold = inp.breath && this.gaspLock <= 0;
    if (wantHold && this.air > 0) {
      this.holding = true;
      this.air -= dt / (diff.breath || 7);
      if (this.air <= 0) {
        this.air = 0; this.holding = false; this.gaspLock = 2.2;
        g.audio.play('gasp', { vol: 0.9 });
        g.noise(this.pos.x, this.pos.z, 7, 'gasp');
        g.ui.say('You gasp for air.');
      }
    } else {
      this.holding = false;
      this.air = Math.min(1, this.air + dt / 3.5);
    }
    if (this.gaspLock > 0) this.gaspLock -= dt;

    if (this.frozen) { this.speed = 0; return; }

    // ---- look
    if (this.hidden) {
      const h = this.hidden;
      this.yaw = wrapAngle(this.yaw - inp.lookX);
      this.pitch = clamp(this.pitch - inp.lookY, h.pitchMin, h.pitchMax);
      const d = wrapAngle(this.yaw - h.yaw0);
      if (Math.abs(d) > h.yawRange) this.yaw = wrapAngle(h.yaw0 + Math.sign(d) * h.yawRange);
      if (this.hideAnim < 1) this.hideAnim = Math.min(1, this.hideAnim + dt * 2.2);
      if (inp.interact && this.hideAnim >= 1) this.exitHide();
      this.speed = 0;
      return;
    }
    this.yaw = wrapAngle(this.yaw - inp.lookX);
    this.pitch = clamp(this.pitch - inp.lookY, -1.35, 1.35);

    // ---- crouch / sprint
    if (inp.crouch) {
      if (this.crouch) { if (this.canStand()) this.crouch = false; else g.ui.say('Not enough room to stand.'); }
      else this.crouch = true;
    }
    this.crouchT = clamp(this.crouchT + (this.crouch ? dt : -dt) * 5, 0, 1);
    const moving = Math.abs(inp.mx) + Math.abs(inp.my) > 0.1;
    let wantSprint = inp.sprint && moving && inp.my > -0.2;
    if (wantSprint && this.crouch && this.canStand()) this.crouch = false;
    if (this.exhausted) wantSprint = false;
    this.sprinting = wantSprint && !this.crouch;
    if (this.sprinting && !this.adrenaline) {
      this.stamina -= dt / (diff.stamina || 6.5);
      if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; g.audio.play('pant', { vol: 0.6 }); g.noise(this.pos.x, this.pos.z, 4, 'pant'); }
    } else {
      this.stamina = Math.min(1, this.stamina + dt * (moving ? 0.14 : 0.24));
      if (this.exhausted && this.stamina > 0.35) this.exhausted = false;
    }

    // ---- move
    const c = this.cell();
    const wet = (g.world.fl(c.x, c.z) & F.WATER) !== 0;
    let sp = this.crouch ? 1.05 : this.sprinting ? (this.adrenaline ? 4.75 : 4.45) : 2.05;
    if (wet) sp *= 0.85;
    if (g.phone.raised) sp *= 0.7;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const tx = (inp.mx * cy - inp.my * sy) * sp;
    const tz = (-inp.mx * sy - inp.my * cy) * sp;
    const acc = moving ? 10 : 12;
    this.vx = lerp(this.vx, tx, clamp(acc * dt, 0, 1));
    this.vz = lerp(this.vz, tz, clamp(acc * dt, 0, 1));
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
    const hits = [];
    g.world.collide(this.pos, this.radius, hits);
    // safety net: never end up inside a wall or outside the map
    if (g.world.pointSolid(this.pos.x, this.pos.z) || !g.world.inb(Math.floor(this.pos.x), Math.floor(this.pos.z))) { this.pos.x = ox; this.pos.z = oz; }
    const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    this.speed = moved / Math.max(dt, 1e-4);
    if (hits.length && this.speed > 1.3) g.onBump && g.onBump(hits, this.speed);

    // ---- lean
    const lt = (inp.leanR ? 1 : 0) - (inp.leanL ? 1 : 0);
    this.lean = lerp(this.lean, moving && this.sprinting ? 0 : lt, clamp(dt * 9, 0, 1));

    // ---- footsteps
    if (this.speed > 0.3) {
      this.bobPhase += dt * this.speed * 3.9;
      this.stepDist += moved;
      const stride = this.crouch ? 0.55 : this.sprinting ? 1.05 : 0.78;
      if (this.stepDist >= stride) { this.stepDist = 0; this.footstep(wet); }
    } else {
      this.bobPhase = lerp(this.bobPhase, Math.round(this.bobPhase / Math.PI) * Math.PI, clamp(dt * 6, 0, 1));
    }
  }

  footstep(wet) {
    const g = this.game;
    const c = this.cell();
    const zn = g.world.zone(c.x, c.z);
    let surf = wet ? 'water' : zn.floor;
    let vol = this.crouch ? 0.25 : this.sprinting ? 0.95 : 0.5;
    let radius = this.crouch ? 1.4 : this.sprinting ? 11 : 4.5;
    if (wet) { radius = Math.max(radius * 2, 7); vol = Math.min(1, vol * 1.5); }
    if (surf === 'wood' && Math.random() < 0.12 && !this.crouch) { g.audio.play('creak', { pos: [this.pos.x, 0.1, this.pos.z], vol: 0.35 }); radius += 2; }
    const shoes = g.hasShoes();
    if (!shoes && !wet) radius *= 0.7;
    g.audio.step(surf, vol, this.sprinting, shoes);
    g.noise(this.pos.x, this.pos.z, radius, 'step');
    if (wet && g.fx) g.fx.ripple(this.pos.x, this.pos.z);
    this.lastStepNoise = radius;
  }

  canStand() {
    // a hiding spot under furniture is the only place you cannot stand; open cells always allow it
    return true;
  }

  // ---------------- hiding
  enterHide(spot) {
    const g = this.game;
    if (this.hidden || spot.disabled) return;
    if (g.director && g.director.onHideAttempt(spot)) return; // a scare took over
    let front = spot.fronts[0];
    let best = 1e9;
    for (const f of spot.fronts) {
      const d = Math.hypot(f.x + 0.5 - this.pos.x, f.z + 0.5 - this.pos.z);
      if (d < best) { best = d; front = f; }
    }
    if (!front) return;
    const fx = front.x + 0.5, fz = front.z + 0.5;
    const dx = fx - spot.x, dz = fz - spot.z, dl = Math.hypot(dx, dz) || 1;
    const ux = dx / dl, uz = dz / dl;
    const cam = new THREE.Vector3();
    const look = { yawRange: 1.1, pitchMin: -0.35, pitchMax: 0.35 };
    if (spot.type === 'bed') {
      let px = spot.x, pz = spot.z;
      // nearest point along the bed to where the player stands
      if (spot.alongX) px = clamp(this.pos.x, spot.x - 0.5, spot.x + 0.5); else pz = clamp(this.pos.z, spot.z - 0.5, spot.z + 0.5);
      cam.set(px + ux * 0.15, 0.2, pz + uz * 0.15); look.pitchMin = -0.25; look.pitchMax = 0.18; look.yawRange = 1.25;
    } else if (spot.type === 'closet') { cam.set(spot.x + ux * 0.02, 1.48, spot.z + uz * 0.02); look.yawRange = 0.55; look.pitchMin = -0.45; look.pitchMax = 0.3; }
    else if (spot.type === 'curtain') { cam.set(spot.x - ux * 0.22, 1.5, spot.z - uz * 0.22); look.yawRange = 0.7; }
    else { cam.set(spot.x + ux * 0.1, 0.42, spot.z + uz * 0.1); look.yawRange = 1.4; look.pitchMin = -0.3; look.pitchMax = 0.12; }
    const yaw0 = Math.atan2(-ux, -uz);
    this.hidden = { spot, front, cam, from: this.eye.clone(), yaw0, fromYaw: this.yaw, ...look };
    this.hideAnim = 0;
    this.vx = this.vz = 0;
    this.lean = 0;
    this.yaw = yaw0; this.pitch = 0;
    spot.occupied = true;
    g.onPlayerHide(spot);
    if (spot.type === 'closet') {
      g.audio.play('closet', { pos: [spot.x, 1.2, spot.z], vol: 0.5 });
      g.seq.during(0.25, (k) => spot.setDoor(k * 0.9), () => g.seq.during(0.35, (k) => spot.setDoor(0.9 * (1 - k))), 0);
    } else if (spot.type === 'curtain') {
      g.audio.play('cloth', { pos: [spot.x, 1.2, spot.z], vol: 0.5 });
      g.ui.overlay('curtain', true); spot.bulge(1);
    } else {
      g.audio.play('slide', { pos: [spot.x, 0.2, spot.z], vol: 0.4 });
      g.ui.overlay('underbed', true);
    }
    g.noise(spot.x, spot.z, 2.5, 'hide');
  }
  exitHide(force) {
    const g = this.game;
    const h = this.hidden;
    if (!h) return;
    const spot = h.spot;
    this.hidden = null;
    spot.occupied = false;
    this.pos.set(h.front.x + 0.5, 0, h.front.z + 0.5);
    this.crouch = spot.type === 'bed' || spot.type === 'table';
    this.crouchT = this.crouch ? 1 : 0;
    g.ui.overlay('curtain', false); g.ui.overlay('underbed', false);
    if (spot.type === 'closet') {
      g.audio.play('closet', { pos: [spot.x, 1.2, spot.z], vol: 0.45 });
      g.seq.during(0.3, (k) => spot.setDoor(k * 0.9), () => g.seq.during(0.5, (k) => spot.setDoor(0.9 * (1 - k))), 0);
    } else if (spot.type === 'curtain') { spot.bulge(0); g.audio.play('cloth', { pos: [spot.x, 1.2, spot.z], vol: 0.4 }); }
    else g.audio.play('slide', { pos: [spot.x, 0.2, spot.z], vol: 0.35 });
    if (!force) g.noise(spot.x, spot.z, 2.5, 'hide');
    g.onPlayerUnhide(spot);
  }

  // Writes eye position / orientation to the camera.
  applyCamera(cam, shake) {
    const eye = this.eye;
    if (this.camOverride) {
      cam.position.copy(this.camOverride.pos);
      cam.rotation.set(this.camOverride.pitch, this.camOverride.yaw, this.camOverride.roll || 0, 'YXZ');
      return;
    }
    if (this.hidden) {
      const h = this.hidden;
      const k = this.hideAnim * this.hideAnim * (3 - 2 * this.hideAnim);
      eye.lerpVectors(h.from, h.cam, k);
    } else {
      const bobA = this.speed > 0.3 ? (this.crouch ? 0.012 : this.sprinting ? 0.05 : 0.028) : 0;
      const by = Math.abs(Math.sin(this.bobPhase)) * bobA;
      const bx = Math.cos(this.bobPhase) * bobA * 0.6;
      // lean, limited so the head never enters a wall
      let lean = this.lean * 0.38;
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      for (let tries = 0; tries < 4 && Math.abs(lean) > 0.01; tries++) {
        const px = this.pos.x + rx * (lean + Math.sign(lean) * 0.12), pz = this.pos.z + rz * (lean + Math.sign(lean) * 0.12);
        if (!this.game.world.pointSolid(px, pz) && !(this.game.world.fl(Math.floor(px), Math.floor(pz)) & (F.WALL | F.VOID))) break;
        lean *= 0.5;
      }
      eye.set(this.pos.x + rx * (lean + bx), this.eyeHeight + by - 0.01, this.pos.z + rz * (lean + bx));
    }
    cam.position.copy(eye);
    const roll = -this.lean * 0.12;
    cam.rotation.set(this.pitch + (shake ? shake.x : 0), this.yaw + (shake ? shake.y : 0), roll + (shake ? shake.z : 0), 'YXZ');
  }
}
