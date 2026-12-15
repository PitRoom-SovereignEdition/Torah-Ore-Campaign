// Saving with fallbacks: localStorage -> sessionStorage -> window.name -> memory only.
// Chapter codes let a player continue even when nothing can be stored.
const KEY = 'escape-the-mashgiach-v1';
export const CODES = { 2: 'SHTENDER', 3: 'KUGEL', 4: 'GEMARA', 5: 'SHACHARIS' };

const DEFAULTS = () => ({
  settings: { volume: 0.8, sens: 1, bright: 1, diff: 1, quality: 'auto', reduce: false, invert: false, name: 'Ari', warned: false },
  data: { unlocked: 1, current: 1, pages: [], battery: 45, endings: {} },
});

function probe(store) {
  try {
    const k = '__etm_probe';
    store.setItem(k, '1');
    const ok = store.getItem(k) === '1';
    store.removeItem(k);
    return ok;
  } catch (e) { return false; }
}

export class Store {
  constructor() {
    this.backend = 'memory';
    let raw = null;
    try { if (probe(window.localStorage)) { this.backend = 'local'; raw = window.localStorage.getItem(KEY); } } catch (e) { /* blocked */ }
    if (this.backend === 'memory') {
      try { if (probe(window.sessionStorage)) { this.backend = 'session'; raw = window.sessionStorage.getItem(KEY); } } catch (e) { /* blocked */ }
    }
    if (this.backend === 'memory') {
      try {
        if (typeof window.name === 'string') {
          this.backend = 'name';
          const m = /^etm:(.*)$/.exec(window.name);
          if (m) raw = decodeURIComponent(m[1]);
        }
      } catch (e) { this.backend = 'memory'; }
    }
    const d = DEFAULTS();
    try {
      if (raw) {
        const p = JSON.parse(raw);
        Object.assign(d.settings, p.settings || {});
        Object.assign(d.data, p.data || {});
      }
    } catch (e) { /* corrupt save: start fresh */ }
    if (!Array.isArray(d.data.pages)) d.data.pages = [];
    d.data.unlocked = Math.max(1, Math.min(5, d.data.unlocked | 0));
    this.settings = d.settings;
    this.data = d.data;
  }
  get persistent() { return this.backend === 'local'; }
  save() {
    const raw = JSON.stringify({ settings: this.settings, data: this.data });
    try {
      if (this.backend === 'local') window.localStorage.setItem(KEY, raw);
      else if (this.backend === 'session') window.sessionStorage.setItem(KEY, raw);
      else if (this.backend === 'name') window.name = 'etm:' + encodeURIComponent(raw);
    } catch (e) {
      // storage became unavailable (quota, private mode): fall back to window.name
      try { this.backend = 'name'; window.name = 'etm:' + encodeURIComponent(raw); } catch (e2) { this.backend = 'memory'; }
    }
  }
  unlock(n) { if (n <= 5 && n > this.data.unlocked) this.data.unlocked = n; }
  addPage(id) { if (!this.data.pages.includes(id)) { this.data.pages.push(id); this.save(); return true; } return false; }
  resetProgress() { const d = DEFAULTS().data; d.unlocked = this.data.unlocked; d.endings = this.data.endings; this.data = d; this.save(); }
  codeLevel(code) {
    const c = String(code || '').trim().toUpperCase();
    for (const [lvl, v] of Object.entries(CODES)) if (v === c) return +lvl;
    return 0;
  }
}
