// Capture animation and the three endings: Escape, Caught (Present) and the secret one.
import * as THREE from 'three';
import { buildFigure, poseFigure } from './enemy.js';
import { mat } from './materials.js';
import { clamp, lerp, rand, wrapAngle } from './util.js';

const HEAD_H = 2.26;
const WHERE = { bed: 'Under a bed.', closet: 'Hiding in a closet.', curtain: 'Behind a curtain.', table: 'Under a table.' };

export class Endings {
  constructor(game) { this.game = game; }

  // keys stop -> camera turned around -> his face -> black -> pen scratching
  captureSequence(final, cb) {
    const g = this.game, p = g.player, e = g.enemy, cam = g.camera;
    const spot = p.hidden ? p.hidden.spot : null;
    e.stopPen();
    if (g.phone.buzz) g.phone.silence();
    g.audio.duck(0, 0.12);
    g.ui.clearTransient();
    g.ui.hud(false);
    const start = { pos: cam.position.clone(), yaw: p.yaw, pitch: p.pitch };
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    p.camOverride = { pos: start.pos.clone(), yaw: start.yaw, pitch: start.pitch, roll: 0 };
    e.poseLock = true;
    // he is behind you now, close enough to touch
    const ex = start.pos.x - fx * 0.62, ez = start.pos.z - fz * 0.62;
    const s = g.seq;
    s.after(0.35, () => {
      e.pos.set(ex, 0, ez);
      e.root.position.y = start.pos.y + 0.02 - HEAD_H;
      e.yaw = Math.atan2(start.pos.x - ex, start.pos.z - ez);
      e.headYaw = 0; e.headPitch = 0.05; e.headTilt = 0.75; e.reach = 1; e.bend = 0; e.lean = 0.05;
      e.eyeOverride = 0.2;
      g.audio.play('cloth', { vol: 0.8 });
    });
    s.during(0.42, (k) => {
      const kk = k * k * (3 - 2 * k);
      p.camOverride.yaw = start.yaw + Math.PI * kk;
      p.camOverride.pitch = lerp(start.pitch, 0.04, kk);
      p.camOverride.roll = Math.sin(kk * Math.PI) * 0.18;
    }, null, 0.35);
    s.after(0.8, () => {
      e.eyeOverride = 1;
      e.headTilt = 1.05;
      g.audio.play('stinger', { vol: 1.2, bus: 'ui' });
      g.addShake(0.8);
      g.director.distort = 1; g.director.red = 0.8;
      g.director.flash = g.settings.reduce ? 0.1 : 0.35;
    });
    s.during(0.9, (k) => { p.camOverride.pos.copy(start.pos).addScaledVector(new THREE.Vector3(-fx, 0, -fz), 0.08 * k); }, null, 0.8);
    s.after(1.75, () => { g.fade = 1; e.eyeOverride = null; });
    // the notebook
    const n = g.writeups;
    const text = [g.playerName(), 'Out of bed after lights out, ' + g.clockString() + '.', spot ? WHERE[spot.type] || '' : 'In the ' + (g.level.place || 'hall') + '.', n >= 3 ? (g.level.id === 5 ? 'Present.' : 'Third write-up.') : n === 2 ? 'Second write-up.' : 'First write-up.'];
    s.after(2.05, () => {
      this.penSnd = g.audio.play('pen', { vol: 1, bus: 'ui' });
      g.ui.notebook('', true);
    });
    s.during(2.4, (k) => {
      const full = text.join('\n');
      const shown = full.slice(0, Math.floor(full.length * k));
      g.ui.notebook(`<div class="hdr">WRITE-UP &middot; ${g.dateString()}</div>` + shown.split('\n').map((l) => `<div>${l}</div>`).join(''), true);
    }, () => {
      g.ui.notebook(`<div class="hdr">WRITE-UP &middot; ${g.dateString()}</div>` + text.map((l) => `<div>${l}</div>`).join('') + `<div class="tally">${'I'.repeat(Math.min(3, n))}</div>`, true);
    }, 2.1);
    s.after(5.6, () => {
      if (this.penSnd) this.penSnd.stop(0.2);
      g.ui.notebook(null, false);
      p.camOverride = null;
      e.eyeOverride = null; e.poseLock = false;
      e.root.position.y = 0; e.reach = 0;
      g.audio.duck(1, 2);
      g.ui.hud(true);
      cb();
    });
  }

