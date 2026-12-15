// Automated playthrough of the built game in headless Chromium (software WebGL).
// A bot plays every chapter start to finish with the game's own movement, collision and
// interaction code (walking, aiming at things and pressing E), then checks the endings,
// the capture sequence, the enemy over long soaks, and that the player never leaves the map.
//
//   node build.mjs && node tests/playthrough.mjs [--quick]
//
// Needs Playwright with Chromium installed (npm i -g playwright && npx playwright install chromium).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('Playwright is not installed: npm i -g playwright'); process.exit(2); }

const here = dirname(fileURLToPath(import.meta.url));
const html = join(here, '..', 'escape-the-mashgiach.html');
const shots = join(here, 'shots');
const QUICK = process.argv.includes('--quick');
if (!existsSync(html)) { console.error('Build first: node build.mjs'); process.exit(2); }
mkdirSync(shots, { recursive: true });

// ------------------------------------------------------------------ in-page test kit
function installKit() {
  const g = window.__ETM;
  const DT = 1 / 30;
  const R = { violations: [], notes: [], enemy: {} };
  const V = (...a) => { if (R.violations.length < 40) R.violations.push(a.join(' ')); };
  let solidFrames = 0;
  let lastSample = null, idleSamples = 0, sampleT = 0;
  const IDLE_OK = new Set(['seated', 'wait', 'look', 'write', 'bedcheck', 'knock', 'door', 'check', 'peek']);

  function check() {
    const w = g.world, p = g.player, e = g.enemy;
    if (!w || g.state === 'menu' || g.state === 'ending') return;
    const cx = Math.floor(p.pos.x), cz = Math.floor(p.pos.z);
    if (!w.inb(cx, cz)) V('player outside the map', g.levelNum, p.pos.x.toFixed(2), p.pos.z.toFixed(2));
    else if (!p.hidden && (w.pointSolid(p.pos.x, p.pos.z) || !w.isOpen(cx, cz))) V('player inside a wall/prop', g.levelNum, p.pos.x.toFixed(2), p.pos.z.toFixed(2), w.ch(cx, cz));
    if (e.active && !e.seated && g.state === 'play') {
      const ex = Math.floor(e.pos.x), ez = Math.floor(e.pos.z);
      if (!w.inb(ex, ez) || !w.isOpen(ex, ez)) V('enemy inside a wall/outside', g.levelNum, e.pos.x.toFixed(2), e.pos.z.toFixed(2));
      solidFrames = w.pointSolid(e.pos.x, e.pos.z) && !e.disguise ? solidFrames + 1 : 0;
      if (solidFrames === 90) V('enemy stuck inside a solid cell for 3 s', g.levelNum, e.pos.x.toFixed(2), e.pos.z.toFixed(2), w.ch(ex, ez));
      // progress sampling: a moving state with no activity must actually move
      sampleT += DT;
      if (sampleT >= 5) {
        sampleT = 0;
        const busy = e.disguise || (e.act && IDLE_OK.has(e.act.kind)) || e.state === 'seated' || g.director.busy || e.distToPlayer < 1.6;
        if (lastSample && !busy && Math.hypot(e.pos.x - lastSample.x, e.pos.z - lastSample.z) < 0.3) idleSamples++;
        else idleSamples = 0;
        if (idleSamples === 3) V('enemy made no progress for 15 s', g.levelNum, e.state, e.act ? e.act.kind : '-', e.pos.x.toFixed(1), e.pos.z.toFixed(1));
        lastSample = { x: e.pos.x, z: e.pos.z };
      }
    }
  }
  // one simulated frame: game update, then the camera follows the player as render() would do
  const still = { x: 0, y: 0, z: 0 };
  function tick() {
    g.update(DT);
    if (g.state !== 'menu' && g.state !== 'ending') { g.player.applyCamera(g.camera, still); g.camera.updateMatrixWorld(); }
    check();
  }
  function step(sec) {
    const n = Math.max(1, Math.round(sec / DT));
    for (let i = 0; i < n; i++) tick();
  }
  function until(fn, maxSec) {
    for (let t = 0; t < maxSec; t += DT) { if (fn()) return true; tick(); }
    return !!fn();
  }
  function closePaper() { if (g.ui.paperOpen) { g.ui.hidePaper(); } }
  function aimAt(x, y, z) {
    const p = g.player;
    const ex = p.pos.x, ez = p.pos.z, ey = g.camera.position.y || 1.6;
    p.yaw = Math.atan2(-(x - ex), -(z - ez));
    p.pitch = Math.atan2(y - ey, Math.hypot(x - ex, z - ez));
  }
  // walk with the real controls (W held, facing the next waypoint)
  function walkTo(tx, tz, o = {}) {
    const p = g.player, near = o.near || 0.45, maxT = o.maxT || 150;
    const inp = g.input;
    let t = 0, path = null, pi = 0, repath = 0, last = { x: p.pos.x, z: p.pos.z }, stuckT = 0, strafe = 0;
    inp.held.clear();
    while (t < maxT) {
      const w = g.world;
      closePaper();
      if (g.state !== 'play') {
        inp.held.clear(); step(DT); t += DT;
        if (g.state === 'cutscene' || g.state === 'ending' || g.state === 'transition') return 'state:' + g.state;
        continue;
      }
      if (p.hidden) p.exitHide(true);
      const d = Math.hypot(tx - p.pos.x, tz - p.pos.z);
      if (d < near) { inp.held.clear(); return true; }
      const jumped = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) > 2;
      if (!path || repath <= 0 || jumped) {
        // plan with the player's rules (the exit is walkable for the player, not for him)
        const wk = w.walkable;
        w.walkable = (i) => wk.call(w, i, false);
        try { path = w.findPath(p.pos.x, p.pos.z, tx, tz, 20000); } finally { w.walkable = wk; }
        pi = 0; repath = 2.5;
        if (path && path.length > 1) pi = 1;
      }
      let wx = tx, wz = tz;
      if (path && pi < path.length) {
        const c = path[pi];
        wx = (c % w.W) + 0.5; wz = Math.floor(c / w.W) + 0.5;
        if (Math.hypot(wx - p.pos.x, wz - p.pos.z) < 0.32) { pi++; continue; }
      } else if (!path && d > 3) { /* no path: walk straight and hope a door opens */ }
      // closed doors on the way: open them like a player would
      const door = w.doorNear(wx, wz) || (Math.hypot(wx - p.pos.x, wz - p.pos.z) < 1.3 ? null : null);
      if (door && door.t < 0.85) {
        if (door.locked) { inp.held.clear(); return 'locked:' + door.x + ',' + door.z; }
        if (door.target < 0.5 && Math.hypot(door.x + 0.5 - p.pos.x, door.z + 0.5 - p.pos.z) < 1.7) {
          aimAt(door.x + 0.5, 1.1, door.z + 0.5); inp.held.clear(); inp.edges.add('interact');
        }
        if (Math.hypot(door.x + 0.5 - p.pos.x, door.z + 0.5 - p.pos.z) < 1.25) { inp.held.clear(); step(DT); t += DT; last = { x: p.pos.x, z: p.pos.z }; continue; }
      }
      p.yaw = Math.atan2(-(wx - p.pos.x), -(wz - p.pos.z));
      p.pitch = 0;
      inp.held.add('fwd');
      if (o.sprint && !p.exhausted) inp.held.add('sprint'); else inp.held.delete('sprint');
      if (strafe > 0) { strafe -= DT; inp.held.add(strafe > 0.25 ? 'left' : 'right'); } else { inp.held.delete('left'); inp.held.delete('right'); }
      last = { x: p.pos.x, z: p.pos.z };
      step(DT); t += DT; repath -= DT;
      if (Math.hypot(p.pos.x - last.x, p.pos.z - last.z) < 0.01 && !p.frozen && !g.director.busy) stuckT += DT; else stuckT = Math.max(0, stuckT - DT);
      if (stuckT > 1.5) { stuckT = 0; repath = 0; strafe = 0.5; R.notes.push('bot nudged at ' + p.pos.x.toFixed(1) + ',' + p.pos.z.toFixed(1)); }
    }
    inp.held.clear();
    return false;
  }
  // press (or hold) E while looking at a thing
  function use(x, y, z, holdSec = 0) {
    const inp = g.input;
    closePaper();
    aimAt(x, y, z);
    step(DT);
    aimAt(x, y, z);
    inp.held.clear();
    inp.edges.add('interact');
    if (holdSec > 0) {
      inp.held.add('interact');
      for (let t = 0; t < holdSec + 0.4; t += DT) { aimAt(x, y, z); tick(); }
      inp.held.clear();
    } else step(DT);
    const lab = g.target ? g.target._lab : null;
    step(0.2);
    return lab;
  }
  const item = (kind) => g.fx.items.find((it) => it.kind === kind && !it.taken);
  function fetch(kind, o = {}) {
    const it = item(kind);
    if (!it) return 'no ' + kind;
    const r = walkTo(it.x, it.z, { near: o.near || 1.1, maxT: o.maxT || 150, sprint: o.sprint });
    if (r !== true) {
      // a prop in the way: stand on the nearest open cell instead
      const c = g.world.nearestWalkable(it.x, it.z, 3);
      const r2 = c ? walkTo(c.x + 0.5, c.z + 0.5, { near: 0.4, maxT: 60 }) : false;
      if (r2 !== true) return 'could not reach ' + kind + ' (' + r + ')';
    }
    use(it.x, (it.y || 0) + 0.1, it.z, o.hold || 0);
    if (!it.taken && !it.keep) {
      // step closer and try again
      const c = g.world.nearestWalkable(it.x, it.z, 2);
      if (c) walkTo(c.x + 0.5, c.z + 0.5, { near: 0.3, maxT: 20 });
      use(it.x, (it.y || 0) + 0.1, it.z, o.hold || 0);
    }
    return it.taken || it.keep ? true : 'could not pick up ' + kind;
  }
  function openDoor(ch, fromX, fromZ) {
    const d = g.world.doors.find((q) => q.ch === ch && (fromX === undefined || Math.abs(q.x - fromX) + Math.abs(q.z - fromZ) < 4));
    if (!d) return 'no door ' + ch;
    const c = g.world.nearestWalkable(fromX !== undefined ? fromX + 0.5 : d.x + 0.5, fromZ !== undefined ? fromZ + 0.5 : d.z + 0.5, 2);
    if (fromX !== undefined) { const r = walkTo(fromX + 0.5, fromZ + 0.5, { near: 0.35 }); if (r !== true) return 'reach door: ' + r; }
    else if (c) walkTo(c.x + 0.5, c.z + 0.5, { near: 0.35 });
    use(d.x + 0.5, 1.1, d.z + 0.5);
    until(() => !d.locked && d.t > 0.9, 4);
    return !d.locked && d.t > 0.9 ? true : 'door ' + ch + ' still closed (locked=' + d.locked + ')';
  }
  function waitLevel(n, maxSec = 8) { return until(() => g.levelNum === n && g.state === 'play', maxSec); }
  function start(n) {
    g.ui.screen(null);
    g.startLevel(n);
    step(0.5);
  }
  function exitCell() {
    const w = g.world;
    for (let z = 0; z < w.H; z++) for (let x = 0; x < w.W; x++) if (w.ch(x, z) === 'X') return { x, z };
    return null;
  }
  // reaching the exit hands control to a transition or cutscene: that counts as made it
  function goExit(o = {}) {
    const ex = exitCell();
    const r = walkTo(ex.x + 0.5, ex.z + 0.5, { near: 0.5, maxT: o.maxT || 120, sprint: o.sprint });
    return r === true || String(r).startsWith('state:') ? true : r;
  }
  function perf() {
    const r = g.renderer;
    r.info.autoReset = false; r.info.reset();
    g.render(1 / 60);
    const out = { calls: r.info.render.calls, tris: r.info.render.triangles, geos: r.info.memory.geometries, tex: r.info.memory.textures, programs: r.info.programs ? r.info.programs.length : 0 };
    r.info.autoReset = true;
    return out;
  }

  // ---------------------------------------------------------------- chapters
  const levels = {
    1() {
      const out = [];
      out.push(['shoes', fetch('shoes')]);
      out.push(['key', fetch('key')]);
      out.push(['stair door', openDoor('L', 41, 8)]);
      out.push(['exit', goExit()]);
      out.push(['next chapter', waitLevel(2)]);
      return out;
    },
    2() {
      const out = [];
      for (let i = 0; i < 3; i++) out.push(['fuse ' + (i + 1), fetch('fuse')]);
      out.push(['to fuse box', walkTo(31.5, 15.75, { near: 0.35 })]);
      for (let i = 0; i < 3; i++) use(31.5, 1.45, 15.2, 1.3);
      out.push(['power', !!g.L.power]);
      until(() => !g.world.doors.find((d) => d.ch === 'L' && d.x === 35).locked, 3);
      out.push(['exit', goExit()]);
      out.push(['next chapter', waitLevel(3)]);
      return out;
    },
    3() {
      const out = [];
      out.push(['fuel', fetch('fuel')]);
      const gen = g.L.gen;
      const c = g.world.nearestWalkable(gen.x, gen.z, 3);
      out.push(['to generator', walkTo(c.x + 0.5, c.z + 0.5, { near: 0.35 })]);
      use(gen.x, 1.0, gen.z);
      until(() => g.L.filled, 5);
      out.push(['tank filled', !!g.L.filled]);
      for (let i = 0; i < 3; i++) { use(gen.x, 1.0, gen.z); step(0.6); }
      until(() => g.L.started, 5);
      out.push(['generator running', !!g.L.started]);
      until(() => !g.world.doors.find((d) => d.ch === 'L').locked, 5);
      out.push(['exit', goExit({ maxT: 150 })]);
      out.push(['next chapter', waitLevel(4)]);
      return out;
    },
    4() {
      const out = [];
      out.push(['attendance page', fetch('sheet', { maxT: 240 })]);
      until(() => !g.world.doors.find((d) => d.ch === 'L').locked, 4);
      out.push(['door unlocked', !g.world.doors.find((d) => d.ch === 'L').locked]);
      let r = false;
      for (let k = 0; k < 4 && r !== true; k++) r = goExit({ maxT: 120 });
      out.push(['exit', r]);
      out.push(['next chapter', waitLevel(5)]);
      return out;
    },
    5(o = {}) {
      const out = [];
      // the hallway does not end until it has made its point
      let r = false;
      for (let k = 0; k < 12 && !g.L.hallDone; k++) r = walkTo(10.5, 93.5, { near: 0.5, maxT: 60 });
      out.push(['hallway loops', g.L.loops]);
      out.push(['hallway ends', !!g.L.hallDone]);
      r = walkTo(10.5, 93.5, { near: 0.5, maxT: 60 });
      out.push(['office', g.L.phase]);
      if (o.secret) return out;
      out.push(['to desk', walkTo(12.5, 97.5, { near: 0.35 })]);
      const key = item('gatekey');
      use(key.x, key.y + 0.05, key.z);
      out.push(['gate key', !!g.L.key]);
      until(() => g.L.phase === 'chase', 6);
      out.push(['he stands', g.L.phase === 'chase']);
      out.push(['to the gate', walkTo(21.5, 110.5, { near: 0.4, sprint: true, maxT: 90 })]);
      const gate = g.world.doors.find((d) => d.ch === 'E');
      use(gate.x + 0.5, 1.1, gate.z + 0.5);
      until(() => !gate.locked && gate.t > 0.8, 5);
      out.push(['gate open', !gate.locked]);
      out.push(['out', goExit()]);
      out.push(['escape ending', until(() => g.state === 'ending', 80) && !!g.store.data.endings.escape]);
      return out;
    },
  };

  function soak(n, sec) {
    start(n);
    g.invincible = true;
    const e = g.enemy;
    const before = { ...e.stats };
    if (n === 5) { g.L.phase = 'office'; g.L.hallDone = true; g.player.pos.set(10.5, 0, 93.5); g.level.standUp(g); step(2); }
    const w = g.world;
    let t = 0, walks = 0, failed = 0;
    const t0 = g.time;
    while (g.time - t0 < sec) {
      const seen = w.reachable(g.player.pos.x, g.player.pos.z, false);
      let c = null;
      for (let k = 0; k < 60 && !c; k++) {
        const x = Math.floor(Math.random() * w.W), z = Math.floor(Math.random() * w.H);
        if (seen[w.idx(x, z)] && w.walkable(w.idx(x, z), false) && !(w.ch(x, z) === 'X')) c = { x, z };
      }
      if (!c) { step(1); continue; }
      const r = walkTo(c.x + 0.5, c.z + 0.5, { near: 0.5, maxT: 35, sprint: Math.random() < 0.3 });
      walks++; if (r !== true && !String(r).startsWith('state')) failed++;
      if (Math.random() < 0.3) { g.noise(g.player.pos.x, g.player.pos.z, 14, 'clatter'); }
      if (g.state !== 'play') { until(() => g.state === 'play', 20); }
      t++;
    }
    g.invincible = false;
    const s = e.stats;
    return { level: n, simSec: Math.round(g.time - t0), walks, botFailed: failed, stuck: s.stuck - before.stuck, teleports: s.teleports - before.teleports, pathFails: s.pathFails - before.pathFails, captures: s.captures - before.captures, scares: g.director.stats.majors.length, fakes: g.director.stats.fakes.length };
  }

  // the player tries to walk through every wall: random controls, lots of sprinting, leaning and crouching
  function wallHug(n, sec) {
    start(n);
    g.invincible = true;
    g.enemy.setActive(false);
    const inp = g.input, keys = ['fwd', 'back', 'left', 'right', 'sprint', 'leanL', 'leanR'];
    const t0 = g.time;
    while (g.time - t0 < sec) {
      inp.held.clear();
      for (const k of keys) if (Math.random() < 0.4) inp.held.add(k);
      inp.held.add('fwd');
      if (Math.random() < 0.05) inp.edges.add('crouch');
      g.player.yaw += (Math.random() - 0.5) * 2.5;
      closePaper();
      step(0.4 + Math.random() * 0.8);
      if (g.state !== 'play') until(() => g.state === 'play', 10);
      if (g.player.hidden) g.player.exitHide(true);
    }
    inp.held.clear();
    g.invincible = false;
    return true;
  }

  return { R, step, until, walkTo, use, fetch, openDoor, start, levels, soak, wallHug, perf, g };
}

