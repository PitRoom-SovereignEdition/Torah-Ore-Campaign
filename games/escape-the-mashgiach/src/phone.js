// The contraband phone: flashlight (shadow-casting spot light), battery, clock, texts,
// random buzzing that must be silenced, and a screen drawn on a canvas texture.
import * as THREE from 'three';
import { clamp, lerp, rand } from './util.js';

const SW = 512, SH = 1024;

export class Phone {
  constructor(game, camera) {
    this.game = game;
    this.camera = camera;
    this.canvas = document.createElement('canvas');
    this.canvas.width = SW; this.canvas.height = SH;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.152, 0.009), new THREE.MeshLambertMaterial({ color: 0x141416 }));
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.tex, fog: false, toneMapped: false, color: 0xbbbbbb });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.144), this.screenMat);
    this.screen.position.z = 0.0047;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.005, 10), new THREE.MeshBasicMaterial({ color: 0x333333 }));
    lens.position.set(-0.022, 0.06, -0.0047); lens.rotation.y = Math.PI;
    this.lens = lens;
    this.group.add(body, this.screen, lens);
    for (const o of [body, this.screen, lens]) { o.renderOrder = 10; o.castShadow = false; o.receiveShadow = false; }
    camera.add(this.group);

    // flashlight
    this.light = new THREE.SpotLight(0xffeedd, 0, 20, 0.52, 0.6, 2);
    this.light.position.set(0.09, -0.1, -0.05);
    this.light.target.position.set(0.02, -0.25, -6);
    camera.add(this.light); camera.add(this.light.target);
    this.light.castShadow = true;
    this.light.shadow.camera.near = 0.12;
    this.light.shadow.camera.far = 18;
    this.light.shadow.bias = -0.0006;
    this.light.shadow.normalBias = 0.03;
    // faint screen glow that lights your hands and nearby walls
    this.glow = new THREE.PointLight(0x9fb4e0, 0, 3.2, 2);
    this.glow.position.set(0.05, -0.1, -0.25);
    camera.add(this.glow);

    this.reset(40);
    this.messages = [];
    this.dirty = true;
    this.nextDraw = 0;
  }
  setShadowSize(n) { this.light.shadow.mapSize.set(n, n); if (this.light.shadow.map) { this.light.shadow.map.dispose(); this.light.shadow.map = null; } }
  reset(battery) {
    this.on = false;
    this.battery = battery;
    this.raised = false;
    this.raiseT = 0;
    this.buzz = null;
    this.cameraTex = null;
    this.flicker = 0;
    this.notify = 0;
    this.dirty = true;
    this.photo = null;
  }
  get dead() { return this.battery <= 0; }
  get lightOn() { return this.on && !this.dead && this.flicker <= 0; }

  toggleLight() {
    const g = this.game;
    if (this.buzz) { this.silence(); return; }
    if (this.dead) { g.ui.say('The battery is dead.'); g.audio.play('click', { vol: 0.3 }); return; }
    this.on = !this.on;
    g.audio.play('click', { vol: 0.35 });
    this.dirty = true;
  }
  toggleRaise() {
    this.raised = !this.raised;
    if (this.raised) this.notify = 0;
    this.dirty = true;
    this.game.audio.play('cloth', { vol: 0.15 });
  }
  addBattery(pct) { this.battery = clamp(this.battery + pct, 0, 100); this.dirty = true; }

  text(from, text, opts = {}) {
    const g = this.game;
    const msg = { from, text, time: g.clockString(), photo: opts.photo || null };
    this.messages.push(msg);
    if (this.messages.length > 30) this.messages.shift();
    this.dirty = true;
    this.notify = 1;
    if (!this.dead) {
      g.audio.play('vibrate', { vol: 0.35 });
      if (!opts.quiet) g.noise(g.player.pos.x, g.player.pos.z, 2, 'phone');
      if (text) g.ui.textPopup(from, text);
    }
    return msg;
  }

  // Random buzzing. Two seconds to silence it, or it rings out loud.
  startBuzz(caller) {
    if (this.buzz || this.dead) return false;
    this.buzz = { t: 0, caller: caller || 'Unknown', rang: false };
    this.dirty = true;
    this.buzzSnd = this.game.audio.loop('buzz', { vol: 0.55 });
    this.game.ui.prompt2(this.game.input.touch ? 'Tap LIGHT to silence' : 'Press F to silence', 2);
    return true;
  }
  silence() {
    if (!this.buzz) return;
    this.buzz = null;
    if (this.buzzSnd) { this.buzzSnd.stop(0.05); this.buzzSnd = null; }
    if (this.ringSnd) { this.ringSnd.stop(0.1); this.ringSnd = null; }
    this.game.audio.play('click', { vol: 0.3 });
    this.dirty = true;
  }

  showCamera(tex) { this.cameraTex = tex; this.screenMat.map = tex || this.tex; this.screenMat.needsUpdate = true; }

  update(dt) {
    const g = this.game, p = g.player;
    // battery
    if (!this.dead) {
      let drain = this.lightOn ? 1 / 6.5 : 1 / 140;
      if (this.raised) drain += 1 / 30;
      this.battery -= drain * dt * (g.diff.drain || 1);
      if (this.battery <= 0) {
        this.battery = 0; this.on = false; this.raised = false; this.dirty = true;
        g.ui.say('The phone dies.');
        g.audio.play('click', { vol: 0.3 });
      }
    }
    // flicker when low or when he is very close
    const near = g.enemy && g.enemy.active ? g.enemy.distToPlayer : 99;
    if (this.on && !this.dead) {
      if (this.flicker > 0) this.flicker -= dt;
      else if ((this.battery < 8 && Math.random() < dt * 0.8) || (near < 4.5 && Math.random() < dt * 2.5)) this.flicker = rand(0.04, 0.18);
    }
    // buzzing
    if (this.buzz) {
      this.buzz.t += dt;
      if (this.buzz.t > 2 && !this.buzz.rang) {
        this.buzz.rang = true;
        if (this.buzzSnd) { this.buzzSnd.stop(0.05); this.buzzSnd = null; }
        this.ringSnd = g.audio.loop('ring', { vol: 0.8 });
        g.noise(p.pos.x, p.pos.z, 14, 'ring');
        g.ui.say('The phone rings out loud.');
      }
      if (this.buzz && this.buzz.rang && this.buzz.t > 2.5 && ((this.buzz.t * 10) | 0) % 10 === 0) g.noise(p.pos.x, p.pos.z, 14, 'ring');
      if (this.buzz && this.buzz.t > 5) this.silence();
    }
    // pose
    this.raiseT = clamp(this.raiseT + (this.raised ? dt : -dt) * 4, 0, 1);
    const k = this.raiseT * this.raiseT * (3 - 2 * this.raiseT);
    const shake = this.buzz && !this.buzz.rang ? (Math.random() - 0.5) * 0.004 : 0;
    const hidden = p.hidden;
    const lowY = hidden ? -0.2 : -0.17;
    this.group.position.set(lerp(0.125, 0.0, k) + shake, lerp(lowY, -0.012, k), lerp(-0.3, -0.21, k));
    this.group.rotation.set(lerp(-1.05, -0.05, k), lerp(-0.25, 0, k), lerp(0.12, 0, k));
    const bob = p.speed > 0.3 ? Math.sin(p.bobPhase * 2) * 0.006 : 0;
    this.group.position.y += bob;
    this.group.visible = !p.camOverride;
    // light
    const lit = this.lightOn && !p.camOverride;
    const target = lit ? (g.lightIntensity || 9) : 0;
    this.light.intensity = target;
    this.light.target.position.y = lerp(-0.25, -0.05, k);
    const screenOn = !this.dead && (this.raised || this.notify > 0 || this.buzz || this.cameraTex);
    this.glow.intensity = this.dead ? 0 : (screenOn ? (this.raised ? 0.35 : 0.18) : 0.03);
    this.screenMat.color.setScalar(this.dead ? 0 : screenOn ? 0.85 : 0.18);
    if (this.notify > 0) this.notify -= dt / 6;
    // redraw screen
    this.nextDraw -= dt;
    if ((this.dirty || this.nextDraw <= 0) && !this.cameraTex) { this.draw(); this.dirty = false; this.nextDraw = 1; }
  }

  // ---------------- screen
  wrap(text, maxW) {
    const c = this.ctx, words = text.split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  draw() {
    const c = this.ctx, g = this.game;
    if (this.dead) { c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH); this.tex.needsUpdate = true; return; }
    const bg = c.createLinearGradient(0, 0, 0, SH);
    bg.addColorStop(0, '#0d1424'); bg.addColorStop(1, '#03050a');
    c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
    // status bar
    c.fillStyle = '#d9dde6'; c.font = '600 26px system-ui,sans-serif'; c.textBaseline = 'top'; c.textAlign = 'left';
    c.fillText(g.clockString(), 28, 18);
    c.textAlign = 'right';
    const pct = Math.ceil(this.battery);
    c.fillText(pct + '%', SW - 86, 18);
    c.strokeStyle = '#d9dde6'; c.lineWidth = 2; c.strokeRect(SW - 76, 20, 44, 22); c.fillRect(SW - 32, 26, 4, 10);
    c.fillStyle = pct < 15 ? '#e04848' : '#d9dde6'; c.fillRect(SW - 73, 23, 38 * pct / 100, 16);
    c.textAlign = 'left'; c.fillStyle = '#8b93a5'; c.font = '22px system-ui,sans-serif'; c.fillText('No service', 140, 22);
    if (this.on) { c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(SW - 120 - 60, 31, 8, 0, 7); c.fill(); }

    if (this.buzz) {
      c.textAlign = 'center';
      c.fillStyle = '#9aa3b6'; c.font = '30px system-ui,sans-serif'; c.fillText('Incoming call', SW / 2, 260);
      c.fillStyle = '#ffffff'; c.font = '600 54px system-ui,sans-serif'; c.fillText(this.buzz.caller, SW / 2, 310);
      c.fillStyle = '#c63b3b'; c.beginPath(); c.arc(SW / 2, 800, 60, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '600 26px system-ui,sans-serif'; c.fillText(g.input.touch ? 'LIGHT: silence' : 'F: silence', SW / 2, 890);
      this.tex.needsUpdate = true;
      return;
    }
    if (!this.raised) {
      c.textAlign = 'center'; c.fillStyle = '#e8ecf4';
      c.font = '200 150px system-ui,sans-serif'; c.fillText(g.clockString(true), SW / 2, 110);
      c.font = '30px system-ui,sans-serif'; c.fillStyle = '#aab2c4'; c.fillText(g.dateString(), SW / 2, 280);
      const recent = this.messages.slice(-3).reverse();
      let y = 360;
      for (const m of recent) {
        c.fillStyle = 'rgba(255,255,255,0.09)'; this.round(28, y, SW - 56, 150, 22); c.fill();
        c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '600 26px system-ui,sans-serif'; c.fillText(m.from, 50, y + 18);
        c.fillStyle = '#9aa3b6'; c.font = '22px system-ui,sans-serif'; c.textAlign = 'right'; c.fillText(m.time, SW - 50, y + 20);
        c.textAlign = 'left'; c.fillStyle = '#d4d9e3'; c.font = '25px system-ui,sans-serif';
        const lines = this.wrap(m.photo ? 'Photo' : m.text, SW - 110).slice(0, 3);
        lines.forEach((l, i) => c.fillText(l, 50, y + 56 + i * 30));
        y += 166;
      }
      this.tex.needsUpdate = true;
      return;
    }
    // raised: conversation + to-do
    c.textAlign = 'left'; c.fillStyle = '#ffffff'; c.font = '600 32px system-ui,sans-serif';
    c.fillText('Messages', 28, 70);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, 118, SW, 2);
    const todoH = 250;
    // messages from the bottom up
    let y = SH - todoH - 20;
    c.font = '25px system-ui,sans-serif';
    for (let i = this.messages.length - 1; i >= 0 && y > 140; i--) {
      const m = this.messages[i];
      if (m.photo) {
        const ph = 300, pw = Math.min(380, ph * m.photo.width / m.photo.height);
        y -= ph + 46;
        if (y < 130) break;
        c.fillStyle = '#9aa3b6'; c.font = '20px system-ui,sans-serif'; c.fillText(m.from + ' · ' + m.time, 30, y);
        c.drawImage(m.photo, 30, y + 26, pw, ph);
        c.font = '25px system-ui,sans-serif';
        continue;
      }
      const lines = this.wrap(m.text, SW - 120);
      const h = lines.length * 31 + 54;
      y -= h + 12;
      if (y < 130) break;
      const mine = m.from === 'You';
      c.fillStyle = mine ? '#2c5bd8' : m.from === 'Unknown' ? '#3a1d1d' : '#262c3a';
      this.round(mine ? 70 : 24, y, SW - 94, h, 20); c.fill();
      c.fillStyle = '#9aa3b6'; c.font = '20px system-ui,sans-serif'; c.fillText(m.from + ' · ' + m.time, (mine ? 70 : 24) + 18, y + 12);
      c.fillStyle = '#eef1f7'; c.font = '25px system-ui,sans-serif';
      lines.forEach((l, k) => c.fillText(l, (mine ? 70 : 24) + 18, y + 42 + k * 31));
    }
    // to-do card
    const ty = SH - todoH;
    c.fillStyle = '#1b1a14'; c.fillRect(0, ty, SW, todoH);
    c.fillStyle = '#f0d77a'; c.font = '600 24px system-ui,sans-serif'; c.fillText('NOTES  ·  To do', 28, ty + 18);
    c.fillStyle = '#e9e3cf'; c.font = '25px system-ui,sans-serif';
    const todo = g.objectiveText ? this.wrap(g.objectiveText, SW - 60) : ['—'];
    todo.slice(0, 4).forEach((l, i) => c.fillText(l, 28, ty + 60 + i * 32));
    c.fillStyle = '#a49c84'; c.font = '22px system-ui,sans-serif';
    c.fillText('Torn pages found: ' + g.pagesFound() + ' / 10', 28, ty + todoH - 44);
    this.tex.needsUpdate = true;
  }
  round(x, y, w, h, r) {
    const c = this.ctx;
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
}
