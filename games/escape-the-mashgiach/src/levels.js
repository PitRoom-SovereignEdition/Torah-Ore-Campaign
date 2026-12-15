// The five chapters. Each level is data (map built with a small grid helper, zones, lighting,
// audio) plus scripts: setup, per-frame update and hooks used by the world, enemy and director.
import * as THREE from 'three';
import { F } from './flags.js';
import { setShelf } from './props.js';
import { itemMesh } from './fx.js';
import { mat } from './materials.js';
import { clamp, lerp, rand, pick, chance, shuffle, wrapAngle } from './util.js';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

class Grid {
  constructor(W, H, fill = '#') { this.W = W; this.H = H; this.a = []; for (let z = 0; z < H; z++) this.a.push(new Array(W).fill(fill)); }
  ok(x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.H; }
  set(x, z, c) { if (this.ok(x, z)) this.a[z][x] = c; }
  get(x, z) { return this.ok(x, z) ? this.a[z][x] : ' '; }
  rect(x0, z0, x1, z1, c) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, z, c); }
  rows() { return this.a.map((r) => r.join('')); }
}

// ------------------------------------------------------------------ story: the torn pages
export const PAGES = [
  { id: 1, text: 'Bed check, 11:00 at night. All present. 34 boys. Lights out.' },
  { id: 2, text: 'Bed check, 1:07. 34 present. I counted 34. There are 33 beds.' },
  { id: 3, text: 'The boy A.S. asked permission to go home tonight. His mother is ill. I told him: after Shacharis. He did not ask again.' },
  { id: 4, text: 'His bed was empty at the 1:07 count. I wrote him up. I locked the front gate myself, as I always do, and put the key on my desk.' },
  { id: 5, text: 'I heard the gate rattle a little after one. I did not go down. I thought: let him learn. Let him wait outside until morning.' },
  { id: 6, text: 'It was the coldest night of that winter. The pipes froze in the kitchen. The boys said they could hear knocking. I said it was the pipes.' },
  { id: 7, text: 'They found him at dawn, outside our gate. He had only gone to see his mother, and he came back. The key was on my desk the whole night.' },
  { id: 8, text: 'Attendance, every night since: 34 present. I count him. I will always count him. I cannot write him absent and I cannot write him present.' },
  { id: 9, text: 'I have written up every boy who was out of bed after lights out, for seventy winters. None of them were him. None of them came back late enough.' },
  { id: 10, text: 'If you are reading this, write his name in the book. Write that he came back. Then I can stop counting.' },
];
export function pageHTML(id, g) {
  const p = PAGES.find((q) => q.id === id);
  return `<h3>Torn attendance page &middot; ${id} of 10</h3><p class="hand">${p.text}</p><p style="font:12px system-ui;color:#6b6250;margin-top:14px">Found ${g.pagesFound()} of 10 pages.</p>`;
}

// ------------------------------------------------------------------ shared helpers
const lit = (g, x, z) => g.fx.litAt(x, z) > 0.35;

function addTornPage(g, id, x, z, y = 0.01) {
  if (g.store.data.pages.includes(id)) return null;
  return g.fx.addPickup({
    kind: 'page', x, z, y, glint: true, label: 'Torn page',
    onTake: (gg) => {
      gg.store.addPage(id);
      gg.audio.play('paper', { vol: 0.6 });
      gg.ui.showPaper(pageHTML(id, gg));
      gg.ui.toast('Torn page ' + gg.pagesFound() + ' / 10');
      gg.phone.dirty = true;
    },
  });
}
function addNote(g, x, z, y, html, label = 'Read', ry) {
  return g.fx.addPickup({ kind: 'sheet', x, z, y, ry, keep: true, label, onUse: (gg) => { gg.ui.showPaper(html); gg.audio.play('paper', { vol: 0.4 }); } });
}
function addCharger(g, m) {
  if (!m) return;
  g.fx.addPickup({ kind: 'charger', x: m.x + 0.5, z: m.z + 0.5, glint: true, label: 'Take the power bank', onTake: (gg) => { gg.phone.addBattery(40); gg.audio.play('pickup', { vol: 0.5 }); gg.ui.say('A power bank. Your battery climbs to ' + Math.ceil(gg.phone.battery) + '%.', 3); } });
}
function scatterThrowables(g, w) {
  const add = (kind, m, lbl) => g.fx.addPickup({ kind, x: m.x + 0.5 + rand(-0.2, 0.2), z: m.z + 0.5 + rand(-0.2, 0.2), label: lbl });
  for (const m of w.markerAll('h')) add('cup', m, 'Pick up a plastic cup');
  for (const m of w.markerAll('g')) add('negel', m, 'Pick up the negel vasser cup');
  for (const m of w.markerAll('j')) add('shoe', m, 'Pick up a shoe');
  addCharger(g, w.marker('8'));
}
// A notice on the wall next to the open cell (x,z).
function wallNotice(w, x, z, text, y = 1.55) {
  for (const [dx, dz] of DIRS4) {
    const f = w.fl(x + dx, z + dz);
    if ((f & F.WALL) && !(f & F.WINDOW)) {
      w.addLabel({ kind: 'notice', text, fx: x + 0.5 + dx * 0.5 - dx * 0.012, fz: z + 0.5 + dz * 0.5 - dz * 0.012, nx: -dx, nz: -dz, y, w: 0.46, h: 0.17 });
      return true;
    }
  }
  console.warn('notice not placed: ' + text + ' at ' + x + ',' + z);
  return false;
}
function onExit(g, w) {
  const p = g.player.pos;
  return (w.fl(Math.floor(p.x), Math.floor(p.z)) & F.EXIT) !== 0;
}
function tip(g, L, key, desktop, touch, dur = 5) {
  if (L.tips[key]) return;
  L.tips[key] = true;
  g.ui.say(g.input.touch ? touch : desktop, dur);
}
function nameList(g, extraMark) {
  const names = ['Avi', 'Baruch', 'Chaim', 'Dovid', 'Eli', 'Gedalya', 'Hillel', 'Yaakov', 'Moshe', 'Nosson', 'Pinchas', 'Reuven', 'Shimon', 'Shloimy', 'Tzvi', 'Yehuda'];
  const me = g.playerName();
  const rows = names.slice(0, 7).map((n) => `<tr><td>${n}</td><td>present</td></tr>`);
  rows.splice(4, 0, `<tr><td><b>${me}</b></td><td class="x">${extraMark}</td></tr>`);
  return rows.join('');
}

// ================================================================== LEVEL 1: THE DORM
function mapL1() {
  const G = new Grid(46, 18);
  G.rect(1, 8, 41, 9, '.');
  G.set(0, 8, 'W'); G.set(0, 9, 'W'); G.set(1, 9, 'K');
  for (let i = 0; i < 6; i++) {
    const x0 = 1 + 7 * i;
    G.rect(x0, 1, x0 + 5, 6, '.');
    G.set(x0 + 2, 7, 'D');
    G.set(x0 + 2, 0, 'W'); G.set(x0 + 3, 0, 'W');
    G.rect(x0, 11, x0 + 5, 16, '.');
    G.set(x0 + 3, 10, 'D');
    if (i < 5) { G.set(x0 + 2, 17, 'W'); G.set(x0 + 3, 17, 'W'); }
  }
  // north rooms A-E: four beds, table, closet, curtain
  const bedTypes = [['B', 'B', 'b', 'b'], ['b', 'b', 'B', 'b'], ['b', 'B', 'b', 'b'], ['b', 'b', 'b', 'B'], ['B', 'b', 'b', 'b']];
  for (let i = 0; i < 5; i++) {
    const x0 = 1 + 7 * i, t = bedTypes[i];
    G.rect(x0, 1, x0, 2, t[0]); G.rect(x0 + 5, 1, x0 + 5, 2, t[1]);
    G.rect(x0, 4, x0, 5, t[2]); G.rect(x0 + 5, 4, x0 + 5, 5, t[3]);
    G.rect(x0 + 2, 3, x0 + 3, 3, 'T');
    G.set(x0 + 5, 6, 'C');
    G.set(x0 + 3, 1, 'K');
  }
  // room F: the madrich's room
  G.rect(36, 1, 36, 2, 'B');
  G.rect(39, 1, 41, 1, '=');
  G.set(41, 6, 'C');
  G.set(36, 5, 'O'); G.set(36, 6, 'O');
  // south: washroom
  G.rect(1, 16, 4, 16, 'Q');
  G.set(6, 12, '#'); G.set(6, 13, 'K'); G.set(6, 14, '#'); G.set(6, 15, 'K'); G.set(6, 16, '#');
  // south bedrooms 2-5: three beds each
  const sTypes = [['b', 'b', 'b'], ['b', 'B', 'b'], ['b', 'b', 'B'], ['B', 'b', 'b']];
  for (let i = 1; i <= 4; i++) {
    const x0 = 1 + 7 * i, t = sTypes[i - 1];
    G.rect(x0, 12, x0, 13, t[0]); G.rect(x0 + 5, 12, x0 + 5, 13, t[1]); G.rect(x0, 15, x0, 16, t[2]);
    G.set(x0 + 5, 16, 'C');
    G.rect(x0 + 2, 14, x0 + 3, 14, 'T');
    G.set(x0 + 2, 16, 'K');
  }
  // south room 6: linen store
  G.set(36, 12, 'C'); G.set(36, 13, 'C'); G.set(41, 12, 'C');
  G.rect(38, 16, 40, 16, 'Y');
  // stairwell
  G.rect(43, 7, 44, 10, '.');
  G.set(42, 8, 'L');
  G.set(44, 8, 'X'); G.set(44, 9, 'X'); G.set(44, 10, 'X');
  G.set(45, 8, 'W');
  // markers
  G.set(2, 2, '@');
  G.set(41, 9, 'M');
  G.set(5, 15, '1'); G.set(16, 3, '2'); G.set(40, 14, '3');
  G.set(26, 2, '6'); G.set(37, 15, '7');
  G.set(12, 6, '8');
  G.set(6, 9, 'h'); G.set(20, 8, 'h'); G.set(34, 9, 'h'); G.set(3, 12, 'h');
  G.set(18, 8, 'j'); G.set(26, 9, 'j'); G.set(33, 9, 'j'); G.set(12, 9, 'j');
  return G.rows();
}

