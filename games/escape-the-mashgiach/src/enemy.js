// The figure in the hallway: model, procedural animation and AI.
// States: patrol, investigate, search, stalk, chase, lost (+ scripted: disguise, seated, rush).
import * as THREE from 'three';
import { mat } from './materials.js';
import { glowTexture } from './textures.js';
import { F } from './flags.js';
import { clamp, lerp, rand, pick, wrapAngle, chance } from './util.js';

const colorAttr = (g) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3)); return g; };

// ---------------------------------------------------------------- model
export function buildFigure(opts = {}) {
  const normal = !!opts.normal; // the real mashgiach in the ending: ordinary proportions
  const coatM = mat('coat');
  const root = new THREE.Group();
  const lower = colorAttr(new THREE.LatheGeometry([[0.001, 0.3], [0.28, 0.31], [0.24, 0.62], [0.2, 0.95], [0.18, 1.16], [0.001, 1.17]].map(([r, y]) => new THREE.Vector2(r, y)), 12));
  lower.scale(1, 1, 0.62);
  const lowerM = new THREE.Mesh(lower, coatM);
  root.add(lowerM);
  const waist = new THREE.Group(); waist.position.y = 1.15; root.add(waist);
  const upperG = colorAttr(new THREE.LatheGeometry([[0.001, -0.02], [0.175, -0.01], [0.17, 0.18], [0.205, 0.5], [0.235, 0.77], [0.19, 0.86], [0.07, 0.91], [0.001, 0.92]].map(([r, y]) => new THREE.Vector2(r, y)), 12));
  upperG.scale(1, 1, 0.6);
  const upper = new THREE.Mesh(upperG, coatM);
  waist.add(upper);
  // neck + head
  const neck = new THREE.Group(); neck.position.y = 0.9; waist.add(neck);
  const neckM = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 8)), mat('dark'));
  neckM.position.y = 0.05; neck.add(neckM);
  const head = new THREE.Group(); head.position.y = 0.1; neck.add(head);
  // his face is always in shadow; the real mashgiach in the ending just has an ordinary face
  const skull = new THREE.Mesh(colorAttr(new THREE.SphereGeometry(0.11, 14, 10)), normal ? mat('skin') : mat('black'));
  skull.scale.set(0.92, normal ? 1.08 : 1.2, 1);
  skull.position.y = 0.11;
  head.add(skull);
  if (normal) {
    const grey = new THREE.MeshLambertMaterial({ color: 0x8b877f, vertexColors: true });
    const beard = new THREE.Mesh(colorAttr(new THREE.SphereGeometry(0.094, 12, 8, -Math.PI * 0.55, Math.PI * 1.1, Math.PI * 0.42, Math.PI * 0.5)), grey);
    beard.position.set(0, 0.1, 0.008); beard.rotation.y = Math.PI / 2;
    head.add(beard);
    const frame = new THREE.MeshBasicMaterial({ color: 0x15130f });
    for (const sx of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 6, 16), frame);
      lens.position.set(sx * 0.037, 0.13, 0.1);
      head.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.004), frame);
    bridge.position.set(0, 0.133, 0.103);
    head.add(bridge);
  }
  const hatG = new THREE.Group(); hatG.position.y = 0.22; head.add(hatG);
  const brim = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.2, 0.2, 0.014, 20)), coatM);
  const crown = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.1, 0.112, 0.17, 16)), coatM);
  crown.position.y = 0.09;
  const band = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.113, 0.113, 0.03, 16)), mat('dark'));
  band.position.y = 0.025;
  hatG.add(brim, crown, band);
  hatG.rotation.x = -0.12;
  // eyes: two faint reflections, nothing else
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Sprite(mat('glow').clone());
    e.scale.setScalar(0.03);
    e.position.set(s * 0.036, 0.12, 0.1);
    e.material.opacity = 0.35;
    e.renderOrder = 5;
    head.add(e);
    eyes.push(e);
  }
  // arms (too long)
  const armLen = normal ? 0.34 : 0.6, foreLen = normal ? 0.3 : 0.58;
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.22, 0.8, 0); waist.add(sh);
    const ua = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.05, 0.045, armLen, 8)), coatM); ua.position.y = -armLen / 2; sh.add(ua);
    const el = new THREE.Group(); el.position.y = -armLen; sh.add(el);
    const fa = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.045, 0.038, foreLen, 8)), coatM); fa.position.y = -foreLen / 2; el.add(fa);
    const hand = new THREE.Group(); hand.position.y = -foreLen; el.add(hand);
    const palm = new THREE.Mesh(colorAttr(new THREE.BoxGeometry(0.055, 0.12, 0.025)), mat('skin')); palm.position.y = -0.06; hand.add(palm);
    for (let f = 0; f < 4; f++) {
      const fl = normal ? 0.08 : 0.17;
      const fing = new THREE.Mesh(colorAttr(new THREE.BoxGeometry(0.011, fl, 0.012)), mat('skin'));
      fing.position.set(-0.02 + f * 0.013, -0.12 - fl / 2, 0); fing.rotation.z = (f - 1.5) * 0.04;
      hand.add(fing);
    }
    sh.rotation.z = s * 0.05;
    arms.push({ sh, el, hand });
  }
  // notebook + pen
  const book = new THREE.Mesh(colorAttr(new THREE.BoxGeometry(0.11, 0.015, 0.15)), mat('linen'));
  book.position.set(0, -0.16, 0.04); book.visible = false;
  arms[0].hand.add(book);
  const pen = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5)), mat('dark'));
  pen.position.set(0, -0.2, 0.02); pen.visible = false;
  arms[1].hand.add(pen);
  // legs + shoes
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.09, 0, 0); root.add(leg);
    const shin = new THREE.Mesh(colorAttr(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 6)), mat('dark')); shin.position.y = 0.2; leg.add(shin);
    const shoe = new THREE.Mesh(colorAttr(new THREE.BoxGeometry(0.1, 0.07, 0.29)), mat('dark')); shoe.position.set(0, 0.035, 0.05); leg.add(shoe);
    legs.push(leg);
  }
  if (normal) { root.scale.setScalar(0.76); }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = !o.material.isMeshBasicMaterial; } });
  return { root, waist, neck, head, hat: hatG, eyes, arms, legs, book, pen, lower: lowerM, upper };
}

