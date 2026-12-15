// Keyboard, mouse (pointer lock) and touch input, reduced to a per-frame action snapshot.
import { IS_TOUCH, clamp } from './util.js';

const KEYMAP = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', ControlLeft: 'crouch', ControlRight: 'crouch', KeyC: 'crouch',
  KeyE: 'interact', KeyF: 'light', Space: 'breath', KeyQ: 'leanL', KeyR: 'leanR', Tab: 'phone', KeyT: 'phone',
  KeyG: 'throw', Escape: 'pause', KeyP: 'pause',
};

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.held = new Set();
    this.edges = new Set();
    this.lookX = 0; this.lookY = 0;
    this.stick = { x: 0, y: 0 };
    this.touch = IS_TOUCH;
    this.locked = false;
    this.enabled = false;
    this.bindKeys();
    this.bindMouse();
    if (this.touch) this.bindTouch();
  }
  press(a) { this.held.add(a); this.edges.add(a); }
  release(a) { this.held.delete(a); }
  bindKeys() {
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      if (this.enabled || a === 'pause') {
        if (e.code === 'Tab' || e.code === 'Space' || e.ctrlKey || e.code.startsWith('Arrow')) e.preventDefault();
      }
      if (e.repeat) return;
      this.press(a);
    }, { passive: false });
    window.addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) this.release(a); });
    window.addEventListener('blur', () => { this.held.clear(); });
  }
  bindMouse() {
    const c = this.canvas;
    c.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.touch) return;
      if (this.noLock) { // no mouse capture available (embedded or sandboxed page): drag to look
        if (e.button === 0) this.dragging = true;
        if (e.button === 2) this.press('phone');
        return;
      }
      if (!this.locked) { this.requestLock(); return; }
      if (e.button === 0) this.press('throw');
      if (e.button === 2) this.press('phone');
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) { this.release('throw'); this.dragging = false; } if (e.button === 2) this.release('phone'); });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (!this.locked && !(this.noLock && this.dragging)) return;
      // ignore absurd spikes some browsers emit on lock
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.lookX += e.movementX; this.lookY += e.movementY;
    });
    document.addEventListener('pointerlockerror', () => this.lockUnavailable());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === c;
      if (was && !this.locked && this.enabled) this.game.onLostLock();
    });
  }
  lockUnavailable() {
    if (this.noLock || this.touch) return;
    this.noLock = true;
    if (this.game.ui && this.game.state === 'play') this.game.ui.say('Mouse capture is blocked here: drag with the mouse to look around. G throws.', 7);
  }
  requestLock() {
    if (this.touch || this.noLock) return;
    if (!this.canvas.requestPointerLock) { this.lockUnavailable(); return; }
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) {
        p.catch(() => {
          try {
            const p2 = this.canvas.requestPointerLock();
            if (p2 && p2.catch) p2.catch(() => this.lockUnavailable());
          } catch (e) { this.lockUnavailable(); }
        });
      }
    } catch (e) { try { this.canvas.requestPointerLock(); } catch (e2) { this.lockUnavailable(); } }
  }
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  bindTouch() {
    const L = document.getElementById('tzLeft'), R = document.getElementById('tzRight');
    const stick = document.getElementById('stick'), knob = stick.firstElementChild;
    let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;
    const MAXR = 55;
    L.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (sid !== null) return;
      const t = e.changedTouches[0];
      sid = t.identifier; sx = t.clientX; sy = t.clientY;
      stick.style.left = sx + 'px'; stick.style.top = sy + 'px';
      stick.classList.add('on'); knob.style.transform = '';
    }, { passive: false });
    const moveStick = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === sid) {
          let dx = t.clientX - sx, dy = t.clientY - sy;
          const d = Math.hypot(dx, dy);
          if (d > MAXR) { dx *= MAXR / d; dy *= MAXR / d; }
          this.stick.x = dx / MAXR; this.stick.y = -dy / MAXR;
          knob.style.transform = `translate(${dx}px,${dy}px)`;
        }
        if (t.identifier === lid) {
          this.lookX += (t.clientX - lx) * 2.2; this.lookY += (t.clientY - ly) * 2.2;
          lx = t.clientX; ly = t.clientY;
        }
      }
    };
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === sid) { sid = null; this.stick.x = this.stick.y = 0; stick.classList.remove('on'); }
        if (t.identifier === lid) lid = null;
      }
    };
    L.addEventListener('touchmove', (e) => { e.preventDefault(); moveStick(e); }, { passive: false });
    R.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (lid !== null) return;
      const t = e.changedTouches[0];
      lid = t.identifier; lx = t.clientX; ly = t.clientY;
    }, { passive: false });
    R.addEventListener('touchmove', (e) => { e.preventDefault(); moveStick(e); }, { passive: false });
    for (const el of [L, R]) { el.addEventListener('touchend', endTouch); el.addEventListener('touchcancel', endTouch); }
    for (const btn of document.querySelectorAll('.tbtn')) {
      const act = btn.dataset.act;
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.press(act); btn.classList.add('act'); }, { passive: false });
      const up = (e) => { e.preventDefault(); this.release(act); btn.classList.remove('act'); };
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
    }
  }

  // Snapshot for this frame; clears edge events and look deltas.
  frame(sens, invert) {
    const h = this.held;
    let mx = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    let my = (h.has('fwd') ? 1 : 0) - (h.has('back') ? 1 : 0);
    if (this.stick.x || this.stick.y) { mx = this.stick.x; my = this.stick.y; }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const k = (this.touch ? 0.0026 : 0.0022) * sens;
    const f = {
      mx, my,
      lookX: this.lookX * k, lookY: this.lookY * k * (invert ? -1 : 1),
      sprint: h.has('sprint') || (this.touch && Math.hypot(this.stick.x, this.stick.y) > 0.97 && h.has('sprint')),
      breath: h.has('breath'), interactHeld: h.has('interact'), leanL: h.has('leanL'), leanR: h.has('leanR'),
      crouch: this.edges.has('crouch'), light: this.edges.has('light'), phone: this.edges.has('phone'),
      throw: this.edges.has('throw'), pause: this.edges.has('pause'), interact: this.edges.has('interact'),
    };
    this.edges.clear();
    this.lookX = 0; this.lookY = 0;
    return f;
  }
  clear() { this.held.clear(); this.edges.clear(); this.lookX = this.lookY = 0; this.stick.x = this.stick.y = 0; }
}
export { clamp };