const L1 = {
  id: 1, numeral: 'Chapter I', name: 'THE DORM', subtitle: '1:07 AM', clock: 67,
  map: mapL1,
  floor: 'wood', wall: 'plaster', ceil: 3.0,
  zones: [
    { x0: 1, z0: 8, x1: 41, z1: 9, floor: 'tilePattern' },
    { x0: 1, z0: 11, x1: 6, z1: 16, floor: 'kitchenFloor', wall: 'kitchenTile' },
    { x0: 42, z0: 7, x1: 45, z1: 10, floor: 'stoneFloor', wall: 'stone' },
  ],
  fog: 0.085, ambient: 0.17, flashlight: 11,
  audio: { wind: 0.5, rain: 0.9, room: 0.3, reverb: 1.3 },
  lightning: [32, 65], knocks: true, counterStyle: 'sinks', startYaw: Math.PI, minBattery: 45,
  patrolStart: 0, enemyAvoidExit: true,
  menuCam: [2.6, 8.95, -Math.PI / 2],
  isLit: lit,
  lamps: () => [
    ...[6, 16, 26, 36].map((x) => ({ x, z: 9, y: 2.72, int: 2.6, range: 9, group: 'hall' })),
    { x: 41.9, z: 8.5, y: 2.45, color: 0x3cff6a, int: 0.35, range: 3.5, noBulb: true, glow: 0.35, id: 'exitSign' },
  ],
  prebuild(w, g) {
    wallNotice(w, 2, 9, 'LIGHTS OUT 11:00');
    wallNotice(w, 13, 8, 'BED CHECK NIGHTLY');
    wallNotice(w, 30, 9, 'NO PHONES IN THE DORM');
    wallNotice(w, 41, 8, 'STAIRWELL: STAFF KEY');
    wallNotice(w, 3, 11, 'SINKS: NEGEL VASSER');
  },
  patrol() {
    const pts = [];
    for (let i = 5; i >= 0; i--) {
      const x0 = 1 + 7 * i;
      pts.push({ x: x0 + 2, z: 8 });
      pts.push(i === 5 ? { x: 39, z: 3, act: 'write', dur: 5 } : { x: x0 + 2, z: 5, act: 'bedcheck' });
      pts.push({ x: x0 + 3, z: 9 });
      pts.push(i === 0 ? { x: 3, z: 13, act: 'look', dur: 3 } : i === 5 ? { x: 39, z: 13, act: 'look', dur: 2.5 } : { x: x0 + 3, z: 13, act: 'bedcheck' });
    }
    pts.push({ x: 2, z: 8, act: 'wait', dur: 7 }, { x: 14, z: 9 }, { x: 27, z: 8, act: 'wait', dur: 6 }, { x: 40, z: 9, act: 'wait', dur: 4 });
    return pts;
  },
  setup(g, w, L) {
    L.startBattery = g.phone.battery;
    L.tips = {};
    L.shoes = false; L.key = false;
    const cands = ['1', '2', '3'].map((c) => w.marker(c)).filter(Boolean);
    const sm = pick(cands);
    g.fx.addPickup({
      kind: 'shoes', x: sm.x + 0.5, z: sm.z + 0.5, glint: true, label: 'Your shoes',
      onTake: (gg) => { gg.L.shoes = true; gg.audio.play('cloth', { vol: 0.5 }); gg.ui.say('Your shoes. You pull them on. Your steps will be louder now.', 4); L1.objective(gg); },
    });
    for (const m of cands) if (m !== sm) g.fx.addPickup({ kind: 'shoe', x: m.x + 0.5, z: m.z + 0.5, label: 'A shoe (not yours)' });
    g.fx.addPickup({
      kind: 'key', x: 41.55, z: 1.45, y: 0.8, glint: true, label: 'Stairwell key',
      onTake: (gg) => { gg.L.key = true; gg.audio.play('keys', { vol: 0.35 }); gg.ui.say('The stairwell key. It is cold.', 3); L1.objective(gg); },
    });
    addNote(g, 40.3, 1.5, 0.8, `<h3>Madrich duty sheet</h3><p>Night duty: check stairwell door is locked. Key stays on the desk. <b>Do not</b> let anyone use the back stairs after lights out.</p><table>${nameList(g, 'not in bed 1:07')}</table>`, 'Read the duty sheet');
    const door = w.doors.find((d) => d.ch === 'L');
    door.lockedLabel = 'Stairwell door';
    door.onTryLocked = (d, gg) => {
      if (gg.L.key) { gg.world.unlockDoor(d); gg.world.setDoor(d, true, { by: 'player' }); gg.ui.say('The key turns.', 2); return true; }
      gg.audio.play('rattle', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 0.6 }); gg.noise(d.x + 0.5, d.z + 0.5, 4, 'door');
      gg.ui.say('Locked. The madrich keeps the stairwell key in his room at this end.', 3.5);
      return true;
    };
    addTornPage(g, 1, 26.5, 2.5);
    addTornPage(g, 2, 37.5, 15.5);
    scatterThrowables(g, w);
    // negel vasser cups by a few of the beds
    for (const s of shuffle(w.hides.filter((h) => h.type === 'bed' && h.fronts.length)).slice(0, 5)) {
      const f = s.fronts[0];
      g.fx.addPickup({ kind: 'negel', x: f.x + 0.5 + rand(-0.2, 0.2), z: f.z + 0.5 + rand(-0.2, 0.2), label: 'Pick up the negel vasser cup' });
    }
    // one of the sleepers is not a bochur
    const outside = (w.sleepers || []).filter((s) => s.x > 8);
    const fake = pick(outside);
    if (fake) {
      fake.fake = true;
      fake.lump.scale.z *= 1.25;
      fake.lump.position.y += 0.05;
      L.fake = fake;
    }
    // opening: the power cuts, footsteps, a text
    const hall = g.fx.lampsWhere((l) => l.group === 'hall');
    g.seq.after(0.9, () => { for (const l of hall) g.fx.setLamp(l, false); g.audio.play('switch', { vol: 0.5 }); if (g.audio.amb && g.audio.amb.hum) g.audio.amb.hum.s.stop(0.3); });
    g.seq.after(3.0, () => g.phone.text('Shloimy', 'Mashgiach went home at 11. Who is in the hallway?'));
    g.seq.after(8.5, () => L1.objective(g));
    g.seq.after(16, () => g.phone.text('Shloimy', "I'm home this week remember. Get out of there before Shacharis. Back stairs, beis medrash, kitchen, basement door. Don't let him see your light."));
    g.seq.after(12, () => tip(g, L, 'light', 'F turns the phone light on and off. He sees the light from far away.', 'LIGHT turns the phone light on and off. He sees it from far away.'));
    g.seq.after(24, () => tip(g, L, 'crouch', 'C or Ctrl to crouch. Quiet steps. Bochurim sleeping nearby wake up if you are loud.', 'CROUCH for quiet steps. Sleeping bochurim wake up if you are loud.'));
    g.phone.raised = true;
    g.seq.after(5.5, () => { if (g.phone.raised) g.phone.toggleRaise(); });
  },
  objective(g) {
    const L = g.L;
    if (L.shoes && L.key) g.setObjective('Unlock the stairwell door at the far end of the hall.');
    else if (L.key) g.setObjective('Find your shoes. You left them somewhere on this floor.');
    else if (L.shoes) g.setObjective("Get the stairwell key from the madrich's room (last room, far end of the hall).");
    else g.setObjective("Find your shoes, then the stairwell key in the madrich's room at the far end. Don't wake anyone.");
  },
  update(g, dt, L) {
    const p = g.player, w = g.world;
    if (onExit(g, w)) {
      if (!L.shoes) {
        if (!L.sockMsg || g.time - L.sockMsg > 6) { L.sockMsg = g.time; g.ui.say('Not in socks. It is freezing outside. Find your shoes first.', 4); }
        p.pos.x = Math.min(p.pos.x, 43.9);
      } else g.completeLevel();
    }
    // tips
    if (!L.tips.hide) for (const h of w.hides) { if (Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 2) { tip(g, L, 'hide', 'E to hide. Hold SPACE to hold your breath when he is right outside.', 'USE to hide. Hold BREATH when he is right outside.', 6); break; } }
    if (!L.tips.keys && g.enemy.distToPlayer < 14 && L.t > 30) tip(g, L, 'keys', 'Listen for his keys. When the keys stop, he is close.', 'Listen for his keys. When the keys stop, he is close.', 5);
    // the fake sleeper turns its head when you shine the light on it
    const f = L.fake;
    if (f && f.state !== 'gone' && !L.fakeDone && g.phone.lightOn && !p.hidden) {
      const d = Math.hypot(f.headPos.x - p.pos.x, f.headPos.z - p.pos.z);
      if (d < 3.2) {
        const cam = g.camera;
        const v = new THREE.Vector3().subVectors(f.headPos, cam.position).normalize();
        const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
        if (v.dot(fw) > 0.88 && g.director.majorReady(0.6)) { L.fakeDone = true; g.director.scripted('fakeSleeper', { s: f }); }
      }
    }
  },
};