// Pose helper shared by the enemy and scare ghosts.
export function poseFigure(f, p) {
  // p: {phase, stride, lean, headYaw, headTilt, headPitch, bend, reach, writing, arms}
  const ph = p.phase || 0, st = p.stride || 0;
  f.legs[0].position.z = Math.sin(ph) * 0.22 * st; f.legs[1].position.z = -Math.sin(ph) * 0.22 * st;
  f.legs[0].position.y = Math.max(0, Math.cos(ph)) * 0.05 * st; f.legs[1].position.y = Math.max(0, -Math.cos(ph)) * 0.05 * st;
  f.waist.rotation.x = (p.lean || 0) + (p.bend || 0);
  f.waist.position.y = 1.15 + Math.abs(Math.sin(ph)) * 0.02 * st - (p.bend || 0) * 0.12;
  f.neck.rotation.set((p.headPitch || 0) - (p.bend || 0) * 0.3, p.headYaw || 0, p.headTilt || 0);
  const reach = p.reach || 0;
  for (let i = 0; i < 2; i++) {
    const a = f.arms[i], s = i ? 1 : -1;
    const swing = Math.sin(ph + (i ? Math.PI : 0)) * 0.18 * st;
    a.sh.rotation.x = lerp(swing, -1.35, reach) + (p.writing && i === 1 ? -0.9 : 0) + (p.writing && i === 0 ? -0.7 : 0);
    a.sh.rotation.z = s * (0.05 + reach * 0.12) + (p.writing ? -s * 0.25 : 0);
    a.el.rotation.x = lerp(-0.12 - Math.abs(swing) * 0.3, -0.2, reach) + (p.writing ? -1.0 : 0);
  }
  f.book.visible = f.pen.visible = !!p.writing;
}

// ---------------------------------------------------------------- AI
export class Enemy {
  constructor(game) {
    this.game = game;
    this.fig = buildFigure();
    this.root = this.fig.root;
    this.root.visible = false;
    game.scene.add(this.root);
    this.pos = this.root.position;
    this.active = false;
    this.stats = { stuck: 0, teleports: 0, pathFails: 0, captures: 0 };
  }

  reset(world, def) {
    this.world = world;
    this.def = def;
    const st = (def.enemyStart && def.enemyStart(world)) || world.marker('M') || world.nearestWalkable(world.W / 2, world.H / 2);
    this.pos.set(st.x + 0.5, 0, st.z + 0.5);
    this.yaw = 0; this.headYaw = 0; this.headTilt = 0.42; this.headPitch = 0;
    this.phase = 0; this.stride = 0; this.lean = 0; this.bend = 0; this.reach = 0; this.writing = false;
    this.poseLock = false; this.eyeOverride = null; this.root.position.y = 0; this.root.scale.setScalar(1);
    for (const l of this.fig.legs) l.visible = true;
    this.state = 'patrol'; this.stateT = 0;
    this.act = null;
    this.path = null; this.pathIdx = 0; this.goal = null; this.repathT = 0;
    this.awareness = 0;
    this.lastSeen = null; this.lostT = 0; this.seenT = 0;
    this.lastHeard = null; this.heardTimes = [];
    this.sawHide = null;
    this.checked = new Map();
    this.patrol = def.patrol ? def.patrol(world, this.game) : [];
    this.patrolIdx = this.patrol.length ? (def.patrolStart !== undefined ? def.patrolStart : Math.floor(Math.random() * this.patrol.length)) : 0;
    this.stuckT = 0; this.stuckPos = this.pos.clone(); this.stuckCount = 0;
    this.distToPlayer = 99;
    this.visibleToPlayer = false;
    this.stepAcc = 0;
    this.speed = 0;
    this.disguise = false; this.seated = false; this.rushTo = null; this.forcedChase = false;
    this.penSnd && this.penSnd.stop(0.1); this.penSnd = null;
    this.active = def.enemyActive !== false;
    this.root.visible = this.active;
    this.root.rotation.set(0, 0, 0);
    this.root.position.y = 0;
    this.freeze = 0;
    this.chaseSnd = null;
    this.eyeBoost = 0;
    this.searchSpots = [];
    this.searchT = 0;
  }
  // After a write-up he walks off to the far end of his round, as if nothing happened.
  afterWriteup() {
    const g = this.game, p = g.player, w = this.world;
    this.forcedChase = false; this.rushTo = null; this.sawHide = null; this.lastSeen = null;
    this.awareness = 0; this.seenT = 0; this.heardTimes = [];
    if (this.state !== 'patrol') this.setState('patrol');
    this.act = null; this.path = null; this.bend = 0; this.reach = 0;
    if (this.def.enemyAfterWriteup && this.def.enemyAfterWriteup(this, g)) return;
    let best = null, bd = -1, bi = 0;
    this.patrol.forEach((wp, i) => {
      const d = Math.hypot(wp.x + 0.5 - p.pos.x, wp.z + 0.5 - p.pos.z);
      if (d > bd && w.walkable(w.idx(wp.x, wp.z)) && !(w.flags[w.idx(wp.x, wp.z)] & F.DOOR)) { bd = d; best = wp; bi = i; }
    });
    if (!best) { const c = w.randomWalkableNear(p.pos.x, p.pos.z, 14); if (c) best = c; }
    if (best) this.teleport(best.x, best.z);
    if (this.patrol.length) this.patrolIdx = (bi + 1) % this.patrol.length;
  }
  setActive(on) { this.active = on; this.root.visible = on; if (!on) this.stopPen(); }
  teleport(x, z) { this.pos.set(x + 0.5, 0, z + 0.5); this.path = null; this.stuckPos.copy(this.pos); }

  get mult() { const g = this.game; return 1 + g.writeups * 0.07; }
  speedFor(state) {
    const d = this.game.diff, m = this.mult, lv = this.def.speedMult || 1;
    switch (state) {
      case 'chase': return (this.def.chaseSpeed || 4.55) * d.chase * m * lv;
      case 'rush': return 4.0 * d.chase * m;
      case 'investigate': return 1.55 * d.walk * m * lv;
      case 'search': return 1.4 * d.walk * m * lv;
      case 'stalk': return 0.95 * d.walk * m;
      case 'lost': return 1.6 * d.walk * m;
      default: return 1.15 * d.walk * m * lv;
    }
  }

