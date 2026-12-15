// Menu screens: warning, main menu, chapters and codes, how to play, settings, pause, ending.
import { LEVELS } from './levels.js';
import { CODES } from './save.js';

const $ = (id) => document.getElementById(id);
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export class Menus {
  constructor(game) {
    this.game = game;
    this.back = 'main';
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { e.preventDefault(); this.click(); fn(e); }); };
    // warning
    on('wOk', () => { const s = game.settings; s.reduce = $('wReduce').checked; s.warned = true; game.store.save(); this.main(); });
    // main
    on('mContinue', () => this.play(game.store.data.current || 1));
    on('mNew', () => {
      const d = game.store.data;
      const pages = d.pages.slice();
      game.store.resetProgress();
      game.store.data.pages = pages; // torn pages stay found: the whole story can be pieced together over several nights
      game.store.save();
      this.play(1);
    });
    on('mLevels', () => this.levels());
    on('mHow', () => { this.back = 'main'; this.how(); });
    on('mSettings', () => { this.back = 'main'; this.settings(); });
    // chapters
    on('lvBack', () => this.main());
    on('codeGo', () => this.useCode());
    $('codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.useCode(); } e.stopPropagation(); });
    // how / settings
    on('howBack', () => this.goBack());
    on('setBack', () => this.goBack());
    // pause
    on('pResume', () => game.resume());
    on('pRestart', () => {
      game.audio.resume();
      game.ui.screen(null);
      game.restartLevel();
      game.input.requestLock();
    });
    on('pHow', () => { this.back = 'pause'; this.how(); });
    on('pSettings', () => { this.back = 'pause'; this.settings(); });
    on('pQuit', () => this.toMain());
    // ending
    on('endMenu', () => this.toMain());
    this.bindSettings();
    // keyboard: Escape backs out of sub-screens, and resumes from the pause screen
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const g = this.game;
      if (this.current === 'scrHow' || this.current === 'scrSettings') { this.goBack(); return; }
      if (this.current === 'scrLevels') { this.main(); return; }
    });
  }

  click() {
    const a = this.game.audio;
    if (!a.ready) { a.init(); this.menuAmbience(); }
    a.resume();
    if (a.ready) a.play('click', { vol: 0.25, bus: 'ui' });
  }
  show(id) { this.current = id; this.game.ui.screen(id); }

  // ---------------------------------------------------------------- flow
  start() {
    const g = this.game;
    g.ui.hud(false);
    if (!g.settings.warned) { $('wReduce').checked = !!g.settings.reduce; this.show('scrWarn'); }
    else this.main();
  }
  main() {
    const g = this.game, d = g.store.data;
    const cont = $('mContinue');
    const cur = Math.max(1, Math.min(5, d.current || 1));
    const canContinue = cur > 1 || d.unlocked > 1;
    cont.classList.toggle('hidden', !canContinue);
    cont.textContent = 'Continue: Chapter ' + ROMAN[cur - 1];
    const notes = [];
    const ends = Object.keys(d.endings || {}).length;
    if (d.pages.length) notes.push('Torn attendance pages: ' + d.pages.length + ' of 10');
    if (ends) notes.push('Endings: ' + ends + ' of 3');
    if (!g.store.persistent) notes.push(g.store.backend === 'memory' ? 'This browser is blocking saves. Use the chapter codes shown in the pause menu.' : 'Saving only lasts while this tab is open. Chapter codes are shown in the pause menu.');
    $('mNote').innerHTML = notes.join('<br>');
    this.show('scrMain');
  }
  levels() {
    const g = this.game, d = g.store.data;
    const list = $('levelList');
    list.innerHTML = '';
    LEVELS.forEach((def, i) => {
      const n = i + 1;
      const b = document.createElement('button');
      b.className = 'lvl';
      b.disabled = n > d.unlocked;
      b.innerHTML = `${ROMAN[i]}. ${def.name}<span>${n > d.unlocked ? 'locked' : def.subtitle}</span>`;
      b.addEventListener('click', (e) => { e.preventDefault(); this.click(); if (!b.disabled) this.play(n); });
      list.appendChild(b);
    });
    $('codeIn').value = '';
    $('codeNote').textContent = 'Codes appear in the pause menu, so you can continue even if this browser blocks saving.';
    this.show('scrLevels');
  }
  useCode() {
    const g = this.game;
    const n = g.store.codeLevel($('codeIn').value);
    if (!n) { $('codeNote').textContent = 'That code does not open anything.'; return; }
    g.store.unlock(n);
    g.store.save();
    this.levels();
    $('codeNote').textContent = 'Chapter ' + ROMAN[n - 1] + ' is open.';
  }
  how() {
    const t = this.game.input.touch;
    $('howDesktop').classList.toggle('hidden', t);
    $('howTouch').classList.toggle('hidden', !t);
    this.show('scrHow');
  }
  goBack() {
    if (this.back === 'pause' && this.game.state === 'pause') this.pause(); else this.main();
  }

  // ---------------------------------------------------------------- settings
  bindSettings() {
    const g = this.game;
    const range = (id, key, fn) => {
      const el = $(id);
      el.addEventListener('input', () => { g.settings[key] = parseFloat(el.value); g.store.save(); if (fn) fn(); });
    };
    range('sVol', 'volume', () => g.audio.setVolume(g.settings.volume));
    range('sSens', 'sens');
    range('sBright', 'bright');
    $('sDiff').addEventListener('change', () => { g.settings.diff = parseInt($('sDiff').value, 10) || 0; g.store.save(); });
    $('sQual').addEventListener('change', () => { g.settings.quality = $('sQual').value; g.store.save(); g.applySettings(); });
    $('sReduce').addEventListener('change', () => { g.settings.reduce = $('sReduce').checked; g.store.save(); });
    $('sInvert').addEventListener('change', () => { g.settings.invert = $('sInvert').checked; g.store.save(); });
    const nm = $('sName');
    nm.addEventListener('input', () => { g.settings.name = nm.value.replace(/[<>&"]/g, '').slice(0, 14); g.store.save(); });
    nm.addEventListener('keydown', (e) => e.stopPropagation());
  }
  settings() {
    const s = this.game.settings;
    $('sVol').value = s.volume; $('sSens').value = s.sens; $('sBright').value = s.bright;
    $('sDiff').value = String(s.diff); $('sQual').value = s.quality;
    $('sReduce').checked = !!s.reduce; $('sInvert').checked = !!s.invert; $('sName').value = s.name || '';
    this.show('scrSettings');
  }

  // ---------------------------------------------------------------- in game
  play(n) {
    const g = this.game;
    const a = g.audio;
    if (!a.ready) a.init();
    a.resume();
    if (g.input.touch) {
      try {
        const el = document.documentElement;
        const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
        const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } };
        if (p && p.then) p.then(lock).catch(() => {}); else lock();
      } catch (e) { /* fullscreen not allowed */ }
    }
    this.current = null;
    g.ui.screen(null);
    g.ui.clearTransient();
    g.startLevel(n);
    g.input.requestLock();
  }
  pause() {
    const g = this.game;
    const n = g.levelNum || 1;
    const info = [`Chapter ${ROMAN[n - 1]}: ${g.level ? g.level.name : ''}`];
    if (CODES[n]) info.push('Chapter code: <b>' + CODES[n] + '</b>');
    info.push('Write-ups: ' + g.writeups + ' of 3 &middot; Torn pages: ' + g.pagesFound() + ' of 10');
    $('pInfo').innerHTML = info.join('<br>');
    this.pausedAt = performance.now();
    g.ui.el.subtitle.classList.remove('on');
    g.ui.el.title.classList.remove('on');
    this.show('scrPause');
  }
  toMain() {
    const g = this.game;
    g.input.enabled = false;
    g.input.clear();
    g.input.releaseLock();
    g.ui.clearTransient();
    g.ui.hud(false);
    g.audio.resume();
    g.audio.stopAllLoops();
    g.startLevel(1, { menu: true, bare: true });
    g.state = 'menu';
    g.fade = 0;
    this.menuAmbience();
    this.main();
  }
  menuAmbience() {
    const a = this.game.audio;
    if (!a.ready) return;
    a.setReverb(1.4);
    a.ambience({ wind: 0.45, rain: 0.8, room: 0.25 });
    a.duck(1, 0.5);
  }
}