// ================================================================== LEVEL 2: THE BEIS MEDRASH
function mapL2() {
  const G = new Grid(40, 28);
  G.rect(1, 1, 29, 20, '.');
  for (const x of [3, 4, 9, 10, 19, 20, 25, 26]) G.set(x, 0, 'W');
  for (const z of [4, 5, 10, 11, 16, 17]) G.set(0, z, 'W');
  G.rect(13, 1, 16, 1, 'A');
  G.rect(13, 9, 16, 11, 'J');
  for (const [bx0, bx1] of [[3, 6], [8, 11], [18, 21], [23, 26]]) for (const u0 of [3, 7, 11, 15]) {
    G.rect(bx0, u0, bx1, u0, 'S'); G.rect(bx0, u0 + 1, bx1, u0 + 1, 'T'); G.rect(bx0, u0 + 2, bx1, u0 + 2, 'S');
  }
  for (const [x, z] of [[12, 4], [17, 4], [12, 15], [17, 15], [28, 3], [28, 9], [28, 15], [14, 18], [15, 18], [12, 7]]) G.set(x, z, 'H');
  for (const z of [7, 8, 13, 14]) G.set(1, z, 'R');
  for (const x of [4, 5, 12, 17, 25, 26]) G.set(x, 20, 'R');
  // shiur room
  G.rect(31, 1, 38, 7, '.'); G.set(30, 4, 'D'); G.set(39, 3, 'W'); G.set(39, 4, 'W');
  G.rect(33, 3, 36, 4, 'T'); G.rect(33, 2, 36, 2, 'S'); G.rect(33, 5, 36, 5, 'S'); G.set(32, 6, 'H');
  // gabbai's office
  G.rect(31, 9, 38, 13, '.'); G.set(30, 11, 'D');
  G.rect(35, 9, 37, 9, '='); G.rect(38, 10, 38, 12, 'O'); G.set(31, 13, 'C');
  // fuse room + east stairwell
  G.rect(31, 15, 34, 20, '.'); G.set(30, 17, 'D');
  G.set(35, 17, 'L');
  G.rect(36, 16, 38, 18, '.'); G.set(38, 16, 'X'); G.set(38, 17, 'X'); G.set(38, 18, 'X'); G.set(39, 17, 'W');
  // vestibule with coats
  G.rect(1, 22, 29, 26, '.');
  G.set(8, 21, 'd'); G.set(22, 21, 'd');
  for (const x of [3, 4, 12, 13, 16, 17, 26, 27]) G.set(x, 22, 'R');
  for (const x of [5, 6, 10, 11, 19, 20, 24, 25]) G.set(x, 26, 'R');
  G.set(15, 27, 'L');
  // markers
  G.set(15, 25, '@');
  G.set(37, 6, 'k'); G.set(34, 10, 'm'); G.set(14, 12, 'n'); G.set(2, 24, 'r'); G.set(2, 2, 's'); G.set(28, 18, 'q');
  G.set(37, 2, '6'); G.set(33, 12, '7');
  G.set(28, 19, '8');
  G.set(9, 2, 'h'); G.set(20, 18, 'h'); G.set(28, 10, 'h'); G.set(12, 24, 'h'); G.set(2, 19, 'h');
  G.set(16, 2, 'g');
  return G.rows();
}
const DISGUISE = [{ x: 24, z: 25, ox: 0, oz: 0.25, yaw: 0 }, { x: 2, z: 8, ox: -0.25, oz: 0, yaw: -Math.PI / 2 }, { x: 5, z: 19, ox: 0, oz: 0.25, yaw: 0 }];

const L2 = {
  id: 2, numeral: 'Chapter II', name: 'THE BEIS MEDRASH', subtitle: '1:41 AM', clock: 101,
  map: mapL2,
  floor: 'wood', wall: 'stone', ceil: 3.2,
  zones: [
    { x0: 1, z0: 1, x1: 29, z1: 20, ceil: 6 },
    { x0: 1, z0: 22, x1: 29, z1: 26, floor: 'stoneFloor', ceil: 3.0 },
    { x0: 31, z0: 15, x1: 38, z1: 20, floor: 'concrete', wall: 'plaster', ceil: 2.8 },
    { x0: 31, z0: 1, x1: 38, z1: 13, wall: 'plaster', ceil: 3.0 },
  ],
  fog: 0.075, ambient: 0.2, flashlight: 11,
  audio: { wind: 0.7, rain: 1, room: 0.4, reverb: 3.2 },
  lightning: [28, 55], knocks: true, startYaw: 0, minBattery: 40,
  enemyAvoidExit: true,
  isLit: lit,
  lamps: () => [
    { x: 6.5, z: 4.5, y: 4.6, int: 9, range: 13, on: false, group: 'p' }, { x: 6.5, z: 13.5, y: 4.6, int: 9, range: 13, on: false, group: 'p' },
    { x: 22.5, z: 4.5, y: 4.6, int: 9, range: 13, on: false, group: 'p' }, { x: 22.5, z: 13.5, y: 4.6, int: 9, range: 13, on: false, group: 'p' },
    { x: 14.5, z: 6, y: 4.8, int: 8, range: 12, on: false, group: 'p' }, { x: 14.5, z: 16, y: 4.8, int: 8, range: 12, on: false, group: 'p' },
    { x: 34.5, z: 4, y: 2.6, int: 3, range: 8, on: false, group: 'p' }, { x: 34.5, z: 11, y: 2.6, int: 3, range: 8, on: false, group: 'p' },
    { x: 32.5, z: 17.5, y: 2.5, int: 2.5, range: 7, on: false, group: 'p' },
    { x: 8.5, z: 24, y: 2.7, int: 3, range: 8, on: false, group: 'p' }, { x: 22.5, z: 24, y: 2.7, int: 3, range: 8, on: false, group: 'p' },
    { x: 34.95, z: 16.6, y: 2.3, color: 0xff4030, int: 0.3, range: 3, noBulb: true, glow: 0.3, id: 'lockLight' },
  ],
  prebuild(w) {
    // hats left on the tables and benches
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const cells = [];
    for (let z = 0; z < w.H; z++) for (let x = 0; x < w.W; x++) if (w.ch(x, z) === 'T' && z < 20) cells.push([x, z]);
    for (const [x, z] of shuffle(cells).slice(0, 14)) {
      e.set(0, w.rng() * 6.28, 0); q.setFromEuler(e);
      w.instanced.hats.push(m.compose(new THREE.Vector3(x + 0.5 + (w.rng() - 0.5) * 0.4, 0.78, z + 0.5), q, new THREE.Vector3(1, 1, 1)).clone());
    }
    wallNotice(w, 2, 21 - 0, 'QUIET: NIGHT SEDER');
    wallNotice(w, 29, 6, 'SHIUR ROOM');
    wallNotice(w, 29, 12, 'GABBAI');
    wallNotice(w, 9, 22, 'LOST & FOUND: HATS, COATS');
    wallNotice(w, 21, 26, 'DOORS LOCK AT 11');
    wallNotice(w, 34, 20, 'STAIRWELL DOOR: ELECTRIC');
  },
  patrol() {
    return [
      { x: 14, z: 19, act: 'wait', dur: 6 }, { x: 2, z: 19 }, { x: 2, z: 2 }, { x: 14, z: 3, act: 'look', dur: 3 }, { x: 28, z: 2 },
      { x: 37, z: 4, act: 'look', dur: 3 }, { x: 35, z: 10, act: 'write', dur: 6 }, { x: 33, z: 18, act: 'look', dur: 3 }, { x: 28, z: 19 },
      { x: 27, z: 24 }, { x: 15, z: 24, act: 'wait', dur: 5 }, { x: 5, z: 24 }, { x: 14, z: 13, act: 'look', dur: 3 }, { x: 22, z: 10, act: 'wait', dur: 8 },
    ];
  },
  enemyStart(w) { return { x: 24, z: 25 }; },
  setup(g, w, L) {
    L.startBattery = g.phone.battery;
    L.tips = {}; L.fuses = 0; L.inserted = 0; L.power = false;
    // fuses: three of six places
    const cands = shuffle(['k', 'm', 'n', 'r', 's', 'q'].map((c) => w.marker(c)).filter(Boolean));
    for (const m of cands.slice(0, 3)) {
      g.fx.addPickup({ kind: 'fuse', x: m.x + 0.5, z: m.z + 0.5, glint: true, label: 'Take the fuse', onTake: (gg) => { gg.L.fuses++; gg.audio.play('pickup', { vol: 0.5 }); gg.ui.say('A fuse. (' + (gg.L.fuses + gg.L.inserted) + ' of 3)', 2.5); L2.objective(gg); } });
    }
    // fuse box
    const fb = w.marker('f') || { x: 31, z: 15 };
    const box = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.14), mat('metal'));
    body.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(body.geometry.attributes.position.count * 3).fill(0.7), 3));
    box.add(body);
    box.position.set(31.5, 1.45, 15.07);
    w.group.add(box);
    L.fuseBox = box;
    w.addInteractable({
      id: 'fusebox', kind: 'fusebox', pos: new THREE.Vector3(31.5, 1.45, 15.2), radius: 0.6,
      get hold() { return g.L.fuses > 0 ? 1.2 : 0; },
      label: (gg) => (gg.L.power ? null : gg.L.fuses > 0 ? 'Put a fuse in (' + gg.L.inserted + '/3)' : 'Fuse box (' + gg.L.inserted + '/3 fuses)'),
      use: (gg) => {
        if (gg.L.fuses <= 0) { gg.ui.say('Three empty fuse slots. The gabbai keeps spares all over the building.', 3.5); return; }
        gg.L.fuses--; gg.L.inserted++;
        gg.audio.play('switch', { pos: [31.5, 1.4, 15.2], vol: 0.6 });
        gg.noise(31.5, 15.5, 5, 'door');
        if (gg.L.inserted >= 3) L2.powerOn(gg); else L2.objective(gg);
      },
    });
    const door = w.doors.find((d) => d.ch === 'L' && d.x === 35);
    door.lockedLabel = 'Stairwell door (no power)';
    door.lockMsg = 'The door has an electric lock. No power.';
    const back = w.doors.find((d) => d.ch === 'L' && d.x === 15);
    back.lockedLabel = 'Locked'; back.lockMsg = 'The way you came in. It locked behind you.';
    // him, among the coats
    const sp = pick(DISGUISE);
    const e = g.enemy;
    e.pos.set(sp.x + 0.5 + sp.ox, 0, sp.z + 0.5 + sp.oz);
    e.yaw = sp.yaw; e.headPitch = 0.35; e.headTilt = 0.6;
    e.disguise = true; e.disguiseMax = rand(55, 85); e.stateT = 0;
    e.onDisguiseEnd = () => { e.headPitch = 0; if (!L.tips.coat) { L.tips.coat = true; } };
    L.disguiseSpot = sp;
    addTornPage(g, 3, 37.5, 2.5);
    addTornPage(g, 4, 33.5, 12.5);
    scatterThrowables(g, w);
    addNote(g, 36.4, 9.5, 0.8, `<h3>Night seder attendance</h3><table>${nameList(g, 'absent')}</table><p style="font-size:13px;margin-top:8px">Spare fuses: shiur room, bimah, office, front hall. Do not leave them in the fuse box.</p>`, 'Read the attendance sheet');
    // murmured learning from the empty shiur room
    if (g.audio.ready) L.murmur = g.audio.murmur([34.5, 1.3, 4], 4);
    g.seq.after(2.5, () => g.phone.text('Shloimy', 'The stairwell door by the shiur room is electric. Beis medrash power is on its own fuse box. The gabbai hides spare fuses everywhere.'));
    g.seq.after(6, () => L2.objective(g));
    g.seq.after(28, () => g.phone.text('Unknown', 'You were not at night seder either.'));
  },
  objective(g) {
    const L = g.L;
    if (L.power) g.setObjective('The stairwell door is unlocked. East side, past the fuse box. Go.');
    else g.setObjective('Find 3 fuses (' + (L.fuses + L.inserted) + '/3 found) and put them in the fuse box by the east stairwell.');
  },
  powerOn(g) {
    const L = g.L, w = g.world;
    L.power = true;
    g.audio.play('switch', { pos: [31.5, 1.4, 15.2], vol: 1 });
    g.audio.play('hum', { vol: 0.6 });
    g.addShake(0.2);
    const lamps = g.fx.lampsWhere((l) => l.group === 'p');
    lamps.forEach((l, i) => g.seq.after(0.15 * i + 0.3, () => { g.fx.setLamp(l, true); g.audio.play('tick', { pos: [l.x, l.y, l.z], vol: 0.3 }); }));
    const door = w.doors.find((d) => d.ch === 'L' && d.x === 35);
    g.seq.after(1.4, () => {
      w.unlockDoor(door);
      g.audio.play('click', { pos: [35.5, 1.1, 17.5], vol: 0.8 });
      const ll = g.fx.lampList.find((l) => l.id === 'lockLight'); if (ll) ll.color.setHex(0x3cff6a), ll.sprite.material.color.setHex(0x3cff6a);
      g.ui.say('The lights come on. Somewhere a lock buzzes open.', 4);
      L2.objective(g);
    });
    g.noise(31.5, 15.5, 30, 'clatter');
  },
  update(g, dt, L) {
    const p = g.player;
    if (onExit(g, g.world)) g.completeLevel();
    // the murmur stops the moment you step into the shiur room
    const inShiur = p.pos.x > 31 && p.pos.z < 8;
    if (L.murmur && inShiur) {
      L.murmur.stop(0.03); L.murmur = null; L.murmurStop = g.time;
      g.audio.duck(0.15, 0.2); g.seq.after(3.5, () => { g.audio.duck(1, 2); g.audio.play('thump', { pos: [36, 1, 6], vol: 0.6 }); });
      g.ui.say('The room is empty.', 3);
      g.director.fearBoost = Math.max(g.director.fearBoost, 0.45);
    }
    if (!L.murmur && L.murmurStop && !inShiur && g.time - L.murmurStop > 70 && g.audio.ready) { L.murmur = g.audio.murmur([34.5, 1.3, 4], 4); L.murmurStop = 0; }
    if (!L.tips.coat && !g.enemy.disguise && L.t > 5 && g.enemy.distToPlayer < 15 && g.enemy.visibleToPlayer) { L.tips.coat = true; g.ui.say('One of the coats was not a coat.', 4); }
  },
};

