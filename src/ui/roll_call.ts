// 第三章第三批的界面：点名面板（四个头像，点谁就是谁答"到"）、尾声的照片。规则在 game/ch3/pool.ts。
import type { InputMap } from '../core/input';
import { h } from './dom';
import type { Modal, ModalStack } from './modals';
import { faceEl } from './hud';
import type { PortraitLook } from './log_view';
import { moveSel } from './ch3_modals';
import { closeupImg } from './closeup';

export interface RollHead { id: string; name: string; portrait: PortraitLook }
export interface RollAsk { title: string; name: string; job: string; clue: string; rule: string; heads: RollHead[]; glow: string | null; count: string; shake: boolean }

/** 问一个名字：没有限时，选错也没有代价；选中就关面板，后面的对白由导演接 */
export class RollCallModal implements Modal {
  el: HTMLElement;
  private sel: number;
  private btns: HTMLElement[];
  constructor(private stack: ModalStack, private ask: RollAsk, private done: (id: string) => void) {
    this.sel = Math.max(0, ask.heads.findIndex((x) => x.id === ask.glow));
    this.btns = ask.heads.map((x) => {
      const b = h('div', { class: `c3-btn c3-head${x.id === ask.glow ? ' glow' : ''}` }, faceEl(x.portrait, x.name), h('span', {}, x.name));
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.pick(x.id); });
      return b;
    });
    this.el = h('div', { class: `closeup c3 c3-roll${ask.shake ? ' shake' : ''}` }, h('div', { class: 'c3-col' },
      h('div', { class: 'c3-plate' }, h('b', {}, ask.name), h('span', {}, `${ask.job}　·　线索：${ask.clue}　·　${ask.count}`)),
      h('div', { class: 'c3-line' }, ask.rule), h('div', { class: 'c3-row' }, ...this.btns)));
    this.render();
  }
  private picked = false;
  private pick(id: string): void { if (this.picked) return; this.picked = true; this.stack.close(this); this.done(id); }
  private render(): void { this.btns.forEach((b, i) => b.classList.toggle('sel', i === this.sel)); }
  update(inp: InputMap): void {
    const n = moveSel(inp, this.sel, this.btns.length, this.btns.length);
    if (n !== this.sel) { this.sel = n; this.render(); }
    if (inp.justDown('interact')) this.pick(this.ask.heads[this.sel].id);
  }
}

/** 照片本体在图里的矩形（manifest 的 photo，1536×864） */
export const PHOTO_RECT = [213, 16, 1109, 832] as const;
/** 尾声的照片。loose = 没定影：只有照片那一块慢慢变淡，不会全白 */
export function photoEl(loose: boolean): HTMLElement {
  const img = closeupImg('cg_ch3_final_photo', 'pic'), [x, y, w, hh] = PHOTO_RECT;
  const fade = h('div', { class: 'fade', style: `left:${(x / 1536) * 100}%;top:${(y / 864) * 100}%;width:${(w / 1536) * 100}%;height:${(hh / 864) * 100}%` });
  if (loose) setTimeout(() => fade.classList.add('on'), 400);
  return h('div', { class: 'hud-photo' }, h('div', { class: 'frame' }, ...(img ? [img] : []), fade));
}