  // ------------------------------------------------------------ shared
  endScreen(kind, title, text, note) {
    const g = this.game;
    g.store.data.endings[kind] = true;
    g.store.save();
    g.state = 'ending';
    g.input.enabled = false;
    g.input.releaseLock();
    g.ui.hud(false);
    g.ui.story('', false);
    const found = Object.keys(g.store.data.endings).length;
    document.getElementById('endName').textContent = 'Ending ' + found + ' of 3 found';
    document.getElementById('endTitle').textContent = title;
    document.getElementById('endText').textContent = text;
    document.getElementById('endNote').textContent = note;
    g.ui.screen('endingScreen');
    g.scene.background = null;
    g.resize(); // restores the field of view after any cinematic zoom
    g.audio.stopAllLoops();
    g.audio.stopAmbience();
  }
  beginCutscene() {
    const g = this.game;
    g.state = 'cutscene';
    g.input.enabled = false;
    g.input.clear();
    g.ui.clearTransient();
    g.ui.hud(false);
    g.director.abort();
  }
  storyLines(lines, t0, each = 3.6) {
    const g = this.game;
    lines.forEach((l, i) => {
      g.seq.after(t0 + i * each, () => g.ui.story(l, true));
      g.seq.after(t0 + i * each + each - 0.7, () => g.ui.story(null, false));
    });
    return t0 + lines.length * each;
  }