// ------------------------------------------------------------------ runner
const results = [];
let failures = 0;
const ok = (name, cond, detail = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!cond) failures++; console.log(results[results.length - 1]); };

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
await page.goto('file://' + html);
await page.waitForFunction(() => window.__ETM && window.__ETM.state === 'menu', null, { timeout: 90000 });
ok('boots to the main menu', true);
// menu flow through the real buttons
await page.click('#wOk');
await page.waitForTimeout(300);
ok('warning screen leads to main menu', await page.isVisible('#scrMain'));
await page.click('#mSettings'); ok('settings screen opens', await page.isVisible('#scrSettings'));
await page.click('#setBack'); await page.click('#mLevels'); ok('chapters screen opens', await page.isVisible('#scrLevels'));
await page.fill('#codeIn', 'kugel'); await page.click('#codeGo');
ok('chapter code unlocks chapter III', await page.evaluate(() => window.__ETM.store.data.unlocked >= 3));
await page.click('#lvBack'); await page.click('#mHow'); ok('how-to screen opens', await page.isVisible('#scrHow'));
await page.click('#howBack');
await page.evaluate(() => { const g = window.__ETM; g.store.data.unlocked = 1; g.store.data.pages = []; g.store.data.endings = {}; g.store.save(); });
await page.click('#mNew');
await page.waitForTimeout(500);
ok('new game starts chapter I', await page.evaluate(() => window.__ETM.state === 'play' && window.__ETM.levelNum === 1));
// stop the render loop: the test drives the simulation itself
await page.evaluate(`window.T = (${installKit.toString()})(); window.__ETM.renderer.setAnimationLoop(null);`);