// ================================================================== LEVEL 3: KITCHEN & BASEMENT
function mapL3() {
  const G = new Grid(40, 30);
  G.rect(1, 1, 26, 12, '.');
  G.set(12, 0, 'W'); G.set(13, 0, 'W'); G.set(0, 4, 'W'); G.set(0, 5, 'W');
  G.rect(3, 1, 10, 1, 'Q'); G.rect(15, 1, 22, 1, 'Q');
  G.rect(6, 5, 11, 6, 'Q'); G.rect(16, 5, 21, 6, 'Q');
  G.rect(10, 12, 20, 12, 'Q');
  for (const [x, z] of [[2, 3], [12, 3], [13, 8], [23, 3], [8, 9], [19, 10], [24, 8], [4, 7], [14, 4]]) G.set(x, z, 'p');
  G.rect(2, 9, 3, 10, 'T'); G.rect(23, 6, 24, 6, 'T');
  // walk-in freezer
  G.set(27, 4, 'Z'); G.rect(28, 2, 32, 6, '.');
  for (const [x, z] of [[29, 2], [30, 2], [31, 2], [32, 3], [32, 4], [32, 5], [29, 6], [30, 6]]) G.set(x, z, 'Y');
  // pantry
  G.set(27, 10, 'D'); G.rect(28, 8, 32, 12, '.');
  for (const [x, z] of [[29, 8], [30, 8], [31, 8], [32, 8], [32, 10], [32, 11], [32, 12], [29, 12]]) G.set(x, z, 'Y');
  // stairs down
  G.set(6, 13, 'D'); G.rect(5, 14, 7, 16, '.');
  // basement
  G.rect(1, 17, 27, 28, '.');
  G.rect(1, 21, 22, 23, ',');
  for (const [x, z] of [[9, 19], [15, 19], [21, 19], [9, 26], [15, 26], [21, 26]]) G.set(x, z, '#');
  G.rect(11, 18, 13, 18, 'Y'); G.rect(17, 18, 19, 18, 'Y'); G.rect(11, 28, 13, 28, 'Y'); G.rect(17, 28, 19, 28, 'Y');
  G.set(1, 18, 'C'); G.set(1, 19, 'C'); G.set(27, 27, 'C');
  // exit room (electric back door)
  G.rect(1, 24, 3, 24, '#'); G.rect(4, 24, 4, 28, '#');
  G.rect(1, 25, 3, 28, '.');
  G.set(4, 26, 'L');
  G.set(1, 27, 'X'); G.set(2, 27, 'X'); G.set(1, 28, 'X'); G.set(2, 28, 'X');
  // generator room
  G.set(28, 20, 'D'); G.set(28, 26, 'D');
  G.rect(29, 17, 38, 28, '.');
  G.rect(34, 22, 35, 23, 'G');
  G.set(38, 19, 'Y'); G.set(38, 20, 'Y'); G.set(38, 21, 'Y');
  G.rect(30, 18, 31, 18, 'T');
  // markers
  G.set(14, 10, '@'); G.set(14, 24, 'M');
  G.set(31, 5, 'u'); G.set(30, 10, 'v'); G.set(37, 27, 'w'); G.set(25, 11, 'x');
  G.set(25, 2, '6'); G.set(30, 27, '7');
  G.set(2, 17, '8');
  G.set(4, 4, 'h'); G.set(24, 10, 'h'); G.set(10, 25, 'h'); G.set(33, 25, 'h');
  G.set(11, 2, 'g'); G.set(16, 2, 'g');
  return G.rows();
}

