// 第三章第一批的四个小面板：屏息、符号牌、小冲洗、密码锁（ch3_mechanics §11）。规则在 game/ch3/*.ts，这里只管画和输入。
// 三种输入：触屏直接点（≥ 48 / 64 px）；键盘 ←→↑↓ + E；手柄十字键 + A。打开时游戏暂停，没有倒计时失败。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';
import { closeupImg } from './closeup';
import { DIAL_LABELS, dialMove, tone } from './dial';
import { BreathRun, SYMBOL_CARDS, SymbolPick, type SymbolCard } from '../game/ch3/prologue';
import { DarkroomRun, Lock4, type DarkroomPhase } from '../game/ch3/darkroom';
import type { BreathT, DarkroomT, Lock4T } from '../game/ch3/tuning';
import { CH3_TEXT as X, SYMBOL_GLYPH, SYMBOL_NAMES, dlgText } from '../story/ch3_text';

/** 在面板上面叠一段对白（对白框开着时面板自动暂停） */
export type Play = (id: string) => void;

const button = (cls: string, text: string, fn: () => void): HTMLElement => {
  const b = h('div', { class: `c3-btn ${cls}` }, text);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  return b;
};
type Rect = readonly [number, number, number, number];
/** 按美术图里的像素矩形摆按钮（manifest 的 trays / digits / keys），用百分比，图怎么缩放都对得上 */
const place = (el: HTMLElement, [x, y, w, hh]: Rect, W: number, H: number): void => { Object.assign(el.style, { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(hh / H) * 100}%` }); };
const stageBg = (name: string): HTMLElement[] => { const i = closeupImg(name, 'c3-stage-bg'); return i ? [i] : []; };
const TRAYS: Rect[] = [[42, 375, 484, 322], [550, 375, 438, 322], [1010, 375, 486, 322]];
/** 密码锁图 636×1024，只显示 y 90～910 这一段 */
const LOCK_CROP = 90, LOCK_H = 820;
const BREATH_MODE_KEY = 'mistpine_breath_mode';
const readToggle = (): boolean => { try { return localStorage.getItem(BREATH_MODE_KEY) === 'toggle'; } catch { return false; } };

export class BreathModal implements Modal {
  el: HTMLElement;
  readonly run: BreathRun;
  private down = false; // 触屏 / 鼠标按着大按钮
  private toggle = readToggle();
  private latched = false;
  private text = h('div', { class: 'c3-line' });
  private ring = h('div', { class: 'c3-membrane' });
  private bar = h('div', { class: 'c3-fill' });
  private holdBtn: HTMLElement;
  private modeBtn: HTMLElement;
  private up = () => { this.down = false; };
  constructor(private stack: ModalStack, T: BreathT, private onDone: (answers: number) => void, private play: Play = () => {}) {
    this.run = new BreathRun(T);
    this.holdBtn = button('c3-hold', '', () => { this.down = true; if (this.toggle) this.latched = !this.latched; });
    this.modeBtn = button('c3-mode', '', () => { this.toggle = !this.toggle; this.latched = false; try { localStorage.setItem(BREATH_MODE_KEY, this.toggle ? 'toggle' : 'hold'); } catch { /* 只在本次生效 */ } this.render(); });
    window.addEventListener('pointerup', this.up); window.addEventListener('pointercancel', this.up);
    const bg = closeupImg('cg_ch3_prologue_membrane', 'c3-bg');
    this.el = h('div', { class: 'closeup c3 c3-breath' }, ...(bg ? [bg] : []), h('div', { class: 'c3-col' }, this.ring, this.text, h('div', { class: 'c3-gauge' }, this.bar), h('div', { class: 'c3-row' }, this.holdBtn, this.modeBtn)));
    this.render();
  }
  private held(inp: InputMap): boolean {
    if (this.toggle) { if (inp.justDown('interact')) this.latched = !this.latched; return this.latched; }
    return this.down || inp.isDown('interact');
  }
  private render(held = false): void {
    const r = this.run;
    this.text.textContent = { pre: X.breath_pre, hush: X.breath_hush, call: X.breath_call, answered: X.breath_answered, done: X.breath_auto }[r.phase];
    this.ring.className = `c3-membrane p-${r.phase} a${Math.min(3, r.answers)}`;
    this.bar.style.width = `${Math.round(r.gauge * 100)}%`;
    this.holdBtn.textContent = this.toggle ? (held ? '点一下：松开' : '点一下：屏住') : `${X.breath_hold}（E）`;
    this.holdBtn.classList.toggle('sel', held);
    this.modeBtn.textContent = this.toggle ? '改成按住' : '改成点一下';
  }
  update(inp: InputMap, dt: number): void {
    const held = this.held(inp);
    for (const e of this.run.step(dt, held)) {
      if (e === 'pre') tone([110], 1.6, 0.03);
      if (e === 'call') tone([196, 207], 2.6, 0.03);
      if (e === 'done') { this.stack.close(this); this.onDone(this.run.answers); return; }
      if (e === 'answered' && this.run.answers === 1) { this.latched = false; this.down = false; this.play('dlg_ch3_prologue_breath_fail'); }
    }
    this.render(held);
  }
  onClose(): void { window.removeEventListener('pointerup', this.up); window.removeEventListener('pointercancel', this.up); }
}

/** 一排可选项的光标：←→ 选，E / A 按 */
export function moveSel(inp: InputMap, sel: number, n: number, cols: number): number {
  if (inp.justDown('move_left')) return (Math.max(0, sel) + n - 1) % n;
  if (inp.justDown('move_right')) return sel < 0 ? 0 : (sel + 1) % n;
  if (inp.justDown('move_up') && sel >= cols) return sel - cols;
  if (inp.justDown('move_down')) return sel < 0 ? 0 : Math.min(n - 1, sel + cols);
  return sel;
}

export class SymbolPickModal implements Modal {
  el: HTMLElement;
  readonly pick = new SymbolPick();
  private sel = -1;
  private cards: HTMLElement[];
  private ok: HTMLElement;
  private line = h('div', { class: 'c3-line' }, X.symbols_title);
  constructor(private stack: ModalStack, private onDone: (r: 'right' | 'assisted', first: SymbolCard[]) => void, private play: Play = () => {}) {
    this.cards = SYMBOL_CARDS.map((c) => {
      const b = button('c3-card', '', () => this.tap(c));
      const img = closeupImg(`ui_symbol_card_${c}`, 'c3-card-img');
      b.append(img ?? h('span', { class: 'c3-glyph' }, SYMBOL_GLYPH[c]), h('span', {}, SYMBOL_NAMES[c]));
      return b;
    });
    this.ok = button('c3-ok', '画下去', () => this.confirm());
    this.el = h('div', { class: 'closeup c3 c3-symbols' }, h('div', { class: 'c3-col' }, this.line, h('div', { class: 'c3-row' }, ...this.cards), this.ok));
    this.render();
  }
  private tap(c: SymbolCard): void { this.pick.toggle(c); this.render(); }
  private confirm(): void {
    const r = this.pick.confirm();
    if (r === 'need_more') this.line.textContent = '选三个。';
    else if (r === 'redo') { this.line.textContent = X.symbols_redo; this.play('dlg_ch3_prologue_symbols_redo'); }
    else { this.stack.close(this); this.onDone(r, this.pick.first ?? []); return; }
    this.render();
  }
  private render(): void {
    this.cards.forEach((b, i) => { b.classList.toggle('on', this.pick.picked.includes(SYMBOL_CARDS[i])); b.classList.toggle('sel', i === this.sel); });
    this.ok.classList.toggle('sel', this.sel === 6);
    this.ok.classList.toggle('dim', this.pick.picked.length < 3);
  }
  update(inp: InputMap): void {
    const s = moveSel(inp, this.sel, 7, 6);
    if (s !== this.sel) { this.sel = s; this.render(); }
    if (inp.justDown('interact') && this.sel >= 0) { if (this.sel === 6) this.confirm(); else this.tap(SYMBOL_CARDS[this.sel]); }
  }
}

const DARK_LINE: DarkroomPhase[] = ['want_develop', 'developing', 'want_stop', 'stopping', 'stop_demo', 'want_fix', 'fixing', 'fix_demo', 'done'];
export class DarkroomModal implements Modal {
  el: HTMLElement;
  readonly run: DarkroomRun;
  private sel = -1;
  private trays: HTMLElement[];
  private give: HTMLElement;
  private quit = button('c3-ok', '先不洗', () => this.stack.close(this));
  private print = h('div', { class: 'c3-print' });
  private bar = h('div', { class: 'c3-fill' });
  private line = h('div', { class: 'c3-line' });
  private said = 0;
  constructor(private stack: ModalStack, T: DarkroomT, private onDone: () => void, private play: Play = () => {}) {
    this.run = new DarkroomRun(T);
    this.trays = ['显影', '停显', '定影'].map((n, i) => button(`c3-tray t${i}`, `${'①②③'[i]} ${n}`, () => this.tap(i)));
    this.give = button('c3-ok', X.darkroom_give, () => { this.run.giveUp(); this.finish(); });
    const img = closeupImg('ui_darkroom_print', 'c3-print-img');
    if (img) this.print.append(img);
    this.el = h('div', { class: 'closeup c3 c3-darkroom' }, h('div', { class: 'c3-stage c3-dark' }, ...stageBg('ui_darkroom_trays'), this.print, ...this.trays, h('div', { class: 'c3-low' }, this.line, h('div', { class: 'c3-gauge' }, this.bar), h('div', { class: 'c3-row' }, this.give, this.quit))));
    TRAYS.forEach((r, i) => place(this.trays[i], r, 1536, 1024));
    this.render();
  }
  private tap(i: number): void {
    const r = this.run.tray(i);
    if (r === 'ok') tone([330], 0.08, 0.04);
    else {
      if (r === 'wrong' && this.run.wrong === 1 && this.run.want === 0) this.play('dlg_ch3_darkroom_wrong_order');
      this.said = 1.6; this.line.textContent = r === 'wait' ? X.darkroom_wait : X.darkroom_wrong[this.run.want ?? 0];
    }
    this.render();
  }
  private finish(): void { this.stack.close(this); this.onDone(); }
  private render(): void {
    const r = this.run;
    this.print.style.setProperty('--dev', String(r.image));
    this.print.style.setProperty('--yel', String(r.yellow));
    this.bar.style.width = `${Math.round(r.progress * 100)}%`;
    this.trays.forEach((t, i) => { t.classList.toggle('on', r.want === i); t.classList.toggle('sel', this.sel === i); });
    this.give.classList.toggle('hidden', !r.assist);
    this.give.classList.toggle('sel', this.sel === 3);
    if (this.said <= 0) this.line.textContent = X.darkroom[r.canTake ? 2 : DARK_LINE.indexOf(r.phase)];
  }
  update(inp: InputMap, dt: number): void {
    this.said = Math.max(0, this.said - dt);
    this.sel = moveSel(inp, this.sel, this.run.assist ? 4 : 3, 9);
    if (inp.justDown('interact') && this.sel >= 0) { if (this.sel === 3) { this.run.giveUp(); this.finish(); return; } this.tap(this.sel); }
    const p = this.run.step(dt);
    if (p === 'want_fix') this.play('dlg_ch3_darkroom_after_stop');
    if (p === 'done') { this.finish(); this.play('dlg_ch3_darkroom_after_fix'); return; }
    this.render();
    if (inp.justDown('cancel') || inp.justDown('pause')) this.stack.close(this);
  }
}

export class LockModal implements Modal {
  el: HTMLElement;
  readonly lock: Lock4;
  private sel = -1;
  private keys: HTMLElement[];
  private disp = [0, 1, 2, 3].map(() => h('div', { class: 'c3-digit' }));
  private foot = h('div', { class: 'c3-line c3-lockfoot' }, X.lock_foot);
  private onKey = (e: KeyboardEvent) => {
    if (/^\d$/.test(e.key)) { this.press(e.key); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'Backspace') { this.press('⌫'); e.preventDefault(); e.stopPropagation(); }
  };
  constructor(private stack: ModalStack, code: string, T: Lock4T, private onOpen: (auto: boolean) => void) {
    this.lock = new Lock4(code, T);
    this.keys = DIAL_LABELS.map((k) => (k === '*' ? '⌫' : k === '#' ? '离开' : k)).map((k) => button('c3-key', k, () => this.press(k)));
    this.el = h('div', { class: 'closeup c3 c3-lock' }, h('div', { class: 'c3-lockbox' }, this.foot, h('div', { class: 'c3-stage c3-locker' }, ...stageBg('ui_lock_toolbox'), ...this.disp, ...this.keys)));
    // 图上下各裁掉一条（螺丝边框），按钮才够大；按键的点击范围铺满格距
    this.disp.forEach((d, i) => place(d, [53 + i * 141.7, 118 - LOCK_CROP, 104, 83], 636, LOCK_H));
    this.keys.forEach((k, i) => place(k, [60 + (i % 3) * 171.5, 251 + Math.floor(i / 3) * 161 - LOCK_CROP, 171, 160], 636, LOCK_H));
    window.addEventListener('keydown', this.onKey, true);
    this.render();
  }
  private press(k: string): void {
    if (k === '离开') { this.stack.close(this); return; }
    if (k === '⌫') this.lock.back();
    else {
      const r = this.lock.press(k);
      tone(r === 'wrong' ? [140] : [620], r === 'wrong' ? 0.35 : 0.05, 0.05);
      if (r === 'open' || r === 'auto_open') { this.stack.close(this); this.onOpen(r === 'auto_open'); return; }
      if (this.lock.hint) { this.foot.textContent = `${dlgText('dlg_ch3_toolbox_hint')}\n${X.lock_foot}`; this.foot.classList.add('hot'); }
    }
    this.render();
  }
  private render(): void {
    this.disp.forEach((d, i) => { d.textContent = this.lock.digits[i] ?? ''; });
    this.keys.forEach((b, i) => b.classList.toggle('sel', i === this.sel));
  }
  onClose(): void { window.removeEventListener('keydown', this.onKey, true); }
  update(inp: InputMap): void {
    for (const d of ['up', 'down', 'left', 'right'] as const) if (inp.justDown(`move_${d}`)) { this.sel = dialMove(this.sel, d); this.render(); }
    if (this.sel >= 0 && inp.justDown('interact')) { const l = DIAL_LABELS[this.sel]; this.press(l === '*' ? '⌫' : l === '#' ? '离开' : l); return; }
    if (inp.justDown('cancel') || inp.justDown('pause')) this.stack.close(this);
  }
}