  // ---------------- perception
  eyePos() { return { x: this.pos.x, y: this.bend > 0.5 ? 0.6 : 2.2, z: this.pos.z }; }
  facing() { return this.yaw + this.headYaw; }
  canSeePlayer() {
    const g = this.game, p = g.player, w = this.world;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const phone = g.phone;
    const lit = phone.lightOn;
    if (p.hidden) {
      if (this.sawHide === p.hidden.spot) return { v: 1, d };
      if (lit && d < 7 && w.los(this.pos.x, this.pos.z, p.hidden.spot.x, p.hidden.spot.z)) return { v: 0.6, d };
      return { v: 0, d };
    }
    const ang = Math.atan2(dx, dz);
    const off = Math.abs(wrapAngle(ang - this.facing()));
    const alert = this.state === 'chase' || this.state === 'search' || this.state === 'lost' || this.state === 'investigate';
    const half = (alert ? 1.35 : 1.0);
    const inLamp = this.def.isLit ? this.def.isLit(g, p.pos.x, p.pos.z) : false;
    const sight = g.diff.sight * (1 + g.writeups * 0.08);
    let range = lit ? 24 : inLamp ? 13 : (p.crouch ? 3.2 : 6.2);
    if (phone.raised && !phone.dead) range = Math.max(range, 8);
    if (g.fx.lightning > 0.3) range = Math.max(range, 18);
    range *= sight;
    if (this.state === 'chase') range = Math.max(range, 14);
    // the beam in his face: he notices from anywhere in front of the player
    let beam = false;
    if (lit && d < 22) {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const dot = (-dx * fx + -dz * fz) / (d || 1);
      if (dot > 0.93) beam = true;
    }
    if (d > range && !beam) return { v: 0, d };
    if (off > half && !beam && d > 1.4) return { v: 0, d };
    const cover = p.crouch ? { x: p.pos.x, z: p.pos.z, r: 1.7 } : null;
    if (!w.los(this.pos.x, this.pos.z, p.pos.x, p.pos.z, cover)) return { v: 0, d };
    let v = clamp(1.25 - d / range, 0.15, 1);
    if (beam) v = Math.max(v, 0.8);
    if (d < 1.6) v = 3;
    return { v, d };
  }

  hear(x, z, r, type) {
    if (!this.active || this.seated && type !== 'force') {
      if (this.seated && this.onSeatedNoise) this.onSeatedNoise(x, z, r, type);
      return;
    }
    if (this.disguise) { if (Math.hypot(x - this.pos.x, z - this.pos.z) < Math.min(r, 6)) this.endDisguise(); return; }
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    const occl = this.world.los(this.pos.x, this.pos.z, x, z) ? 1 : 0.6;
    if (d > r * occl) return;
    const g = this.game;
    if (type === 'generator') { this.goRush(x, z); return; }
    if (this.state === 'chase') {
      if (this.seenT > 0.6) this.lastSeen = { x, z, t: g.time };
      return;
    }
    if (this.rushTo) return;
    const now = g.time;
    this.heardTimes = this.heardTimes.filter((t) => now - t < 12);
    this.heardTimes.push(now);
    this.lastHeard = { x, z, t: now, r };
    if (this.act && this.act.kind === 'check') return; // finish what he's doing
    const loud = r >= 9;
    if (this.heardTimes.length >= 3 && !loud && this.state !== 'investigate') this.setState('stalk', { x, z });
    else this.setState('investigate', { x, z, fast: loud });
  }

  onPlayerHide(spot) {
    if (!this.active) return;
    const g = this.game, p = g.player;
    const d = Math.hypot(spot.x - this.pos.x, spot.z - this.pos.z);
    const seen = this.seenT > 0 && g.time - (this.lastSeen ? this.lastSeen.t : -9) < 0.6;
    if (seen || (this.state === 'chase' && d < 4.5)) this.sawHide = spot;
    else if (this.state === 'chase' && this.lastSeen && Math.hypot(spot.x - this.lastSeen.x, spot.z - this.lastSeen.z) < 4 && chance(0.55)) this.sawHide = spot;
  }
  onPlayerUnhide() { }

  // ---------------- state changes
  setState(s, data) {
    const prev = this.state;
    this.state = s; this.stateT = 0;
    this.act = null; this.path = null;
    this.arrivedInv = this.stalkArrived = this.rushArrived = this.arrivedPatrol = false;
    this.bend = 0; this.writing = false;
    this.stopPen();
    const g = this.game;
    if (s === 'investigate') { this.goal = { x: data.x, z: data.z }; this.investFast = !!data.fast; }
    else if (s === 'stalk') { this.goal = { x: data.x + rand(-1.5, 1.5), z: data.z + rand(-1.5, 1.5) }; }
    else if (s === 'search') { this.searchT = 0; this.searchSpots = this.pickSearchSpots(data || this.lastSeen || this.pos, 3); this.goal = null; }
    else if (s === 'chase') {
      this.freeze = prev === 'chase' ? 0 : (this.forcedChase ? 0 : 0.55);
      this.lostT = 0;
      if (prev !== 'chase') { g.director.onChaseStart(); this.stats.chases = (this.stats.chases || 0) + 1; }
    } else if (s === 'lost') { this.goal = data ? { x: data.x, z: data.z } : null; }
    else if (s === 'patrol') { this.goal = null; }
    if (prev === 'chase' && s !== 'chase') g.director.onChaseEnd();
  }
  goRush(x, z) {
    this.rushTo = { x, z };
    this.state = 'rush'; this.stateT = 0; this.act = null; this.path = null; this.goal = { x, z };
    this.disguise = false;
  }
  endDisguise() {
    if (!this.disguise) return;
    this.disguise = false;
    this.game.audio.play('cloth', { pos: [this.pos.x, 1.5, this.pos.z], vol: 0.8 });
    this.headYaw = 0;
    if (this.onDisguiseEnd) this.onDisguiseEnd();
  }

