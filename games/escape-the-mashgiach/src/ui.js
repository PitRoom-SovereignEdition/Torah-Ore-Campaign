// DOM side of the game: HUD bits, overlays and menu screens.
const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.game = game;
    this.el = {};
    for (const id of ['hud', 'touch', 'crosshair', 'prompt', 'holdRing', 'subtitle', 'objective', 'mStam', 'mBreath', 'title', 'titleNum', 'titleName', 'titleTime',
      'fade', 'toast', 'curtain', 'underbed', 'paper', 'notebook', 'nbPage', 'story', 'storyText', 'tbThrow', 'tbLight', 'tbInteract', 'rotate']) this.el[id] = $(id);
    this.subT = 0; this.objT = 0; this.toastT = 0; this.prompt2T = 0;
    this.screens = ['scrLoading', 'scrWarn', 'scrMain', 'scrLevels', 'scrHow', 'scrSettings', 'scrPause', 'endingScreen'];
    this.paperOpen = false;
    this.lastPrompt = '';
  }
  screen(id) {
    for (const s of this.screens) $(s).classList.toggle('hidden', s !== id);
  }
  hud(on) {
    this.el.hud.classList.toggle('hidden', !on);
    this.el.touch.classList.toggle('hidden', !(on && this.game.input.touch));
    this.el.rotate.classList.toggle('need', this.game.input.touch);
  }
  say(text, dur = 3.5) {
    const s = this.el.subtitle;
    s.textContent = text;
    s.classList.add('on');
    this.subT = dur;
  }
  textPopup(from, text) {
    const s = this.el.subtitle;
    s.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = '\u{1F4F1} ' + from + ': ';
    b.style.fontStyle = 'normal';
    s.append(b, document.createTextNode(text));
    s.classList.add('on');
    this.subT = Math.min(9, 3 + text.length * 0.06);
  }
  objective(text) {
    this.el.objective.textContent = text;
    this.el.objective.classList.add('on');
    this.objT = 7;
  }
  toast(text, dur = 2.5) { this.el.toast.textContent = text; this.el.toast.classList.add('on'); this.toastT = dur; }
  prompt(label, key) {
    const v = label ? (key ? key + '|' + label : label) : '';
    if (v === this.lastPrompt) return;
    this.lastPrompt = v;
    const p = this.el.prompt;
    if (this.prompt2T > 0) return;
    if (!label) { p.classList.remove('on'); this.el.crosshair.classList.remove('on'); return; }
    p.innerHTML = '';
    if (key && !this.game.input.touch) { const k = document.createElement('kbd'); k.textContent = key; p.append(k); }
    p.append(document.createTextNode(label));
    p.classList.add('on');
    this.el.crosshair.classList.add('on');
  }
  prompt2(text, dur) {
    const p = this.el.prompt;
    p.textContent = text;
    p.classList.add('on');
    this.prompt2T = dur;
    this.lastPrompt = '#';
  }
  hold(k) {
    const r = this.el.holdRing;
    if (k <= 0) { r.classList.remove('on'); return; }
    r.classList.add('on');
    r.firstElementChild.style.strokeDashoffset = String(126 * (1 - k));
  }
  meters(stamina, air, showStam, showAir) {
    this.el.mStam.classList.toggle('on', showStam);
    this.el.mBreath.classList.toggle('on', showAir);
    this.el.mStam.firstElementChild.style.width = (stamina * 100).toFixed(1) + '%';
    this.el.mBreath.firstElementChild.style.width = (air * 100).toFixed(1) + '%';
  }
  overlay(name, on) { const e = this.el[name]; if (e) e.classList.toggle('on', on); }
  title(num, name, time) {
    this.el.titleNum.textContent = num;
    this.el.titleName.textContent = name;
    this.el.titleTime.textContent = time;
    this.el.title.classList.add('on');
    clearTimeout(this._titleTO);
    this._titleTO = setTimeout(() => this.el.title.classList.remove('on'), 3800);
  }
  fade(v) { this.el.fade.style.opacity = String(v); }
  showPaper(html) {
    const p = this.el.paper;
    p.innerHTML = html + `<div class="close">${this.game.input.touch ? 'Tap USE to put it down' : 'Press E to put it down'}</div>`;
    p.classList.add('on');
    this.paperOpen = true;
  }
  hidePaper() { this.el.paper.classList.remove('on'); this.paperOpen = false; }
  notebook(html, on) {
    if (html !== null) this.el.nbPage.innerHTML = html;
    this.el.notebook.classList.toggle('on', on);
  }
  story(text, on = true) {
    const p = this.el.storyText;
    if (text !== null) p.textContent = text;
    p.classList.toggle('on', on);
  }
  setThrow(on, label) { this.el.tbThrow.classList.toggle('hidden', !on); if (label) this.el.tbThrow.textContent = label; }
  setLightLabel(t) { if (this.el.tbLight.textContent !== t) this.el.tbLight.textContent = t; }
  setUseLabel(t) { if (this.el.tbInteract.textContent !== t) this.el.tbInteract.textContent = t; }
  update(dt) {
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.el.subtitle.classList.remove('on'); }
    if (this.objT > 0) { this.objT -= dt; if (this.objT <= 0) this.el.objective.classList.remove('on'); }
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.el.toast.classList.remove('on'); }
    if (this.prompt2T > 0) { this.prompt2T -= dt; if (this.prompt2T <= 0) { this.el.prompt.classList.remove('on'); this.lastPrompt = ''; } }
  }
  clearTransient() {
    this.el.subtitle.classList.remove('on'); this.subT = 0;
    this.el.objective.classList.remove('on');
    this.prompt(null); this.hold(0); this.hidePaper();
    this.overlay('curtain', false); this.overlay('underbed', false);
    this.story('', false); this.notebook(null, false);
    clearTimeout(this._titleTO); this.el.title.classList.remove('on');
  }
}
