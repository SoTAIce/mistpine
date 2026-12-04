// 章末回顾（GDD §11 #63 第 3 条）：插图淡入 + 一两行字的幻灯片。E / 点击：还在淡入就直接显示完，否则下一张；Esc 跳过全部。
// 数据 src/data/recap.json；图走 closeupUrl（public/assets/closeups/），图缺失时只显示文字。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { closeupImg } from './closeup';
import { h } from './dom';

export interface RecapSlide { image?: string | null; text: string; requires_flag?: string }
export interface RecapDef { title?: string; slides: RecapSlide[]; outro?: string }
/** 实际播放的一张：标题页和结尾页也当成没图的幻灯片 */
export interface RecapStep { kind: 'title' | 'slide' | 'outro'; image: string | null; text: string }

/** 淡入秒数；每张至少停留 HOLD_MIN 秒，字多就按每字 HOLD_PER_CHAR 秒加长，然后自动下一张 */
export const RECAP_FADE = 0.9;
export const RECAP_HOLD_MIN = 3.5;
export const RECAP_HOLD_PER_CHAR = 0.12;
export const recapHold = (text: string): number => Math.max(RECAP_HOLD_MIN, 1.5 + [...text].length * RECAP_HOLD_PER_CHAR);

/** 按 requires_flag 过滤，前后接上标题页和结尾页（空的不要） */
export function recapSteps(def: RecapDef | undefined, hasFlag: (f: string) => boolean): RecapStep[] {
  if (!def) return [];
  const out: RecapStep[] = [];
  if (def.title) out.push({ kind: 'title', image: null, text: def.title });
  for (const s of def.slides ?? []) {
    if (s.requires_flag && !hasFlag(s.requires_flag)) continue;
    if (!s.text && !s.image) continue;
    out.push({ kind: 'slide', image: s.image ?? null, text: s.text ?? '' });
  }
  if (def.outro) out.push({ kind: 'outro', image: null, text: def.outro });
  return out.some((s) => s.kind === 'slide') ? out : [];
}

export class RecapModal implements Modal {
  el: HTMLElement;
  private i = -1;
  private t = 0;
  private age = 0;
  private card: HTMLElement | null = null;
  constructor(private stack: ModalStack, private steps: RecapStep[], private done?: () => void) {
    const touch = document.body.classList.contains('touch-ui');
    // 触屏没有 Esc：右上角给一个"跳过"按钮
    const skipBtn = h('div', { class: 'recap-skip' }, '跳过 ▸▸');
    skipBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.skip(); });
    this.el = h('div', { class: 'recap' }, skipBtn, h('div', { class: 'recap-foot' }, touch ? '点击下一张' : 'E 下一张　Esc 跳过'));
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.age > 0.25) this.advance(); });
    this.show(0);
  }
  /** 当前第几张（测试用） */
  get index(): number { return this.i; }
  private show(i: number): void {
    if (i >= this.steps.length) { this.stack.close(this); return; }
    this.i = i; this.t = 0;
    this.card?.remove();
    const s = this.steps[i];
    const img = closeupImg(s.image, 'recap-img');
    this.card = h('div', { class: `recap-card recap-${s.kind}` + (img ? '' : ' noimg') }, img, h('div', { class: 'recap-text' }, s.text));
    this.card.style.opacity = '0';
    this.el.prepend(this.card);
  }
  /** E / 点击：还在淡入 → 直接显示完；已经显示完 → 下一张 */
  advance(): void {
    if (this.t < RECAP_FADE) this.t = RECAP_FADE;
    else this.show(this.i + 1);
    this.paint();
  }
  skip(): void { this.stack.close(this); }
  private paint(): void { if (this.card) this.card.style.opacity = String(Math.min(1, this.t / RECAP_FADE)); }
  onClose(): void { this.done?.(); }
  update(inp: InputMap, dt: number): void {
    this.age += dt;
    this.t += dt;
    if (this.age > 0.25) {
      if (inp.justDown('cancel') || inp.justDown('pause')) { this.skip(); return; }
      if (inp.justDown('interact')) { this.advance(); return; }
    }
    const s = this.steps[this.i];
    if (s && this.t >= RECAP_FADE + recapHold(s.text)) { this.show(this.i + 1); if (!this.stack.stack.includes(this)) return; }
    this.paint();
  }
}