const shot = async (name) => { await page.evaluate(() => window.__ETM.render(1 / 60)); await page.screenshot({ path: join(shots, name + '.png') }); };

// ---- full playthrough, chapter by chapter, him active (invincible mode keeps a run going if he catches the bot)
await page.evaluate(() => { window.T.g.invincible = true; });
for (let n = 1; n <= 5; n++) {
  await page.evaluate((n) => { const T = window.T; if (T.g.levelNum !== n || T.g.state !== 'play') { T.start(n); T.g.invincible = true; } }, n);
  const perf = await page.evaluate(() => window.T.perf());
  const steps = await page.evaluate((n) => window.T.levels[n](), n);
  const bad = steps.filter(([, r]) => r !== true && typeof r !== 'number' && r !== 'office');
  ok(`chapter ${n} completes start to finish`, bad.length === 0, JSON.stringify(steps));
  console.log(`      chapter ${n} draw calls ${perf.calls}, triangles ${perf.tris}, programs ${perf.programs}`);
  if (n < 5) await shot('chapter' + (n + 1) + '_start');
}
await page.evaluate(() => { window.T.g.invincible = false; });
await shot('escape_ending');
ok('escape ending screen shows', await page.isVisible('#endingScreen'));

// ---- capture sequence and write-ups
const cap = await page.evaluate(() => {
  const T = window.T, g = T.g, out = {};
  T.start(1); T.step(1);
  const e = g.enemy;
  e.pos.set(g.player.pos.x + 0.5, 0, g.player.pos.z); e.capture();
  out.capState = g.state;
  T.until(() => g.state === 'play', 10);
  out.after1 = g.writeups;
  e.capture(); T.until(() => g.state === 'play', 10); out.after2 = g.writeups;
  e.capture(); T.until(() => g.state === 'play', 10); out.after3 = g.writeups; out.level = g.levelNum;
  return out;
});
ok('capture plays the write-up sequence', cap.capState === 'capture' && cap.after1 === 1 && cap.after2 === 2, JSON.stringify(cap));
ok('third write-up restarts the chapter', cap.after3 === 0 && cap.level === 1);

