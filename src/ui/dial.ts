// D2 电话亭拨号盘（GDD §11 #64）：4×3 键盘 + 号码显示 + 退格 / 挂断。键盘数字键直接按（modal 自己监听 keydown，不改全局绑定），触屏点键。
// 7 位（或 911）输完自动拨出：嘟声 → 回铃 → 关掉拨号盘，由场景用对讲机字幕条播录音。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';
import { assetUrl } from './closeup';

export const PAD = { w: 767, h: 1190 };
/** 面板右上角显示窗的内框（像素 x, y, w, h）：号码显示叠在这里，不压投币口 */
export const DIAL_DISPLAY: [number, number, number, number] = [437, 98, 230, 110];
export const DIAL_KEYS: [number, number, number, number][] = [[111, 309, 143, 137], [309, 310, 144, 136], [509, 310, 144, 136], [111, 499, 143, 137], [309, 498, 144, 138], [509, 499, 144, 137], [111, 688, 143, 137], [309, 688, 144, 137], [509, 688, 144, 137], [111, 877, 143, 138], [309, 878, 144, 137], [509, 877, 144, 138]];
import { DTMF, dialComplete, fmtNumber } from '../game/phone';

let actx: AudioContext | null = null;
export function tone(f: [number, number] | number[], dur: number, gain = 0.06): void {
  try {
    actx ??= new AudioContext();
    const t0 = actx.currentTime, g = actx.createGain();
    g.gain.setValueAtTime(gain, t0); g.gain.setValueAtTime(gain, t0 + dur - 0.01); g.gain.linearRampToValueAtTime(0, t0 + dur);
    g.connect(actx.destination);
    for (const hz of f) { const o = actx.createOscillator(); o.frequency.value = hz; o.connect(g); o.start(t0); o.stop(t0 + dur); }
  } catch { /* 没有音频 */ }
}
/** 北美回铃音：440 + 480 Hz */
export const ringback = (): void => tone([440, 480], 1.0, 0.04);
/** 来电铃声（D8） */
export const ringBell = (): void => { tone([1000, 1250], 0.4, 0.05); setTimeout(() => tone([1000, 1250], 0.4, 0.05), 500); };

export const DIAL_RING_S = 1.6;