  pickSearchSpots(center, n) {
    const g = this.game, w = this.world;
    const cands = [];
    for (const s of w.hides) {
      if (s.disabled) continue;
      const d = Math.hypot(s.x - center.x, s.z - center.z);
      if (d > 8 && s !== this.sawHide) continue;
      if (!w.los(center.x, center.z, s.x, s.z) && d > 4 && s !== this.sawHide) continue;
      const usage = g.hideUsage[s.type] || 0;
      const recent = this.checked.get(s.id);
      let wgt = (1 + usage * 0.6) * (1.5 - d / 8);
      if (recent && g.time - recent < 40) wgt *= 0.3;
      if (s === this.sawHide) wgt += 100;
      if (s.occupied && g.player.hidden && g.player.hidden.spot === s) wgt *= 1.2;
      cands.push({ s, wgt: Math.max(0.05, wgt) });
    }
    const out = [];
    for (let k = 0; k < n && cands.length; k++) {
      let tot = cands.reduce((a, c) => a + c.wgt, 0), r = Math.random() * tot;
      let i = 0;
      for (; i < cands.length - 1; i++) { r -= cands[i].wgt; if (r <= 0) break; }
      out.push(cands[i].s);
      cands.splice(i, 1);
    }
    return out;
  }

  // ---------------- movement
  pathTo(x, z) {
    const w = this.world;
    const p = w.findPath(this.pos.x, this.pos.z, x, z);
    if (!p) { this.stats.pathFails++; this.path = null; return false; }
    this.path = p; this.pathIdx = p.length > 1 ? 1 : 0;
    this.goal = { x, z };
    return true;
  }
  // returns true when arrived
  follow(dt, speed) {
    const w = this.world;
    if (!this.path) return true;
    if (this.pathIdx >= this.path.length) { this.path = null; return true; }
    const ci = this.path[this.pathIdx];
    const cx = (ci % w.W) + 0.5, cz = Math.floor(ci / w.W) + 0.5;
    // door in the way?
    const door = w.doorAt.get(ci);
    if (door && door.t < 0.6) {
      if (door.locked) { this.path = null; this.stats.pathFails++; return true; }
      const dd = Math.hypot(cx - this.pos.x, cz - this.pos.z);
      if (dd < 1.15) {
        if (!this.act || this.act.kind !== 'door') {
          const fast = this.state === 'chase' || this.state === 'rush';
          const knock = this.state === 'patrol' && this.def.knocks && chance(0.45) && !door.knocked;
          this.act = { kind: 'door', door, t: 0, dur: fast ? 0.25 : knock ? 2.6 : 0.7, knock, knocks: 0 };
        }
        return false;
      }
    }
    const isLast = this.pathIdx === this.path.length - 1;
    let tx = cx, tz = cz;
    if (isLast && this.goal) { const gi = w.idx(Math.floor(this.goal.x), Math.floor(this.goal.z)); if (gi === ci) { tx = this.goal.x; tz = this.goal.z; } }
    // smooth corners: blend toward the next cell
    if (!isLast && !door) {
      const ni = this.path[this.pathIdx + 1];
      const nx = (ni % w.W) + 0.5, nz = Math.floor(ni / w.W) + 0.5;
      const dd = Math.hypot(cx - this.pos.x, cz - this.pos.z);
      if (dd < 0.7 && !w.doorAt.get(ni)) { tx = lerp(cx, nx, 0.35); tz = lerp(cz, nz, 0.35); }
    }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < (isLast ? 0.12 : 0.35)) { this.pathIdx++; if (this.pathIdx >= this.path.length) { this.path = null; return true; } return false; }
    this.moveDir(dx / d, dz / d, speed, dt);
    return false;
  }
  moveDir(nx, nz, speed, dt) {
    const want = Math.atan2(nx, nz);
    const turn = (this.state === 'chase' || this.state === 'rush') ? 10 : 3.2;
    const dy = wrapAngle(want - this.yaw);
    this.yaw = wrapAngle(this.yaw + clamp(dy, -turn * dt, turn * dt));
    // slow down for sharp turns
    const k = Math.abs(dy) > 1.2 ? 0.35 : 1;
    const v = speed * k;
    this.pos.x += nx * v * dt; this.pos.z += nz * v * dt;
    this.world.collide(this.pos, 0.3);
    this.speed = v;
  }
  faceToward(x, z, dt, rate = 3) {
    const want = Math.atan2(x - this.pos.x, z - this.pos.z);
    const dy = wrapAngle(want - this.yaw);
    this.yaw = wrapAngle(this.yaw + clamp(dy, -rate * dt, rate * dt));
    return Math.abs(dy) < 0.15;
  }

  // ---------------- main update
  update(dt) {
    const g = this.game, p = g.player;
    if (!this.active) { this.distToPlayer = 99; this.visibleToPlayer = false; return; }
    this.distToPlayer = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    this.speed = 0;
    if (g.state === 'play') this.think(dt);
    this.animate(dt);
    this.updateVisibility();
  }

  think(dt) {
    const g = this.game, p = g.player;
    this.stateT += dt;
    if (this.seated) { this.thinkSeated(dt); return; }
    if (this.disguise) {
      const sees = this.canSeePlayer();
      const litOnMe = g.phone.lightOn && this.distToPlayer < 9 && this.inPlayerBeam();
      this.disguiseLit = litOnMe ? (this.disguiseLit || 0) + dt : 0;
      if ((sees.v > 0 && this.distToPlayer < 1.8) || this.disguiseLit > 1.0 || this.stateT > (this.disguiseMax || 45)) {
        this.endDisguise();
        if (this.distToPlayer < 2.2 || this.disguiseLit > 1.0) { this.awareness = 1.2; this.seenT = 1; this.lastSeen = { x: p.pos.x, z: p.pos.z, t: g.time }; this.setState('chase'); }
        else this.setState('patrol');
      }
      return;
    }
    // ---- perception
    const sees = this.canSeePlayer();
    if (sees.v > 0) {
      this.seenT += dt;
      this.awareness += sees.v * dt * 2.1 * g.diff.sight;
      this.lastSeen = { x: p.pos.x, z: p.pos.z, t: g.time, vx: p.vx, vz: p.vz };
      if (this.state !== 'chase') this.headTowards(p.pos.x, p.pos.z, dt, 4);
    } else {
      this.seenT = 0;
      this.awareness = Math.max(0, this.awareness - dt * (this.state === 'chase' ? 0.05 : 0.12));
    }
    if (this.forcedChase && this.state !== 'chase') { this.awareness = 1.5; this.lastSeen = { x: p.pos.x, z: p.pos.z, t: g.time }; this.setState('chase'); }
    if (this.awareness >= 1 && this.state !== 'chase' && sees.v > 0) { this.awareness = 1.3; this.setState('chase'); }
    else if (this.awareness > 0.35 && sees.v > 0 && (this.state === 'patrol' || this.state === 'stalk')) this.setState('investigate', { x: p.pos.x, z: p.pos.z });
    // touching him in the dark is the end
    if (this.distToPlayer < 0.75 && !p.hidden && this.state !== 'chase') { this.awareness = 2; this.capture(); return; }

    // ---- activities (door, check, wait, knock, write, look) take over movement
    if (this.act) { this.doAct(dt, sees); this.checkStuck(dt, false); return; }

    switch (this.state) {
      case 'patrol': this.thinkPatrol(dt); break;
      case 'investigate': this.thinkInvestigate(dt); break;
      case 'stalk': this.thinkStalk(dt); break;
      case 'search': this.thinkSearch(dt); break;
      case 'chase': this.thinkChase(dt, sees); break;
      case 'lost': this.thinkLost(dt); break;
      case 'rush': this.thinkRush(dt); break;
      default: this.setState('patrol');
    }
    this.checkStuck(dt, this.path !== null);
  }

  inPlayerBeam() {
    const p = this.game.player;
    const dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
    return (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d > 0.92;
  }
  headTowards(x, z, dt, rate = 2.5) {
    const want = wrapAngle(Math.atan2(x - this.pos.x, z - this.pos.z) - this.yaw);
    const lim = 1.7; // he can turn his head further than he should
    this.headYaw = lerp(this.headYaw, clamp(want, -lim, lim), clamp(dt * rate, 0, 1));
  }

  thinkPatrol(dt) {
    if (!this.patrol.length) { this.wanderPoint(); return; }
    if (!this.path) {
      if (this.goal && this.arrivedPatrol) {
        this.arrivedPatrol = false;
        const wp = this.patrol[this.patrolIdx];
        this.patrolIdx = (this.patrolIdx + 1 + (chance(0.25) ? 1 : 0)) % this.patrol.length;
        if (wp.act) { this.startAct(wp); return; }
        if (chance(0.18)) { this.startAct({ act: 'wait', dur: rand(4, 9) }); return; }
      }
      const wp = this.patrol[this.patrolIdx];
      if (!this.pathTo(wp.x + 0.5, wp.z + 0.5)) { this.patrolIdx = (this.patrolIdx + 1) % this.patrol.length; return; }
    }
    if (this.follow(dt, this.speedFor('patrol'))) this.arrivedPatrol = true;
    this.headYaw = lerp(this.headYaw, Math.sin(this.stateT * 0.4) * 0.5, dt);
  }
  wanderPoint() {
    const w = this.world;
    const c = w.randomWalkableNear(this.pos.x, this.pos.z, 10);
    if (c) this.pathTo(c.x + 0.5, c.z + 0.5);
  }

  thinkInvestigate(dt) {
    if (!this.path && this.goal && !this.arrivedInv) {
      if (!this.pathTo(this.goal.x, this.goal.z)) { this.setState('patrol'); return; }
    }
    if (this.path) {
      if (this.follow(dt, this.speedFor('investigate') * (this.investFast ? 1.35 : 1))) { this.arrivedInv = true; }
      return;
    }
    // arrived: look around, maybe check a nearby hiding spot
    this.arrivedInv = false;
    const spots = this.pickSearchSpots(this.goal || this.pos, 1);
    const roll = chance(0.55 + Math.min(0.3, this.awareness * 0.4));
    if (spots.length && roll) this.startAct({ act: 'check', spot: spots[0], then: 'look' });
    else this.startAct({ act: 'look', dur: rand(2, 3.5), then: this.awareness > 0.5 ? 'search' : 'patrol' });
  }

  thinkStalk(dt) {
    if (this.stateT > 20) { this.setState('patrol'); return; }
    if (!this.path) {
      if (this.stalkArrived) { this.stalkArrived = false; this.startAct({ act: 'wait', dur: rand(2, 4), then: 'stalkNext' }); return; }
      const lh = this.lastHeard || this.game.player.pos;
      if (!this.pathTo(lh.x + rand(-1.5, 1.5), lh.z + rand(-1.5, 1.5))) { this.setState('patrol'); return; }
    }
    if (this.follow(dt, this.speedFor('stalk'))) this.stalkArrived = true;
  }

  thinkSearch(dt) {
    this.searchT += dt;
    if (this.searchT > 26) { this.sawHide = null; this.setState('patrol'); return; }
    if (this.path) { if (this.follow(dt, this.speedFor('search'))) this.path = null; else return; }
    const s = this.searchSpots.shift();
    if (s) {
      const f = this.nearestFront(s);
      if (Math.hypot(f.x + 0.5 - this.pos.x, f.z + 0.5 - this.pos.z) > 0.6) { this.searchSpots.unshift(s); if (!this.pathTo(f.x + 0.5, f.z + 0.5)) this.searchSpots.shift(); return; }
      this.startAct({ act: 'check', spot: s, then: 'search' });
      return;
    }
    const c = this.world.randomWalkableNear((this.lastSeen || this.pos).x, (this.lastSeen || this.pos).z, 5);
    if (c && chance(0.6)) this.pathTo(c.x + 0.5, c.z + 0.5); else this.startAct({ act: 'look', dur: 2.5, then: 'search' });
  }

  thinkChase(dt, sees) {
    const g = this.game, p = g.player;
    if (this.freeze > 0) { // the moment he sees you: absolute stillness, head snaps
      this.freeze -= dt;
      this.headTowards(p.pos.x, p.pos.z, dt, 12);
      this.faceToward(p.pos.x, p.pos.z, dt, 6);
      return;
    }
    if (sees.v > 0) this.lostT = 0; else this.lostT += dt;
    const sp = this.speedFor('chase');
    let tx, tz;
    if (this.lostT < 1.1 && !(p.hidden && this.sawHide !== p.hidden.spot)) { tx = p.pos.x; tz = p.pos.z; if (p.hidden) { tx = p.hidden.spot.x; tz = p.hidden.spot.z; } }
    else if (this.lastSeen) { tx = this.lastSeen.x + (this.lastSeen.vx || 0) * 0.8; tz = this.lastSeen.z + (this.lastSeen.vz || 0) * 0.8; }
    else { this.setState('search'); return; }
    // hidden where he saw you: go and pull you out
    if (p.hidden && this.sawHide === p.hidden.spot) {
      const f = this.nearestFront(p.hidden.spot);
      if (Math.hypot(f.x + 0.5 - this.pos.x, f.z + 0.5 - this.pos.z) < 0.7) { this.startAct({ act: 'check', spot: p.hidden.spot, fast: true }); return; }
      tx = f.x + 0.5; tz = f.z + 0.5;
    }
    const d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    if (!p.hidden && this.distToPlayer < 0.95 && sees.v > 0) { this.capture(); return; }
    // direct steering when the way is clear, else path
    const direct = d < 7 && this.world.los(this.pos.x, this.pos.z, tx, tz) && this.clearWalk(tx, tz);
    this.repathT -= dt;
    if (direct) { this.path = null; if (d > 0.3) { const k = 1 / d; this.moveDir((tx - this.pos.x) * k, (tz - this.pos.z) * k, sp, dt); } }
    else {
      if (!this.path || this.repathT <= 0) { this.repathT = 0.3; this.pathTo(tx, tz); }
      if (this.path) this.follow(dt, sp);
    }
    this.headYaw = lerp(this.headYaw, 0, dt * 5);
    if (this.lostT > 1.1 && d < 0.8) this.setState('lost', { x: tx, z: tz });
    if (this.lostT > 7 && !this.forcedChase) this.setState('lost', this.lastSeen);
  }
  clearWalk(tx, tz) {
    const w = this.world;
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    const n = Math.ceil(d / 0.25);
    for (let i = 1; i <= n; i++) {
      const x = this.pos.x + dx * i / n, z = this.pos.z + dz * i / n;
      for (const [ox, oz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0, 0]]) {
        const cx = Math.floor(x + ox), cz = Math.floor(z + oz);
        const f = w.fl(cx, cz);
        if (!(f & F.WALK) || ((f & F.DOOR) && (w.doorAt.get(w.idx(cx, cz)) || {}).t < 0.6)) return false;
      }
    }
    return true;
  }

  thinkLost(dt) {
    if (this.goal && !this.path && this.stateT < 0.2) this.pathTo(this.goal.x, this.goal.z);
    if (this.path) { if (!this.follow(dt, this.speedFor('lost'))) return; }
    this.startAct({ act: 'look', dur: 2.2, then: 'search' });
  }

  thinkRush(dt) {
    const r = this.rushTo;
    if (!r) { this.setState('patrol'); return; }
    if (!this.path) {
      if (this.rushArrived) { this.rushArrived = false; this.rushTo = null; this.lastSeen = { x: r.x, z: r.z, t: this.game.time }; this.setState('search', r); return; }
      if (!this.pathTo(r.x, r.z)) { this.rushTo = null; this.setState('search', r); return; }
    }
    if (this.follow(dt, this.speedFor('rush'))) this.rushArrived = true;
  }

  nearestFront(spot) {
    let best = spot.fronts[0], bd = 1e9;
    for (const f of spot.fronts) { const d = Math.hypot(f.x + 0.5 - this.pos.x, f.z + 0.5 - this.pos.z); if (d < bd) { bd = d; best = f; } }
    return best || { x: Math.floor(spot.x), z: Math.floor(spot.z) };
  }

  // ---------------- activities
  startAct(a) {
    const kind = a.act;
    this.path = null;
    if (kind === 'check') {
      const f = this.nearestFront(a.spot);
      this.act = { kind, spot: a.spot, front: f, phase: 'go', t: 0, then: a.then, fast: a.fast };
    } else if (kind === 'knock') {
      this.act = { kind, t: 0, knocks: 0, door: a.door || this.findDoorNear(), then: a.then };
    } else if (kind === 'write') {
      this.act = { kind, t: 0, dur: a.dur || rand(4, 7), then: a.then };
      this.writing = true;
      this.startPen();
    } else if (kind === 'bedcheck') {
      // look at each bed in the room, then check one of the hiding spots near
      const beds = this.world.hides.filter((s) => s.type === 'bed' && Math.hypot(s.x - this.pos.x, s.z - this.pos.z) < 4.5);
      this.act = { kind: 'look', t: 0, dur: 1.5 + beds.length * 1.1, targets: beds.map((b) => ({ x: b.x, z: b.z })), then: chance(0.45) ? 'checkNear' : null };
    } else {
      this.act = { kind, t: 0, dur: a.dur || 3, then: a.then, look: a.look };
    }
  }
  findDoorNear() {
    let best = null, bd = 2.2;
    for (const d of this.world.doors) { const dd = Math.hypot(d.x + 0.5 - this.pos.x, d.z + 0.5 - this.pos.z); if (dd < bd) { bd = dd; best = d; } }
    return best;
  }
  endAct() {
    const a = this.act;
    this.act = null;
    this.bend = 0; this.writing = false; this.stopPen();
    if (!a) return;
    const then = a.then;
    if (then === 'search') { if (this.state !== 'search') this.setState('search'); }
    else if (then === 'patrol') this.setState('patrol');
    else if (then === 'look') this.startAct({ act: 'look', dur: 1.8, then: this.state === 'investigate' ? (this.awareness > 0.5 ? 'search' : 'patrol') : null });
    else if (then === 'checkNear') {
      const s = this.pickSearchSpots(this.pos, 1)[0];
      if (s && Math.hypot(s.x - this.pos.x, s.z - this.pos.z) < 5) this.startAct({ act: 'check', spot: s });
    } else if (then === 'stalkNext') { /* keep stalking */ }
    else if (this.state === 'investigate') this.setState('patrol');
  }

  doAct(dt, sees) {
    const a = this.act, g = this.game, p = g.player, w = this.world;
    a.t += dt;
    switch (a.kind) {
      case 'door': {
        const d = a.door;
        this.faceToward(d.x + 0.5, d.z + 0.5, dt, 5);
        if (a.knock && a.knocks < 3 && a.t > 0.5 + a.knocks * 0.5) {
          a.knocks++;
          g.audio.play('knock', { pos: [d.x + 0.5, 1.4, d.z + 0.5], vol: 1, bus: 'enemy' });
          g.director.onKnock();
        }
        if (a.t >= a.dur) {
          d.knocked = true;
          w.setDoor(d, true, { by: 'enemy', slam: a.dur < 0.3, speed: a.dur < 0.3 ? 5 : 1.4 });
          this.act = null;
          if (this.state === 'patrol' && chance(0.3)) this.closeBehind = d;
        }
        break;
      }
      case 'wait': {
        // stands perfectly still in the dark
        this.headYaw = lerp(this.headYaw, a.look || 0, dt * 0.5);
        if (chance(dt * 0.15)) this.twitch = 0.25;
        if (a.t >= a.dur) this.endAct();
        break;
      }
      case 'look': {
        if (a.targets && a.targets.length) {
          const i = Math.min(a.targets.length - 1, Math.floor(a.t / 1.1));
          const tg = a.targets[i];
          this.headTowards(tg.x, tg.z, dt, 3);
          this.headPitch = lerp(this.headPitch, 0.35, dt * 2);
        } else this.headYaw = Math.sin(a.t * 1.3) * 1.3;
        if (a.t >= a.dur) { this.headPitch = 0; this.endAct(); }
        break;
      }
      case 'knock': {
        const d = a.door;
        if (!d) { this.endAct(); break; }
        this.faceToward(d.x + 0.5, d.z + 0.5, dt, 4);
        if (a.knocks < 3 && a.t > 0.6 + a.knocks * 0.5) { a.knocks++; g.audio.play('knock', { pos: [d.x + 0.5, 1.4, d.z + 0.5], vol: 1, bus: 'enemy' }); g.director.onKnock(); }
        if (a.t > 3.5) this.endAct();
        break;
      }
      case 'write': {
        this.headPitch = lerp(this.headPitch, 0.5, dt * 2);
        if (a.t >= a.dur) { this.headPitch = 0; this.endAct(); }
        break;
      }
      case 'check': this.doCheck(a, dt); break;
      default: this.endAct();
    }
  }

  doCheck(a, dt) {
    const g = this.game, p = g.player, s = a.spot;
    if (a.phase === 'go') {
      const fx = a.front.x + 0.5, fz = a.front.z + 0.5;
      if (Math.hypot(fx - this.pos.x, fz - this.pos.z) > 0.25) {
        if (!this.path) { if (!this.pathTo(fx, fz)) { this.endAct(); return; } }
        this.follow(dt, this.speedFor(this.state === 'chase' || a.fast ? 'chase' : 'investigate'));
        if (!this.path && Math.hypot(fx - this.pos.x, fz - this.pos.z) > 0.6) this.pathTo(fx, fz);
        return;
      }
      this.path = null;
      a.phase = 'listen'; a.t = 0;
      a.dur = a.fast ? 0.15 : rand(1.2, 2.2);
    }
    if (a.phase === 'listen') {
      this.faceToward(s.x, s.z, dt, 4);
      this.headTowards(s.x, s.z, dt, 3);
      if (a.t < a.dur) return;
      const inside = p.hidden && p.hidden.spot === s;
      let open;
      if (inside) {
        const breathing = !p.holding && p.fear > 0.25 && this.distToPlayer < 1.5 + p.fear * 1.5;
        const usage = g.hideUsage[s.type] || 0;
        const pr = (0.15 + Math.min(3, usage) * 0.09 + g.writeups * 0.05) * g.diff.checkP;
        open = this.sawHide === s || breathing || chance(pr);
        if (!open && g.director) g.director.onSpotSpared(s);
      } else open = chance(0.55);
      this.checked.set(s.id, g.time);
      if (!open) { this.endAct(); return; }
      a.phase = 'open'; a.t = 0;
      if (s.type === 'closet') g.audio.play('closet', { pos: [s.x, 1.2, s.z], vol: 0.8, rate: 0.8 });
      if (s.type === 'curtain') g.audio.play('cloth', { pos: [s.x, 1.4, s.z], vol: 0.9 });
    }
    if (a.phase === 'open') {
      const k = clamp(a.t / (a.fast ? 0.25 : 0.7), 0, 1);
      if (s.type === 'closet') s.setDoor(k * 1.1);
      else if (s.type === 'curtain') s.setOpen(k);
      else this.bend = k * 1.25;
      if (k >= 1) {
        if (p.hidden && p.hidden.spot === s) { this.capture(s); return; }
        a.phase = 'close'; a.t = 0;
      }
      return;
    }
    if (a.phase === 'close') {
      const k = clamp(a.t / 0.8, 0, 1);
      if (a.t > 0.6) {
        const kk = clamp((a.t - 0.6) / 0.6, 0, 1);
        if (s.type === 'closet') s.setDoor(1.1 * (1 - kk));
        else if (s.type === 'curtain') s.setOpen(1 - kk);
        else this.bend = 1.25 * (1 - kk);
      }
      if (a.t > 1.25 && k >= 1) {
        if (s === this.sawHide) this.sawHide = null;
        this.endAct();
      }
    }
  }

  capture(spot) {
    const g = this.game;
    if (g.state !== 'play') return;
    this.stats.captures++;
    this.act = null; this.path = null;
    this.stopPen();
    if (spot) { if (spot.type === 'closet') spot.setDoor(1.1); if (spot.type === 'curtain') spot.setOpen(1); }
    g.captured(this);
  }

  checkStuck(dt, moving) {
    this.stuckT += dt;
    if (this.stuckT < 1.6) return;
    const moved = Math.hypot(this.pos.x - this.stuckPos.x, this.pos.z - this.stuckPos.z);
    this.stuckPos.copy(this.pos);
    this.stuckT = 0;
    const w = this.world;
    // inside something solid? snap out
    if (w.pointSolid(this.pos.x, this.pos.z) || !(w.fl(Math.floor(this.pos.x), Math.floor(this.pos.z)) & F.WALK)) {
      const c = w.nearestWalkable(this.pos.x, this.pos.z);
      if (c) { this.pos.set(c.x + 0.5, 0, c.z + 0.5); this.stats.teleports++; }
    }
    if (!moving || this.act) { this.stuckCount = 0; return; }
    if (moved < 0.25) {
      this.stuckCount++;
      this.stats.stuck++;
      if (this.goal) this.pathTo(this.goal.x, this.goal.z);
      if (this.stuckCount >= 3) {
        const c = w.nearestWalkable(this.pos.x, this.pos.z);
        if (c) this.pos.set(c.x + 0.5, 0, c.z + 0.5);
        this.stats.teleports++;
        this.stuckCount = 0;
        this.path = null;
        if (this.state === 'patrol') this.patrolIdx = (this.patrolIdx + 1) % Math.max(1, this.patrol.length);
        else if (this.state !== 'chase') this.setState('patrol');
      }
    } else this.stuckCount = 0;
  }

  // ---------------- scripted: seated at the desk (chapter 5)
  thinkSeated(dt) {
    const g = this.game;
    this.writing = this.seatWriting !== false;
    if (this.onSeatedUpdate) this.onSeatedUpdate(dt);
  }
  startPen() {
    if (this.penSnd || !this.game.audio.ready) return;
    this.penSnd = this.game.audio.loop('pen', { pos: [this.pos.x, 1.2, this.pos.z], vol: 0.8, bus: 'enemy' });
  }
  stopPen() { if (this.penSnd) { this.penSnd.stop(0.1); this.penSnd = null; } }

  // ---------------- animation + sounds
  animate(dt) {
    const g = this.game;
    const moving = this.speed > 0.05;
    if (moving) {
      const stepLen = this.state === 'chase' || this.state === 'rush' ? 1.35 : 0.85;
      const before = this.phase;
      this.phase += (this.speed * dt / stepLen) * Math.PI;
      this.stride = lerp(this.stride, 1, dt * 6);
      if (Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI)) this.footstep();
    } else {
      this.stride = lerp(this.stride, 0, dt * 6);
    }
    const chasing = (this.state === 'chase' && this.freeze <= 0) || this.state === 'rush';
    if (!this.poseLock) {
      this.lean = lerp(this.lean, chasing && moving ? 0.38 : this.state === 'stalk' ? 0.12 : 0, dt * 5);
      this.reach = lerp(this.reach, chasing && this.distToPlayer < 5 ? 1 : 0, dt * 4);
      // head tilted too far, with the occasional twitch
      if (this.twitch > 0) this.twitch -= dt;
      else if (chance(dt * 0.12)) this.twitch = 0.12;
      const tilt = 0.42 + Math.sin(g.time * 0.3) * 0.06 + (this.twitch > 0 ? 0.28 : 0) + g.writeups * 0.05;
      this.headTilt = lerp(this.headTilt, tilt, dt * (this.twitch > 0 ? 25 : 2));
      if (this.state === 'chase' || this.state === 'patrol') this.headPitch = lerp(this.headPitch, 0, dt * 2);
    }
    this.root.rotation.y = this.yaw;
    poseFigure(this.fig, { phase: this.phase, stride: this.stride, lean: this.lean, headYaw: this.headYaw, headTilt: this.headTilt, headPitch: this.headPitch, bend: this.bend, reach: this.reach, writing: this.writing });
    if (this.penSnd) this.penSnd.setPos([this.pos.x, 1.2, this.pos.z]);
    // eyes catch the light
    const p = g.player;
    const lit = g.phone.lightOn && this.distToPlayer < 16 && this.inPlayerBeam();
    this.eyeBoost = lerp(this.eyeBoost, lit ? 1 : 0, dt * 6);
    const base = this.disguise ? 0.05 : 0.22;
    const eo = this.eyeOverride;
    for (const e of this.fig.eyes) e.material.opacity = eo != null ? eo : clamp(base + this.eyeBoost * 0.75 + g.fx.lightning * 0.5, 0, 1) * (this.blink > 0 ? 0 : 1);
    if (this.blink > 0) this.blink -= dt; else if (chance(dt * 0.08)) this.blink = 0.12;
    // closing doors behind him on patrol
    if (this.closeBehind) {
      const d = this.closeBehind;
      const dd = Math.hypot(d.x + 0.5 - this.pos.x, d.z + 0.5 - this.pos.z);
      if (dd > 1.6) { this.world.setDoor(d, false, { by: 'enemy' }); this.closeBehind = null; }
      if (this.state !== 'patrol') this.closeBehind = null;
    }
  }

  footstep() {
    const g = this.game;
    if (!g.audio.ready) return;
    const chasing = this.state === 'chase' || this.state === 'rush';
    const vol = chasing ? 1.25 : this.state === 'stalk' ? 0.35 : 0.85;
    g.audio.play('heel', { pos: [this.pos.x, 0.05, this.pos.z], vol, bus: 'enemy', rate: chasing ? 1.15 : 0.95 });
    // keys jingle while he walks; they stop when he is close
    const keys = this.distToPlayer > 7 && this.state !== 'stalk' && !this.disguise;
    if (keys && chance(chasing ? 0.9 : 0.75)) g.audio.play('keys', { pos: [this.pos.x, 1.0, this.pos.z], vol: chasing ? 0.6 : 0.42, bus: 'enemy', delay: 0.03 });
    const f = this.world.fl(Math.floor(this.pos.x), Math.floor(this.pos.z));
    if (f & F.WATER) { g.audio.play('step_water', { pos: [this.pos.x, 0.05, this.pos.z], vol: 0.9, bus: 'enemy' }); g.fx.ripple(this.pos.x, this.pos.z); }
  }

  updateVisibility() {
    const g = this.game, p = g.player, cam = g.camera;
    const dx = this.pos.x - cam.position.x, dz = this.pos.z - cam.position.z, d = Math.hypot(dx, dz);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const inView = (dx * fx + dz * fz) / (d || 1) > 0.55;
    const lit = (g.phone.lightOn && d < 14) || d < 4 || g.fx.lightning > 0.3 || (this.def.isLit && this.def.isLit(g, this.pos.x, this.pos.z));
    this.visibleToPlayer = inView && lit && this.world.los(cam.position.x, cam.position.z, this.pos.x, this.pos.z);
  }
}