  // ------------------------------------------------------------ ESCAPE: dawn at the gate
  escape() {
    const g = this.game;
    if (g.state !== 'play') return;
    this.beginCutscene();
    const e = g.enemy;
    g.seq.during(1.4, (k) => { g.fade = k; }, () => {
      e.setActive(false);
      g.phone.on = false;
      for (const l of g.fx.lampList) g.fx.setLamp(l, false);
      // dawn
      g.ambientOverride = 1.4;
      g.hemi.color.setHex(0x9fb0cc); g.hemi.groundColor.setHex(0x3a342c);
      g.scene.fog.color.setHex(0x55606e);
      g.scene.background = new THREE.Color(0x4a5466);
      g.baseFog = 0.035;
      g.audio.setRainProximity(0.15);
      g.audio.play('gate', { vol: 0.5 });
      // the building facade and one upstairs window
      this.facade = this.makeFacade();
      g.world.group.add(this.facade.group);
      // the real mashgiach, ordinary, walking up from the street
      const m = buildFigure({ normal: true });
      for (const o of m.eyes) o.visible = false;
      m.root.position.set(23.6, 0, 116.2);
      g.world.group.add(m.root);
      this.real = m;
      const p = g.player;
      p.camOverride = { pos: new THREE.Vector3(23.1, 1.6, 110.5), yaw: Math.PI, pitch: -0.05, roll: 0 };
      let ph = 0;
      g.seq.during(1.6, (k) => { g.fade = 1 - k; });
      g.seq.during(4.2, (k) => {
        ph += 0.16;
        m.root.position.z = lerp(116.2, 112.0, k);
        poseFigure(m, { phase: ph, stride: k < 1 ? 1 : 0, headTilt: 0.05 });
        m.root.rotation.y = Math.PI;
        if (Math.floor((ph - 0.16) / Math.PI) !== Math.floor(ph / Math.PI)) g.audio.play('heel', { pos: [23.6, 0.05, m.root.position.z], vol: 0.5 });
      }, () => poseFigure(m, { stride: 0, headTilt: 0.05, headPitch: 0.1 }), 0.8);
      const lines = [
        '"Up already? Shacharis isn\'t for another hour."',
        '"You\'re shivering. Were you outside all night?"',
        '"Nu. Go inside, get warm. I didn\'t see anything."',
      ];
      lines.forEach((l, i) => g.seq.after(5.4 + i * 3.2, () => g.ui.say(l, 3)));
      const tLook = 5.4 + lines.length * 3.2;
      // he looks past you, up at the building; you turn too
      const win = this.facade.target;
      g.seq.during(2.8, (k) => {
        const kk = k * k * (3 - 2 * k);
        const c = p.camOverride;
        c.pos.x = lerp(23.1, 21.5, kk); // step back through the gate to see the building
        c.pos.z = lerp(110.5, 110.6, kk);
        const yaw = Math.atan2(-(win.x - c.pos.x), -(win.z - c.pos.z));
        const dist = Math.hypot(win.x - c.pos.x, win.z - c.pos.z);
        const pitch = Math.atan2(win.y - c.pos.y, dist);
        c.yaw = Math.PI + wrapAngle(yaw - Math.PI) * kk;
        c.pitch = lerp(-0.05, pitch, kk);
      }, null, tLook);
      // then a slow push in on the window, like your eyes adjusting
      g.seq.during(3.2, (k) => { g.camera.fov = lerp(72, 34, k * k * (3 - 2 * k)); g.camera.updateProjectionMatrix(); }, null, tLook + 2.8);
      g.seq.after(tLook + 3.6, () => { this.facade.figure.visible = true; g.audio.play('swell', { vol: 0.4 }); });
      g.seq.after(tLook + 6.4, () => { this.facade.light.material.color.setHex(0x101010); this.facade.figure.visible = false; g.audio.play('click', { vol: 0.25 }); });
      g.seq.during(1.6, (k) => { g.fade = k; }, () => {
        g.ambientOverride = undefined;
        this.endScreen('escape', 'Escape',
          'You were outside the gate before Shacharis. The real mashgiach never asked again. Upstairs, in a window nobody uses, someone was standing. Every night at 1:07, someone still counts.',
          g.pagesFound() < 10 ? 'Torn pages found: ' + g.pagesFound() + ' of 10. Find them all to learn who he was.' : 'You found every page. There is another way this night can end: write his name in the book.');
      }, tLook + 8);
    });
  }
  makeFacade() {
    const grp = new THREE.Group();
    const mk = (x, lit) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 192;
      const x2 = c.getContext('2d');
      x2.scale(2, 2);
      x2.fillStyle = lit ? '#3a2a18' : '#0b0d12'; x2.fillRect(0, 0, 64, 96);
      x2.strokeStyle = '#000'; x2.lineWidth = 6; x2.strokeRect(0, 0, 64, 96); x2.fillStyle = '#000'; x2.fillRect(30, 0, 4, 96);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshBasicMaterial({ map: t, color: lit ? 0xffffff : 0x888888 }));
      m.position.set(x, 5.0, 107.02);
      grp.add(m);
      return m;
    };
    for (const x of [6.5, 9.5, 12.5, 15.5]) mk(x, false);
    const light = mk(18.5, true);
    // the silhouette: tall, thin, hat, head tilted too far
    const c = document.createElement('canvas'); c.width = 128; c.height = 192;
    const x2 = c.getContext('2d');
    x2.scale(2, 2);
    x2.fillStyle = '#000';
    x2.save(); x2.translate(32, 30); x2.rotate(0.45); x2.beginPath(); x2.ellipse(0, 0, 6, 8, 0, 0, 7); x2.fill(); x2.fillRect(-11, -9, 22, 3); x2.fillRect(-6, -17, 12, 9); x2.restore();
    x2.beginPath(); x2.moveTo(22, 96); x2.lineTo(25, 42); x2.lineTo(39, 42); x2.lineTo(42, 96); x2.fill();
    x2.fillRect(18, 44, 5, 44); x2.fillRect(41, 44, 5, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const fig = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    fig.position.set(18.5, 5.0, 107.03);
    fig.visible = false;
    grp.add(fig);
    return { group: grp, light, figure: fig, target: new THREE.Vector3(18.5, 5.0, 107.03) };
  }

  // ------------------------------------------------------------ CAUGHT: you become one of the sleepers
  caught() {
    const g = this.game;
    this.beginCutscene();
    g.fade = 1;
    g.startLevel(1, { menu: true, bare: true });
    g.state = 'cutscene';
    g.input.enabled = false;
    g.ui.hud(false);
    const w = g.world, e = g.enemy;
    // a sleeper in your own bed, your name on the frame
    const bed = w.hides.find((h) => h.type === 'bed' && h.x < 2 && h.z < 3);
    const bx = bed ? bed.x : 1.5, bz = bed ? bed.z : 2;
    const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat('blanket'));
    lump.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(lump.geometry.attributes.position.count * 3).fill(1), 3));
    lump.scale.set(0.42, 0.16, 0.78); lump.position.set(bx, 0.64, bz + 0.1);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat('hair'));
    head.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(head.geometry.attributes.position.count * 3).fill(1), 3));
    head.position.set(bx + 0.03, 0.74, bz - 0.68);
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 64;
    const px = pc.getContext('2d'); px.fillStyle = '#d8d0b8'; px.fillRect(0, 0, 256, 64); px.fillStyle = '#1b2440'; px.font = 'italic 40px Georgia, serif'; px.textAlign = 'center'; px.fillText(g.playerName(), 128, 46);
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshLambertMaterial({ map: pt }));
    plate.position.set(bx, 0.86, bz - 0.93);
    const grp = new THREE.Group(); grp.add(lump, head, plate);
    w.group.add(grp);
    // cold light from the window, and him, standing over the bed, writing
    g.fx.addLamp({ x: 3.6, y: 2.7, z: 3.2, color: 0x7088b8, int: 2.2, range: 8, noBulb: true, glow: 0.01 });
    g.ambientOverride = 0.5;
    e.root.visible = true;
    for (const o of e.fig.eyes) o.material.opacity = 0.75;
    e.pos.set(bx + 1.0, 0, bz + 0.2);
    e.root.rotation.y = -Math.PI / 2;
    poseFigure(e.fig, { writing: true, headPitch: 0.45, headTilt: 0.55 });
    const p = g.player;
    p.camOverride = { pos: new THREE.Vector3(3.6, 1.55, 6.3), yaw: 0.55, pitch: -0.32, roll: 0 };
    g.audio.setReverb(1.3);
    g.audio.ambience({ wind: 0.5, rain: 0.9, room: 0.3 });
    const pen = g.audio.loop('pen', { pos: [bx + 1.0, 1.2, bz + 0.2], vol: 0.8, bus: 'enemy' });
    g.seq.during(2, (k) => { g.fade = 1 - k; });
    g.seq.during(14, (k) => {
      const c = p.camOverride;
      c.pos.set(lerp(3.6, 2.7, k), lerp(1.55, 1.35, k), lerp(6.3, 3.4, k));
      c.yaw = lerp(0.55, 0.5, k);
    });
    g.seq.after(4, () => g.fx.strike({ thunderDelay: 1.2 }));
    const tEnd = this.storyLines(['Bed check, 1:07.', 'He counts every bed. He counts yours.', '35 present.'], 2.5, 3.8);
    g.seq.after(tEnd - 0.5, () => { if (pen) pen.stop(0.3); });
    g.seq.during(1.5, (k) => { g.fade = k; }, () => {
      this.endScreen('caught', 'Present',
        'Three write-ups in one night. You never left the dorm. Every night at 1:07 he walks the hall, and every night he finds you exactly where you belong: present.',
        'Torn pages found: ' + g.pagesFound() + ' of 10.');
    }, tEnd);
  }

  // ------------------------------------------------------------ SECRET: write his name in the book
  secret() {
    const g = this.game;
    if (g.state !== 'play') return;
    this.beginCutscene();
    const e = g.enemy, p = g.player;
    e.stopPen();
    e.seatWriting = false;
    e.poseLock = true;
    const cam = g.camera;
    p.camOverride = { pos: cam.position.clone(), yaw: p.yaw, pitch: p.pitch, roll: 0 };
    const book = new THREE.Vector3(9.25, 0.82, 97.5);
    const yaw0 = p.yaw, pitch0 = p.pitch;
    const tyaw = Math.atan2(-(book.x - cam.position.x), -(book.z - cam.position.z));
    const tpitch = Math.atan2(book.y - cam.position.y, Math.hypot(book.x - cam.position.x, book.z - cam.position.z));
    g.seq.during(1.2, (k) => { p.camOverride.yaw = yaw0 + wrapAngle(tyaw - yaw0) * k; p.camOverride.pitch = lerp(pitch0, tpitch, k); });
    g.seq.after(1.3, () => {
      this.penSnd = g.audio.play('pen', { vol: 0.9, bus: 'ui' });
      g.ui.notebook('', true);
    });
    const lines = ['A.S.', 'Present.', 'He came back.'];
    g.seq.during(3.2, (k) => {
      const full = lines.join('\n'); const shown = full.slice(0, Math.floor(full.length * k));
      g.ui.notebook('<div class="hdr">ATTENDANCE</div>' + shown.split('\n').map((l) => `<div>${l}</div>`).join(''), true);
    }, null, 1.3);
    g.seq.after(5.6, () => { if (this.penSnd) this.penSnd.stop(0.3); g.ui.notebook(null, false); g.audio.duck(0.2, 1); });
    // he stands, slowly, and for once he is not looking at you
    g.seq.after(6.4, () => { for (const l of e.fig.legs) l.visible = true; g.audio.play('scrape', { pos: [e.pos.x, 0.3, e.pos.z], vol: 0.4, rate: 0.6 }); });
    g.seq.during(3.0, (k) => {
      e.root.position.y = -0.5 + 0.5 * k;
      e.headPitch = lerp(0.5, -0.15, k); e.headTilt = lerp(0.45, 0.02, k); e.headYaw = 0; e.writing = false;
      e.eyeOverride = lerp(0.3, 0, k);
      const c = p.camOverride;
      c.pitch = lerp(tpitch, 0.15, k);
      c.yaw = tyaw + wrapAngle(Math.atan2(-(e.pos.x - c.pos.x), -(e.pos.z - c.pos.z)) - tyaw) * k;
    }, null, 6.4);
    const tEnd = this.storyLines([
      'You write his name in the book, the way it should have been written that night.',
      'The pen stops. For the first time, he is not looking at you.',
      'He is looking out of the window, toward the gate.',
      'Outside, the gate swings open by itself.',
      'When you look back, the chair is empty. The book is open: 33 present. One went home.',
    ], 9.8, 4.2);
    const tGate = 9.8 + 4.2 * 3 + 0.5;
    g.seq.after(tGate, () => { g.audio.play('gate', { vol: 0.7 }); g.fx.setLamp(g.fx.lampList.find((l) => l.id === 'desk'), false, true); });
    g.seq.after(tGate + 1.2, () => { e.setActive(false); e.poseLock = false; e.eyeOverride = null; g.audio.duck(0.6, 3); });
    g.seq.after(tGate + 2.4, () => g.fx.strike({ thunderDelay: 2, thunderVol: 0.4 }));
    g.seq.during(2, (k) => { g.fade = k; }, () => {
      g.ambientOverride = undefined;
      this.endScreen('secret', 'He came back',
        'In the winter of 5710 a boy went home to see his sick mother and came back to a locked gate. The mashgiach had kept the key on his desk, and for seventy winters he counted that boy every night, unable to write him absent or present. You wrote him present. Nobody has to count anymore.',
        'Secret ending. Thank you for playing.');
    }, tEnd);
  }
}