/** 拨号盘按键：Esc 随时挂断（有号码、在回铃都挂；全局 cancel 也含 Backspace，所以只在没号码时关）；回铃中不再收数字 */
export function dialKey(key: string, calling: boolean): 'hangup' | 'digit' | 'back' | null {
  if (key === 'Escape') return 'hangup';
  if (calling) return null;
  if (/^[0-9*#]$/.test(key)) return 'digit';
  if (key === 'Backspace') return 'back';
  return null;
}

export const DIAL_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
/** 手柄 / 方向键选键：4 行 × 3 列，边上回绕；还没选过（-1）时第一下落在 5 */
export function dialMove(sel: number, dir: 'up' | 'down' | 'left' | 'right'): number {
  if (sel < 0) return 4;
  const r = Math.floor(sel / 3), c = sel % 3;
  if (dir === 'up') return ((r + 3) % 4) * 3 + c;
  if (dir === 'down') return ((r + 1) % 4) * 3 + c;
  if (dir === 'left') return r * 3 + (c + 2) % 3;
  return r * 3 + (c + 1) % 3;
}

export class DialModal implements Modal {
  el: HTMLElement;
  private digits = '';
  private disp: HTMLElement;
  private calling = -1;
  /** 手柄选中的键（-1 = 还没用方向键选过，不显示光标） */
  sel = -1;
  private keyEls: HTMLElement[] = [];
  private onKey = (e: KeyboardEvent) => {
    const k = dialKey(e.key, this.calling >= 0);
    if (k === 'hangup') { this.stack.close(this); e.preventDefault(); e.stopPropagation(); }
    else if (k === 'digit') { this.press(e.key); e.preventDefault(); }
    else if (k === 'back') { this.back(); e.preventDefault(); e.stopPropagation(); }
  };
  constructor(private stack: ModalStack, private onDial: (digits: string) => void) {
    this.disp = h('div', { class: 'dial-disp' }, '　');
    const keys = DIAL_LABELS.map((k) => {
      const b = h('div', { class: 'dial-key' }, k);
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.press(k); });
      return b;
    });
    const back = h('div', { class: 'dial-btn' }, '⌫ 退格'); back.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.back(); });
    const hang = h('div', { class: 'dial-btn' }, '挂断'); hang.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.stack.close(this); });
    // 美术的拨号面板（767×1190，manifest keys = 12 个按键矩形，顺序 1 2 3 / 4 5 6 / 7 8 9 / * 0 #）：键面空白，数字由这里叠
    this.keyEls = keys;
    const face = h('div', { class: 'dial-face' }, this.disp, ...keys);
    face.style.backgroundImage = `url(${assetUrl('ui/ui_payphone_dialpad.png')})`;
    const pct = (r: number[], el: HTMLElement) => Object.assign(el.style, { left: `${(r[0] / PAD.w) * 100}%`, top: `${(r[1] / PAD.h) * 100}%`, width: `${(r[2] / PAD.w) * 100}%`, height: `${(r[3] / PAD.h) * 100}%` });
    pct(DIAL_DISPLAY, this.disp);
    keys.forEach((b, i) => { const r = DIAL_KEYS[i]; Object.assign(b.style, { left: `${(r[0] / PAD.w) * 100}%`, top: `${(r[1] / PAD.h) * 100}%`, width: `${(r[2] / PAD.w) * 100}%`, height: `${(r[3] / PAD.h) * 100}%` }); });
    this.el = h('div', { class: 'closeup dial' }, h('div', { class: 'dial-wrap' }, face, h('div', { class: 'dial-row' }, back, hang), h('div', { class: 'cu-foot dial-foot' }, '数字键拨号　Backspace 退格　Esc 挂断　｜　手柄：方向键选　A 按　X 退格　B 挂断')));
    window.addEventListener('keydown', this.onKey, true);
  }
  get number(): string { return this.digits; }
  press(k: string): void {
    if (this.calling >= 0 || this.digits.length >= 7) return;
    this.digits += k;
    tone(DTMF[k] ?? [697, 1209], 0.12);
    this.disp.textContent = fmtNumber(this.digits);
    if (dialComplete(this.digits)) { this.calling = 0; this.disp.textContent = `${fmtNumber(this.digits)}　拨号中…`; setTimeout(ringback, 250); }
  }
  select(i: number): void { this.sel = i; this.keyEls.forEach((el, j) => el.classList.toggle('sel', j === i)); }
  private back(): void { if (this.calling < 0) { this.digits = this.digits.slice(0, -1); this.disp.textContent = fmtNumber(this.digits) || '　'; } }
  onClose(): void { window.removeEventListener('keydown', this.onKey, true); }
  update(inp: InputMap, dt: number): void {
    if (this.calling >= 0) {
      this.calling += dt;
      if (this.calling >= DIAL_RING_S) { const d = this.digits; this.stack.close(this); this.onDial(d); }
      return;
    }
    // 手柄 / 方向键：选键、A（互动）按、X（能力）退格、B 挂断
    for (const d of ['up', 'down', 'left', 'right'] as const) if (inp.justDown(`move_${d}`)) this.select(dialMove(this.sel, d));
    if (this.sel >= 0 && inp.justDown('interact')) this.press(DIAL_LABELS[this.sel]);
    if (inp.lastDevice === 'gamepad' && inp.justDown('ability')) this.back();
    if (inp.justDown('cancel') && (this.digits.length === 0 || inp.lastDevice === 'gamepad')) this.stack.close(this);
    else if (inp.justDown('pause')) this.stack.close(this);
  }
}