const L3 = {
  id: 3, numeral: 'Chapter III', name: 'THE KITCHEN AND THE BASEMENT', subtitle: '2:33 AM', clock: 153,
  map: mapL3,
  floor: 'kitchenFloor', wall: 'kitchenTile', ceil: 3.0,
  zones: [
    { x0: 28, z0: 2, x1: 32, z1: 6, floor: 'concrete', wall: 'concreteWall', ceil: 2.5 },
    { x0: 28, z0: 8, x1: 32, z1: 12, floor: 'concrete', wall: 'plaster', ceil: 2.7 },
    { x0: 5, z0: 14, x1: 7, z1: 16, floor: 'concrete', wall: 'concreteWall', ceil: 2.7 },
    { x0: 1, z0: 17, x1: 38, z1: 28, floor: 'concrete', wall: 'concreteWall', ceil: 2.7 },
  ],
  doorStyle: { L: 'metal' },
  fog: 0.09, ambient: 0.15, flashlight: 11,
  audio: { wind: 0.25, rain: 0.35, room: 0.6, reverb: 2.2 },
  lightning: [40, 80], indoorThunder: true, knocks: false, startYaw: 0, minBattery: 35,
  enemyAvoidExit: true,
  isLit: lit,
  lamps: () => [
    { x: 14.5, z: 20, y: 2.5, int: 3.5, range: 9, flicker: 0.25, group: 'base' },
    { x: 24.5, z: 26.5, y: 2.5, int: 2.5, range: 8, on: false, group: 'gen' },
    { x: 8.5, z: 27, y: 2.5, int: 2.5, range: 8, on: false, group: 'gen' },
    { x: 33.5, z: 19.5, y: 2.5, int: 3.5, range: 9, on: false, group: 'gen' },
    { x: 33.5, z: 26.5, y: 2.5, int: 3, range: 9, on: false, group: 'gen' },
    { x: 2.5, z: 26.5, y: 2.4, color: 0xff4030, int: 0.4, range: 3.5, noBulb: true, glow: 0.35, id: 'exitLight' },
  ],
  prebuild(w) {
    wallNotice(w, 26, 3, 'WALK-IN FREEZER');
    wallNotice(w, 5, 12, 'BASEMENT');
    wallNotice(w, 5, 25, 'BACK DOOR: ELECTRIC');
    wallNotice(w, 29, 22, 'GENERATOR: EAR PROTECTION');
    wallNotice(w, 26, 8, 'FLEISHIG');
    wallNotice(w, 1, 8, 'MILCHIG');
  },
  patrol() {
    return [
      { x: 14, z: 24, act: 'wait', dur: 6 }, { x: 25, z: 25 }, { x: 33, z: 20, act: 'look', dur: 3 }, { x: 33, z: 27 },
      { x: 25, z: 18 }, { x: 6, z: 15 }, { x: 6, z: 11 }, { x: 13, z: 3, act: 'look', dur: 3 }, { x: 25, z: 7 },
      { x: 29, z: 10, act: 'look', dur: 2.5 }, { x: 14, z: 9, act: 'wait', dur: 5 }, { x: 3, z: 6 }, { x: 6, z: 15 },
      { x: 3, z: 20 }, { x: 7, z: 25, act: 'wait', dur: 5 }, { x: 18, z: 27 },
    ];
  },
  setup(g, w, L) {
    L.startBattery = g.phone.battery;
    L.tips = {}; L.fuel = false; L.filled = false; L.running = false; L.pulls = 0;
    const cands = ['u', 'v', 'w', 'x'].map((c) => w.marker(c)).filter(Boolean);
    const fm = pick(cands);
    g.fx.addPickup({ kind: 'fuel', x: fm.x + 0.5, z: fm.z + 0.5, glint: true, label: 'Take the fuel can', onTake: (gg) => { gg.L.fuel = true; gg.audio.play('slide', { vol: 0.4 }); gg.ui.say('A fuel can. Heavy. It sloshes when you move.', 3); L3.objective(gg); } });
    const gen = w.generator;
    L.gen = gen;
    w.addInteractable({
      id: 'gen', kind: 'gen', pos: new THREE.Vector3(gen.x, 1.0, gen.z), radius: 1.0,
      hold: 0,
      label: (gg) => {
        const L = gg.L;
        if (L.running) return null;
        if (!L.filled) return L.fuel ? 'Fill the tank' : 'Generator';
        return 'Pull the starter cord';
      },
      use: (gg) => L3.useGen(gg),
    });
    const ex = w.doors.find((d) => d.ch === 'L');
    ex.lockedLabel = 'Back door (no power)'; ex.lockMsg = 'An electric roller door. It needs the generator.';
    addTornPage(g, 5, 25.5, 2.5);
    addTornPage(g, 6, 30.5, 27.5);
    scatterThrowables(g, w);
    g.seq.after(2.5, () => g.phone.text('Shloimy', 'Kitchen goes down to the basement. Back door is electric, runs off the generator in the back room. It is LOUD. Like, the whole building will hear it.'));
    g.seq.after(6, () => L3.objective(g));
    g.seq.after(20, () => tip(g, L, 'pots', 'Careful near the pots: walking into them makes a racket. Crouch to slip past.', 'Careful near the pots: walking into them makes a racket.'));
  },
  objective(g) {
    const L = g.L;
    if (L.running) g.setObjective('The back door is opening. West end of the basement. RUN.');
    else if (L.filled) g.setObjective('Start the generator. It will be loud. He will come.');
    else if (L.fuel) g.setObjective('Bring the fuel to the generator in the back room of the basement.');
    else g.setObjective('Find fuel for the generator: kitchen, pantry, freezer or basement.');
  },
  useGen(g) {
    const L = g.L;
    if (L.running) return;
    if (!L.filled) {
      if (!L.fuel) { g.ui.say('The tank is empty. There must be a fuel can somewhere.', 3); return; }
      if (L.filling) return;
      L.filling = true;
      g.player.frozen = true;
      g.ui.say('You pour the fuel in...', 2.5);
      g.audio.play('drip', { pos: [L.gen.x, 1, L.gen.z], vol: 0.7 });
      g.seq.during(2.6, (k) => { if (Math.random() < 0.08) g.audio.play('drip', { pos: [L.gen.x, 1, L.gen.z], vol: 0.5 }); }, () => {
        L.filled = true; L.filling = false; g.player.frozen = false; L3.objective(g);
        g.ui.say('The tank is full.', 2);
      });
      return;
    }
    L.pulls++;
    g.audio.play('pull', { pos: [L.gen.x, 1, L.gen.z], vol: 1 });
    g.noise(L.gen.x, L.gen.z, 9, 'clatter');
    if (L.pulls < 3) {
      g.audio.play('engine', { pos: [L.gen.x, 1, L.gen.z], vol: 0.5, rate: 0.6, delay: 0.2 });
      g.ui.say(L.pulls === 1 ? 'It coughs and dies.' : 'Almost. One more.', 2);
      return;
    }
    L.running = true;
    // a breath of silence, then the engine and, for a single frame, him
    if (g.director.majorReady(0.5) && g.director.scripted('generatorFlash', { then: () => L3.start(g) })) return;
    L3.start(g);
  },
  start(g) {
    if (g.L.started) return;
    g.L.started = true;
    const L = g.L, w = g.world;
    L.running = true;
    L.engine = g.audio.loop('engine', { pos: [L.gen.x, 1, L.gen.z], vol: 1.4, bus: 'sfx' });
    g.addShake(0.5);
    g.ui.say('The generator roars. Everyone in the building heard that.', 4);
    const lamps = g.fx.lampsWhere((l) => l.group === 'gen' || l.group === 'base');
    for (const l of lamps) { g.fx.setLamp(l, true); l.flick = 0; }
    g.noise(L.gen.x, L.gen.z, 80, 'generator');
    L.genNoiseT = 10;
    const ex = w.doors.find((d) => d.ch === 'L');
    g.seq.after(2.5, () => {
      w.unlockDoor(ex);
      w.setDoor(ex, true, { force: true, speed: 0.35 });
      g.audio.play('scrape', { pos: [ex.x + 0.5, 1, ex.z + 0.5], vol: 1 });
      const el = g.fx.lampList.find((l) => l.id === 'exitLight'); if (el) { el.color.setHex(0x3cff6a); el.sprite.material.color.setHex(0x3cff6a); }
    });
    L3.objective(g);
  },
  update(g, dt, L) {
    const p = g.player, w = g.world;
    if (onExit(g, w)) { if (L.engine) L.engine.stop(1.5); g.completeLevel(); }
    if (L.running) {
      L.gen.mesh.position.x = L.gen.x + (Math.random() - 0.5) * 0.012;
      L.genNoiseT -= dt;
      if (L.genNoiseT <= 0) { L.genNoiseT = 12; g.noise(L.gen.x, L.gen.z, 80, 'generator'); }
    }
    // the freezer
    const inFreezer = p.pos.x > 28 && p.pos.x < 33 && p.pos.z > 2 && p.pos.z < 7;
    if (inFreezer && !L.freezerDone && p.pos.x > 29.2 && g.director.majorReady(0.7)) { L.freezerDone = true; g.director.scripted('freezerDoor', { door: w.doors.find((d) => d.ch === 'Z') }); }
    if (!L.tips.water && (w.fl(Math.floor(p.pos.x), Math.floor(p.pos.z) + 1) & F.WATER)) tip(g, L, 'water', 'The flooded floor is loud. Every splash carries. The dry way round is longer.', 'The flooded floor is loud. Every splash carries.', 5);
  },
  onWriteup(g) { if (g.L.engine && !g.L.running) g.L.engine.stop(0.2); },
};

