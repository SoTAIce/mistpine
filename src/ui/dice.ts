// D6 掷骰（GDD §11 #64）：一颗 d20 滚 0.7 s 停在点数上，E / 点击关闭。不给任何奖励。
import type { InputMap } from '../core/input';
import type { Modal, ModalStack } from './modals';
import { h } from './dom';

export const DICE_ROLL_S = 0.7;

export class DiceModal implements Modal {
  el: HTMLElement;
  private t = 0;
  private num: HTMLElement;
  constructor(private stack: ModalStack, private value: number, private done?: () => void, private rnd = Math.random) {
    this.num = h('div', { class: 'dice-num' }, '?');
    this.el = h('div', { class: 'closeup dice' }, h('div', { class: 'cu-card noimg dice-card cu-in' }, h('div', { class: 'cu-title' }, 'd20'), this.num, h('div', { class: 'cu-foot' }, 'E 关闭')));
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.t > DICE_ROLL_S) this.stack.close(this); });
  }
  onClose(): void { this.done?.(); }
  update(inp: InputMap, dt: number): void {
    const was = this.t;
    this.t += dt;
    if (this.t < DICE_ROLL_S) { if (Math.floor(this.t * 20) !== Math.floor(was * 20)) this.num.textContent = String(1 + Math.floor(this.rnd() * 20)); return; }
    if (was < DICE_ROLL_S) { this.num.textContent = String(this.value); this.num.classList.toggle('crit', this.value === 20); this.num.classList.toggle('fumble', this.value === 1); }
    if (this.t > DICE_ROLL_S + 0.2 && (inp.justDown('interact') || inp.justDown('cancel'))) this.stack.close(this);
  }
}
