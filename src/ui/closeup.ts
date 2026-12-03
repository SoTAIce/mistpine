// 特写图、过场插图、线索卡配图（GDD §11 #59）。
// 图片放 public/assets/closeups/<名字>.png；图还没画时，特写照样弹出（只有标题和文字），过场插图不显示。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h, uiRoot } from './dom';

export interface CloseupDef {
  /** cu_<名字>，对应 public/assets/closeups/cu_<名字>.png；可以没有 */
  image?: string;
  title: string;
  text?: string;
  /** 满足这个 flag 才弹特写 */
  requires_flag?: string;
  /** 只在第一次调查时弹（默认每次都弹） */
  once?: boolean;
}

export function closeupUrl(name: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base}assets/closeups/${name}.png`;
}

/** <img>：加载失败就整个藏起来 */
export function closeupImg(name: string | null | undefined, cls: string): HTMLElement | null {
  if (!name) return null;
  const img = h('img', { class: cls, alt: '', src: closeupUrl(name) }) as HTMLImageElement;
  img.addEventListener('error', () => img.classList.add('hidden'));
  return img;
}

/** 特写：图 + 标题 + 一两句说明，按 E / Esc 关 */
export class CloseupModal implements Modal {
  el: HTMLElement;
  private t = 0;
  constructor(private stack: ModalStack, def: CloseupDef, private done?: () => void) {
    const img = closeupImg(def.image, 'cu-img');
    this.el = h('div', { class: 'closeup' },
      h('div', { class: 'cu-card' + (img ? '' : ' noimg') },
        img,
        h('div', { class: 'cu-title' }, def.title),
        def.text ? h('div', { class: 'cu-text' }, def.text) : null,
        h('div', { class: 'cu-foot' }, 'E / Esc 关闭')));
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.t > 0.25) this.close(); });
  }
  private close(): void { this.stack.close(this); }
  onClose(): void { this.done?.(); }
  update(inp: InputMap, dt: number): void {
    this.t += dt;
    if (this.t < 0.25) return; // 防止调查那一下 E 直接把特写关掉
    if (inp.justDown('interact') || inp.justDown('cancel') || inp.justDown('pause')) this.close();
  }
}

// ── 过场插图：对白行写 "cg": "cg_<名字>"，到 "cg": null 或对白结束为止 ──
let cgEl: HTMLElement | null = null;
export function setCg(name: string | null): void {
  if (!name) { cgEl?.remove(); cgEl = null; return; }
  if (cgEl?.dataset.name === name) return;
  cgEl?.remove();
  const img = closeupImg(name, 'cg-img');
  cgEl = h('div', { class: 'cg-layer', 'data-name': name }, img);
  uiRoot().prepend(cgEl);
}