// ================================================================== LEVEL 4: THE OTZAR
let mazeInfo = null;
function mapL4(rng) {
  const N = 35;
  const G = new Grid(N, N, '#');
  const inRoom = (x, z) => x >= 28 && z >= 28;
  const vis = new Set();
  const K = (x, z) => x + ',' + z;
  for (let z = 1; z <= 33; z += 2) for (let x = 1; x <= 33; x += 2) if (inRoom(x, z)) vis.add(K(x, z));
  const stack = [[1, 1]]; vis.add(K(1, 1)); G.set(1, 1, '.');
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const nb = [];
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = x + dx, nz = z + dz;
      if (nx >= 1 && nz >= 1 && nx <= 33 && nz <= 33 && !vis.has(K(nx, nz))) nb.push([nx, nz, dx, dz]);
    }
    if (!nb.length) { stack.pop(); continue; }
    const [nx, nz, dx, dz] = nb[Math.floor(rng() * nb.length)];
    G.set(x + dx / 2, z + dz / 2, '.'); G.set(nx, nz, '.'); vis.add(K(nx, nz)); stack.push([nx, nz]);
  }
  // braid: open most dead ends so he cannot always corner you
  for (let z = 1; z <= 33; z += 2) for (let x = 1; x <= 33; x += 2) {
    if (inRoom(x, z)) continue;
    let open = 0; const walls = [];
    for (const [dx, dz] of DIRS4) {
      if (G.get(x + dx, z + dz) === '.') open++;
      else { const fx = x + 2 * dx, fz = z + 2 * dz; if (fx >= 1 && fz >= 1 && fx <= 33 && fz <= 33 && !inRoom(fx, fz)) walls.push([x + dx, z + dz]); }
    }
    if (open === 1 && walls.length && rng() < 0.55) { const [wx, wz] = walls[Math.floor(rng() * walls.length)]; G.set(wx, wz, '.'); }
  }
  G.rect(1, 1, 5, 5, '.');
  // reading clearings, spaced apart
  const spots = [];
  for (let tries = 0; tries < 400 && spots.length < 4; tries++) {
    const cx = 7 + 2 * Math.floor(rng() * 10), cz = 7 + 2 * Math.floor(rng() * 10);
    if (inRoom(cx + 2, cz + 2) || cx > 25 && cz > 25) continue;
    if (spots.some((s) => Math.abs(s.x - cx) + Math.abs(s.z - cz) < 12)) continue;
    spots.push({ x: cx, z: cz });
  }
  for (const s of spots) { G.rect(s.x - 1, s.z - 1, s.x + 1, s.z + 1, '.'); G.set(s.x, s.z, 'T'); }
  // shelves everywhere else
  for (let z = 1; z <= 33; z++) for (let x = 1; x <= 33; x++) if (G.get(x, z) === '#' && !inRoom(x, z)) G.set(x, z, rng() < 0.2 ? 'o' : 'O');
  // exit room
  G.rect(28, 28, 33, 33, '#'); G.rect(29, 29, 33, 33, '.');
  G.set(28, 31, 'L'); G.set(27, 31, '.');
  for (const [x, z] of [[32, 32], [33, 32], [32, 33], [33, 33]]) G.set(x, z, 'X');
  // a few windows on the outer wall
  for (const z of [3, 9, 15, 21]) if (G.get(1, z) === '.') G.set(0, z, 'W');
  for (const x of [9, 17, 25]) if (G.get(x, 1) === '.') G.set(x, 0, 'W');
  // dead ends far from the start for pages
  const dead = [];
  for (let z = 1; z <= 33; z += 2) for (let x = 1; x <= 33; x += 2) {
    if (G.get(x, z) !== '.' || x + z < 14 || inRoom(x, z)) continue;
    let open = 0; for (const [dx, dz] of DIRS4) { const c = G.get(x + dx, z + dz); if (c === '.' || c === 'T') open++; }
    if (open === 1) dead.push({ x, z });
  }
  shuffle(dead);
  G.set(2, 2, '@');
  G.set(17, 17, G.get(17, 17) === '.' ? 'M' : G.get(17, 17));
  if (G.get(17, 17) !== 'M') { for (let r = 1; r < 6; r++) { if (G.get(17 + r, 17) === '.') { G.set(17 + r, 17, 'M'); break; } } }
  const corridor = [];
  for (let z = 1; z <= 33; z += 2) for (let x = 1; x <= 33; x += 2) if (G.get(x, z) === '.' && x + z > 10 && !inRoom(x, z)) corridor.push({ x, z });
  shuffle(corridor);
  const take = (c) => { const p = corridor.pop(); if (p) G.set(p.x, p.z, c); };
  if (dead[0]) G.set(dead[0].x, dead[0].z, '6'); else take('6');
  if (dead[1]) G.set(dead[1].x, dead[1].z, '7'); else take('7');
  take('8'); take('h'); take('h'); take('h'); take('j');
  G.set(30, 30, 'g');
  mazeInfo = { spots };
  return G.rows();
}

const L4 = {
  id: 4, numeral: 'Chapter IV', name: 'THE OTZAR', subtitle: '3:30 AM', clock: 210,
  map: mapL4,
  floor: 'wood', wall: 'plaster', ceil: 3.3,
  zones: [{ x0: 28, z0: 28, x1: 34, z1: 34, floor: 'stoneFloor', wall: 'stone', ceil: 3.0 }],
  fog: 0.1, ambient: 0.13, flashlight: 10,
  audio: { wind: 0.4, rain: 0.6, room: 0.35, reverb: 0.9 },
  lightning: [45, 90], knocks: false, startYaw: -Math.PI * 0.75, minBattery: 35,
  shelfSpare: 40, enemyAvoidExit: true,
  isLit: lit,
  lamps: () => [
    ...(mazeInfo ? mazeInfo.spots : []).map((s) => ({ x: s.x + 0.5, z: s.z + 0.5, y: 1.05, int: 0.9, range: 5, noBulb: true, glow: 0.3, color: 0xffb870, flicker: 0.04 })),
    { x: 3, z: 3, y: 2.9, int: 1.6, range: 7 },
    { x: 31, z: 31, y: 2.7, int: 1.4, range: 7, on: false, id: 'exitLamp' },
  ],
  prebuild(w) {
    wallNotice(w, 2, 1, 'OTZAR: RETURN ALL SEFORIM');
    wallNotice(w, 1, 4, 'NO TALKING');
  },
  patrol(w) {
    const pts = [];
    for (const s of (mazeInfo ? mazeInfo.spots : [])) pts.push({ x: s.x + 1, z: s.z + 1, act: 'wait', dur: rand(3, 7) });
    for (const [x, z] of [[17, 17], [9, 25], [25, 9], [3, 17], [17, 3], [25, 25], [13, 13], [21, 21]]) {
      const c = w.nearestWalkable(x + 0.5, z + 0.5, 3);
      if (c) pts.push({ x: c.x, z: c.z });
    }
    return shuffle(pts);
  },
  setup(g, w, L) {
    L.startBattery = g.phone.battery;
    L.tips = {}; L.page = false; L.rearrangeT = rand(14, 22); L.shadowT = rand(25, 35); L.moves = 0;
    for (const m of Object.values(w.shelfMeshes || {})) m.frustumCulled = false;
    const spots = mazeInfo.spots.slice();
    // the attendance page goes on the table farthest from the start
    spots.sort((a, b) => (b.x + b.z) - (a.x + a.z));
    const ps = spots[0];
    L.pageSpot = ps;
    g.fx.addPickup({
      kind: 'sheet', x: ps.x + 0.5, z: ps.z + 0.5, y: 0.79, glint: true, label: 'The attendance page',
      onTake: (gg) => {
        gg.L.page = true;
        gg.audio.play('paper', { vol: 0.7 });
        gg.ui.showPaper(`<h3>Attendance &middot; tonight</h3><table>${nameList(gg, 'OUT OF BED &middot; 1:07 &middot; WRITTEN UP')}</table><p class="hand" style="margin-top:12px">${gg.playerName()} &mdash; 34th.</p>`);
        const d = gg.world.doors.find((q) => q.ch === 'L');
        gg.seq.after(1.5, () => {
          gg.world.unlockDoor(d);
          gg.audio.play('click', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 1 });
          const el = gg.fx.lampList.find((l) => l.id === 'exitLamp'); if (el) gg.fx.setLamp(el, true);
          gg.ui.say('Far off, in the corner of the otzar, a lock turns.', 4);
          L4.objective(gg);
        });
      },
    });
    const pg = spots.slice(1);
    const d = w.doors.find((q) => q.ch === 'L');
    d.lockedLabel = 'Locked door'; d.lockMsg = 'Locked. A note on it: ATTENDANCE FIRST.';
    const p6 = w.marker('6'), p7 = w.marker('7');
    if (p6) addTornPage(g, 7, p6.x + 0.5, p6.z + 0.5);
    if (p7) addTornPage(g, 8, p7.x + 0.5, p7.z + 0.5);
    for (const s of pg) addNote(g, s.x + 0.5, s.z + 0.5, 0.79, `<h3>Otzar sign-out card</h3><p>Every sefer returned. Every place accounted for. The shelves are counted every night, like the boys.</p>`, 'Read the card');
    scatterThrowables(g, w);
    g.seq.after(2.5, () => g.phone.text('Shloimy', 'Wait, the basement door goes up into the OTZAR? Nobody goes in there at night. The shelves are too close together.'));
    g.seq.after(5.5, () => L4.objective(g));
    g.seq.after(32, () => g.phone.text('Unknown', 'Page 34.'));
  },
  objective(g) {
    if (g.L.page) g.setObjective('A door unlocked in the far corner of the otzar. Get there.');
    else g.setObjective('Somewhere among the shelves is tonight’s attendance page. Your name is on it.');
  },
  canSeeCell(g, x, z) {
    const cam = g.camera.position, p = g.player;
    const cx = x + 0.5, cz = z + 0.5;
    const d = Math.hypot(cx - cam.x, cz - cam.z);
    if (d < 3) return true;
    if (d > 11) return false;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const dot = ((cx - cam.x) * fx + (cz - cam.z) * fz) / d;
    if (dot < 0.2) return false;
    // through the gaps you can see further than you think: check neighbours too
    return g.world.los(cam.x, cam.z, cx, cz) || g.world.los(cam.x, cam.z, cx + 0.45, cz) || g.world.los(cam.x, cam.z, cx - 0.45, cz) || g.world.los(cam.x, cam.z, cx, cz + 0.45) || g.world.los(cam.x, cam.z, cx, cz - 0.45);
  },
  // move one shelf somewhere the player is not looking, keeping every important place reachable
  rearrange(g) {
    const w = g.world, p = g.player, e = g.enemy;
    const isShelf = (x, z) => { const c = w.ch(x, z); return c === 'O' || c === 'o'; };
    const near = (x, z, q, r) => Math.hypot(x + 0.5 - q.x, z + 0.5 - q.z) < r;
    const okCell = (x, z) => x > 1 && z > 1 && x < 33 && z < 33 && !(x >= 27 && z >= 27) && !(x <= 6 && z <= 6) && !near(x, z, p.pos, 3) && !near(x, z, e.pos, 2.5) && !L4.canSeeCell(g, x, z);
    for (let tries = 0; tries < 30; tries++) {
      const rx = 2 + Math.floor(Math.random() * 31), rz = 2 + Math.floor(Math.random() * 31);
      const ax = 2 + Math.floor(Math.random() * 31), az = 2 + Math.floor(Math.random() * 31);
      if (!isShelf(rx, rz) || !okCell(rx, rz)) continue;
      if (w.ch(ax, az) !== '.' || !okCell(ax, az)) continue;
      if (w.fl(ax, az) & F.DOOR) continue;
      if (g.fx.items.some((it) => !it.taken && Math.floor(it.x) === ax && Math.floor(it.z) === az)) continue;
      // a shelf in the middle of a clearing would look placed, not grown: only fill corridor cells with 2 shelf neighbours
      let sn = 0; for (const [dx, dz] of DIRS4) if (isShelf(ax + dx, az + dz)) sn++;
      if (sn < 2) continue;
      const kind = w.ch(rx, rz) === 'o' ? 'gaps' : 'shelves';
      const addKind = Math.random() < 0.2 ? 'gaps' : 'shelves';
      if (!setShelf(w, rx, rz, false, kind)) continue;
      if (!setShelf(w, ax, az, true, addKind)) { setShelf(w, rx, rz, true, kind); continue; }
      const seen = w.reachable(p.pos.x, p.pos.z, true);
      const reach = (x, z) => seen[w.idx(Math.floor(x), Math.floor(z))];
      const door = w.doors.find((d) => d.ch === 'L');
      let ok = reach(door.x + 0.5, door.z + 0.5) && reach(e.pos.x, e.pos.z);
      if (ok) for (const it of g.fx.items) if (!it.taken && !reach(it.x, it.z) && (it.kind === 'page' || it.kind === 'sheet')) { ok = false; break; }
      if (!ok) { setShelf(w, ax, az, false, addKind); setShelf(w, rx, rz, true, kind); continue; }
      L4.moves = (L4.moves || 0) + 1;
      if (Math.hypot(ax + 0.5 - p.pos.x, az + 0.5 - p.pos.z) < 12) g.audio.play('scrape', { pos: [ax + 0.5, 1, az + 0.5], vol: 0.35, rate: 0.7 });
      return true;
    }
    return false;
  },
  update(g, dt, L) {
    const p = g.player, w = g.world, e = g.enemy;
    if (onExit(g, w)) g.completeLevel();
    L.rearrangeT -= dt;
    if (L.rearrangeT <= 0 && e.state !== 'chase') {
      L.rearrangeT = rand(9, 18);
      const n = 1 + Math.floor(Math.random() * 3);
      let moved = 0;
      for (let i = 0; i < n; i++) if (L4.rearrange(g)) moved++;
      L.moved = (L.moved || 0) + moved;
      if (moved && !L.tips.moved && L.moved > 4) tip(g, L, 'moved', 'The shelves are not where they were.', 'The shelves are not where they were.', 4);
    }
    // he walks the next aisle over, keeping pace with you
    L.shadowT -= dt;
    if (L.shadowT <= 0 && e.state === 'patrol' && !p.hidden && !e.act) {
      L.shadowT = rand(22, 34);
      const cands = [];
      for (let k = 0; k < 40; k++) {
        const c = w.randomWalkableNear(p.pos.x, p.pos.z, 4);
        if (!c) continue;
        const d = Math.hypot(c.x + 0.5 - p.pos.x, c.z + 0.5 - p.pos.z);
        if (d > 1.8 && d < 4.5 && !w.los(p.pos.x, p.pos.z, c.x + 0.5, c.z + 0.5)) cands.push(c);
      }
      if (cands.length) { const c = pick(cands); e.lastHeard = { x: c.x + 0.5, z: c.z + 0.5, t: g.time }; e.setState('stalk', { x: c.x + 0.5, z: c.z + 0.5 }); }
    }
  },
  onWriteup(g) { g.L.rearrangeT = 2; },
};