// ---- Caught ending: third write-up in the last chapter
const caught = await page.evaluate(() => {
  const T = window.T, g = T.g;
  T.start(5); T.step(1);
  g.writeups = 2;
  g.enemy.capture();
  const reached = T.until(() => g.state === 'ending', 60);
  return { reached, caught: !!g.store.data.endings.caught };
});
ok('caught ending ("Present")', caught.reached && caught.caught, JSON.stringify(caught));
await shot('caught_ending');

// ---- Secret ending: all ten torn pages, write his name in the book
const secret = await page.evaluate(() => {
  const T = window.T, g = T.g;
  g.store.data.pages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  T.start(5); T.step(1);
  g.invincible = true;
  const steps = T.levels[5]({ secret: true });
  g.player.crouch = true; g.phone.on = false;
  T.walkTo(8.5, 97.6, { near: 0.3 });
  const lab = T.use(9.25, 0.85, 97.5, 3.1);
  const reached = T.until(() => g.state === 'ending', 70);
  g.invincible = false;
  return { steps, lab, reached, secret: !!g.store.data.endings.secret };
});
ok('secret ending (all 10 pages, write his name)', secret.reached && secret.secret, JSON.stringify(secret));
await shot('secret_ending');

// ---- torn pages: every chapter's pages can be picked up
const pages = await page.evaluate(() => {
  const T = window.T, g = T.g;
  g.store.data.pages = [];
  const got = [];
  g.invincible = true;
  for (let n = 1; n <= 5; n++) {
    T.start(n); T.step(0.5);
    g.enemy.setActive(false);
    if (n === 5) { g.L.hallDone = true; g.L.phase = 'office'; g.player.pos.set(10.5, 0, 93.5); }
    let guard = 0;
    while (g.fx.items.some((it) => it.kind === 'page' && !it.taken) && guard++ < 4) {
      const r = T.fetch('page', { maxT: 200 });
      if (r !== true) got.push('ch' + n + ': ' + r);
    }
  }
  g.invincible = false;
  return { found: g.store.data.pages.slice().sort((a, b) => a - b), problems: got };
});
ok('all 10 torn attendance pages can be collected', pages.found.length === 10, JSON.stringify(pages));

// ---- soak: him against a wandering, noisy bot in every chapter
const soakSec = QUICK ? 120 : 300;
for (let n = 1; n <= 5; n++) {
  const s = await page.evaluate(([n, sec]) => window.T.soak(n, sec), [n, soakSec]);
  ok(`chapter ${n}: enemy soak ${s.simSec}s`, s.simSec >= soakSec - 5, JSON.stringify(s));
}
// ---- walls: the player cannot leave the map
for (let n = 1; n <= 5; n++) await page.evaluate(([n, sec]) => window.T.wallHug(n, sec), [n, QUICK ? 60 : 150]);
const R = await page.evaluate(() => window.T.R);
ok('player never left the map or entered a wall; enemy never stuck', R.violations.length === 0, R.violations.slice(0, 12).join(' || '));
if (R.notes.length) console.log('      bot notes:', R.notes.length, R.notes.slice(0, 6).join('; '));
ok('no errors in the console', errors.length === 0, errors.slice(0, 10).join(' || '));
await browser.close();
console.log(`\n${results.length - failures} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