// ================================================================== LEVEL 5: HIS OFFICE AND THE GATE
function mapL5() {
  const G = new Grid(27, 118);
  G.rect(10, 2, 11, 90, '.');
  for (let z = 4; z <= 88; z += 4) { G.set(9, z, 'N'); G.set(12, z, 'N'); }
  G.set(10, 91, 'd');
  // office
  G.rect(6, 92, 15, 100, '.');
  G.rect(9, 97, 11, 97, '=');
  G.set(10, 101, 'W'); G.set(11, 101, 'W'); G.set(13, 101, 'W');
  for (let z = 94; z <= 99; z++) G.set(15, z, 'O');
  G.set(15, 92, 'C'); G.set(6, 99, 'C');
  G.set(13, 100, 'K');
  G.set(5, 95, 'd');
  // back corridor and courtyard
  G.rect(2, 92, 4, 106, '.');
  G.set(1, 98, 'W'); G.set(1, 102, 'W');
  G.rect(2, 107, 21, 114, '.');
  G.rect(8, 110, 10, 111, ','); G.rect(15, 112, 17, 113, ','); G.rect(5, 108, 6, 108, ',');
  G.rect(12, 108, 14, 108, 'S'); G.rect(17, 108, 19, 108, 'S');
  G.set(22, 110, 'E');
  G.rect(23, 104, 25, 116, '.');
  for (let z = 108; z <= 112; z++) { G.set(23, z, 'X'); G.set(24, z, 'X'); G.set(25, z, 'X'); }
  G.set(10, 3, '@');
  G.set(10, 96, 'M');
  G.set(7, 93, '6'); G.set(3, 104, '7'); G.set(14, 93, '8');
  G.set(4, 95, 'h'); G.set(20, 113, 'j'); G.set(7, 113, 'h');
  return G.rows();
}

const HALL_START = 70, HALL_JUMP = 40;
const L5 = {
  id: 5, numeral: 'Chapter V', name: 'HIS OFFICE AND THE GATE', subtitle: '4:52 AM', clock: 292,
  map: mapL5,
  floor: 'tilePattern', wall: 'plaster', ceil: 3.0,
  zones: [
    { x0: 6, z0: 92, x1: 15, z1: 100, floor: 'wood' },
    { x0: 2, z0: 92, x1: 4, z1: 106, floor: 'stoneFloor', wall: 'stone' },
    { x0: 0, z0: 106, x1: 26, z1: 117, floor: 'stoneFloor', wall: 'stone', outdoor: true, wallH: 7 },
  ],
  doorStyle: { E: 'gate' },
  fog: 0.09, ambient: 0.16, flashlight: 11,
  audio: { wind: 0.6, rain: 0.9, room: 0.3, reverb: 1.6 },
  lightning: [30, 60], knocks: false, startYaw: Math.PI, minBattery: 40,
  enemyActive: true, enemyAvoidExit: true, chaseSpeed: 4.5,
  isLit: lit,
  noRandomMajors: (g) => g.L.phase === 'hall',
  lamps: () => {
    const out = [];
    for (let z = 6; z <= 86; z += 8) out.push({ x: 11, z, y: 2.72, int: 2.2, range: 8, flicker: 0.03, group: 'hall' });
    out.push({ x: 9.2, z: 97.3, y: 1.12, int: 1.3, range: 5, color: 0xffb060, glow: 0.4, noBulb: true, id: 'desk' });
    out.push({ x: 22.4, z: 110.5, y: 3.0, int: 3, range: 8, flicker: 0.08, id: 'gate' });
    out.push({ x: 3, z: 99, y: 2.7, int: 1.2, range: 6, flicker: 0.15 });
    return out;
  },
  prebuild(w) {
    wallNotice(w, 10, 90, 'MASHGIACH', 1.9);
    wallNotice(w, 7, 100, 'ATTENDANCE IS KEPT');
    wallNotice(w, 21, 109, 'GATE LOCKED 11 PM - 6 AM');
  },
  patrol() { return [{ x: 10, z: 94 }, { x: 3, z: 100 }, { x: 12, z: 110 }, { x: 10, z: 99 }]; },
  setup(g, w, L) {
    L.startBattery = g.phone.battery;
    L.tips = {}; L.phase = 'hall'; L.loops = 0; L.susp = 0; L.key = false;
    const e = g.enemy;
    L5.seat(g);
    // chair
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), mat('furn'));
    chair.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(chair.geometry.attributes.position.count * 3).fill(0.7), 3));
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.45, 0.44), mat('dark'));
    legs.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(legs.geometry.attributes.position.count * 3).fill(1), 3));
    legs.position.y = -0.24; chair.add(legs);
    chair.position.set(10.5, 0.48, 96.35); chair.castShadow = true;
    w.group.add(chair);
    L.chair = chair;
    // the key and the attendance book
    g.fx.addPickup({ kind: 'gatekey', x: 11.75, z: 97.45, y: 0.8, glint: true, label: 'Take the gate key', onTake: (gg) => L5.tookKey(gg) });
    const book = itemMesh('book');
    g.fx.addPickup({
      kind: 'book', mesh: book, x: 9.25, z: 97.5, y: 0.8, ry: 0.2, keep: true,
      hold: (gg) => (gg.pagesFound() >= 10 && gg.enemy.seated ? 3 : 0),
      label: (gg) => (gg.pagesFound() >= 10 && gg.enemy.seated ? 'Write his name in the book' : 'The attendance book'),
      onUse: (gg) => {
        if (gg.pagesFound() >= 10 && gg.enemy.seated) { L5.writeName(gg); return; }
        gg.ui.showPaper(`<h3>Attendance</h3><p>Every page, every night, the same line in the same hand: <span class="hand">34 present.</span></p><p>Pages have been torn out. You have found ${gg.pagesFound()} of 10.</p>`);
        gg.audio.play('paper', { vol: 0.4 });
      },
    });
    const gate = w.doors.find((d) => d.ch === 'E');
    gate.lockedLabel = 'The front gate';
    gate.onTryLocked = (d, gg) => {
      if (!gg.L.key) { gg.ui.say('Locked. The gate key is on his desk.', 3); gg.audio.play('rattle', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 0.8 }); return true; }
      if (gg.L.unlocking) return true;
      gg.L.unlocking = true;
      gg.ui.say('Your hands are shaking. The key scrapes against the lock...', 2);
      gg.audio.play('keys', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 0.8 });
      gg.audio.play('rattle', { pos: [d.x + 0.5, 1, d.z + 0.5], vol: 0.6, delay: 0.5 });
      gg.seq.after(1.25, () => { if (gg.state !== 'play') { gg.L.unlocking = false; return; } gg.world.unlockDoor(d); gg.world.setDoor(d, true, { force: true, speed: 2.5 }); gg.L.unlocking = false; });
      return true;
    };
    addTornPage(g, 9, 7.5, 93.5);
    addTornPage(g, 10, 3.5, 104.5);
    scatterThrowables(g, w);
    g.seq.after(2.5, () => g.phone.text('Shloimy', "The gate key is in his office. Don't. There has to be another way."));
    g.seq.after(6, () => g.setObjective('The front gate is locked. The key is on his desk. Follow the hallway to his office.'));
    g.seq.after(16, () => g.phone.text('Shloimy', 'Shacharis is in an hour and a half. If you get to the gate before the real mashgiach comes, nobody ever has to know.'));
  },
  seat(g) {
    const e = g.enemy;
    e.teleport(10, 96);
    e.pos.z = 96.35;
    e.yaw = 0; e.headYaw = 0; e.headPitch = 0.5;
    e.seated = true; e.state = 'seated'; e.seatWriting = true; e.forcedChase = false;
    e.root.position.y = -0.5;
    for (const l of e.fig.legs) l.visible = false;
    e.onSeatedNoise = (x, z, r, type) => {
      const d = Math.hypot(x - e.pos.x, z - e.pos.z);
      if (d > r) return;
      g.L.susp += ((type === 'step' || type === 'hide') ? 0.16 : 0.45) * (1 - d / r) + 0.04;
    };
    e.onSeatedUpdate = (dt) => L5.seatedUpdate(g, dt);
    if (g.audio.ready) e.startPen();
  },
  seatedUpdate(g, dt) {
    const L = g.L, e = g.enemy, p = g.player;
    if (L.standing) return;
    const d = e.distToPlayer;
    if (g.phone.lightOn && d < 7 && e.inPlayerBeam() && g.world.los(p.pos.x, p.pos.z, e.pos.x, e.pos.z)) L.susp += dt * 0.45;
    if (g.phone.buzz && g.phone.buzz.rang && d < 12) L.susp += dt * 0.6;
    L.susp = Math.max(0, L.susp - dt * 0.04);
    if (L.susp > 0.4) {
      if (e.seatWriting) { e.seatWriting = false; e.stopPen(); g.ui.say('The pen stops.', 2); }
      e.headPitch = lerp(e.headPitch, -0.05, dt * 2);
      if (L.susp > 0.75) e.headTowards(p.pos.x, p.pos.z, dt, 0.8); else e.headYaw = lerp(e.headYaw, 0, dt);
    } else {
      e.headPitch = lerp(e.headPitch, 0.5, dt * 2);
      e.headYaw = lerp(e.headYaw, 0, dt);
      if (!e.seatWriting && L.susp < 0.25) { e.seatWriting = true; e.startPen(); }
    }
    if (L.susp >= 1) L5.standUp(g);
  },
  tookKey(g) {
    const L = g.L;
    L.key = true;
    g.audio.play('keys', { vol: 0.5 });
    g.ui.say('You have the key.', 1.5);
    g.seq.after(0.6, () => { const e = g.enemy; if (e.seatWriting) { e.seatWriting = false; e.stopPen(); } g.ui.say('The pen stops.', 2); });
    g.seq.after(1.6, () => L5.standUp(g));
  },
  standUp(g) {
    const L = g.L, e = g.enemy, p = g.player;
    if (L.standing || L.phase === 'chase' || L.secret) return;
    L.standing = true;
    e.seatWriting = false; e.stopPen();
    g.audio.play('scrape', { pos: [e.pos.x, 0.3, e.pos.z], vol: 1, rate: 0.8 });
    g.director.fearBoost = 1;
    g.addShake(0.3);
    for (const l of e.fig.legs) l.visible = true;
    g.seq.during(1.2, (k) => { e.root.position.y = -0.5 + 0.5 * k * k; e.headTowards(p.pos.x, p.pos.z, 1 / 60, 6); }, () => {
      e.root.position.y = 0;
      g.audio.play('thump', { pos: [10.5, 0.2, 96], vol: 0.8 });
      L.chair.rotation.x = -1.4; L.chair.position.y = 0.25; L.chair.position.z = 95.9;
      e.seated = false; e.state = 'patrol';
      e.forcedChase = true;
      L.phase = 'chase';
      p.adrenaline = true;
      g.setObjective('RUN. Out the side door, through the courtyard, to the gate.');
      g.ui.say('RUN.', 2);
    });
  },
  writeName(g) {
    const L = g.L;
    if (L.secret) return;
    L.secret = true;
    g.endings.secret();
  },
  teleportHall(g, dz) {
    const p = g.player;
    p.pos.z += dz;
    p.eye.z += dz;
    if (p.hidden) return;
    for (const t of g.fx.thrown) t.mesh.position.z += dz;
  },
  update(g, dt, L) {
    const p = g.player, w = g.world, e = g.enemy;
    if (L.phase === 'hall') {
      if (p.pos.z > HALL_START && !L.hallDone) {
        L5.teleportHall(g, -HALL_JUMP);
        L.loops++;
        if (L.loops === 1) g.seq.after(3, () => g.phone.text('Shloimy', "Where are you?? Find-my-phone says you've walked past our room three times."));
        if (L.loops === 2) {
          g.seq.after(2.5, () => {
            for (const l of g.fx.lampsWhere((q) => q.group === 'hall')) { l.ft = 0; l.flick = 0.5; }
            g.seq.after(2, () => { for (const l of g.fx.lampsWhere((q) => q.group === 'hall')) l.flick = 0.03; });
            const z = Math.round(p.pos.z / 4) * 4;
            for (let k = 0; k < 3; k++) g.audio.play('knock', { pos: [12.2, 1.4, z + 0.5], vol: 1, delay: k * 0.5 });
          });
        }
      }
      if (L.loops >= 3 && !L.lightsDone && p.pos.z > 44 && p.pos.z < 60 && g.director.majorReady(1)) {
        L.lightsDone = true;
        g.director.scripted('lightsOut', { hall: true, done: () => { L.hallDone = true; } });
      }
      if (L.hallDone && p.pos.z > 91) {
        L.phase = 'office';
        g.setObjective('Take the gate key from his desk. Quietly.');
        tip(g, L, 'office', 'He is writing. Keep the light off him. Every sound counts in here.', 'He is writing. Keep the light off him. Every sound counts in here.', 5);
      }
    }
    if (onExit(g, w)) g.endings.escape();
    // rain falls in the courtyard
    if (p.pos.z > 106) g.audio.setRainProximity(1); else g.audio.setRainProximity(0.3);
  },
  onWriteup(g) { if (g.L.phase === 'chase') g.player.adrenaline = true; },
  respawn(g) {
    const L = g.L;
    if (L.phase === 'chase') return { x: 3, z: 100 };
    return { x: 10, z: 89 };
  },
  enemyAfterWriteup(e, g) {
    const L = g.L;
    if (L.phase === 'chase') {
      e.teleport(7, 95);
      e.forcedChase = false;
      e.act = { kind: 'wait', t: 0, dur: 3 };
      g.seq.after(3, () => { if (g.L.phase === 'chase') e.forcedChase = true; });
      return true;
    }
    L.susp = 0; L.standing = false;
    L5.seat(g);
    if (L.chair) { L.chair.rotation.x = 0; L.chair.position.set(10.5, 0.48, 96.35); }
    return true;
  },
};

export const LEVELS = [L1, L2, L3, L4, L5];
export { mapL1, mapL2, mapL3, mapL4, mapL5 };
